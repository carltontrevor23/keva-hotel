import "server-only";

import { BookingStatus, Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { z } from "zod";
import { releaseBookingAllocationInTransaction } from "@/lib/booking";

export class StaffOperationsAuthorizationError extends Error {
  constructor() {
    super("An active staff or administrator account is required.");
    this.name = "StaffOperationsAuthorizationError";
  }
}

export class StaffOperationsValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaffOperationsValidationError";
  }
}

export type StaffBookingView =
  | "all"
  | "arrivals"
  | "current"
  | "departures"
  | "check-ins"
  | "check-outs"
  | "guests"
  | "notes";

const operationalStatuses: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.CHECKED_OUT,
];

function hotelToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

async function assertOperator(client: PrismaClient, actorId: string) {
  const user = await client.user.findUnique({
    where: { id: actorId },
    select: { role: true, isActive: true },
  });
  if (!user?.isActive || (user.role !== "ADMIN" && user.role !== "STAFF")) {
    throw new StaffOperationsAuthorizationError();
  }
}

function bookingWhere(view: StaffBookingView, search?: string): Prisma.BookingWhereInput {
  const today = hotelToday();
  const where: Prisma.BookingWhereInput = {};
  switch (view) {
    case "arrivals":
      where.status = "CONFIRMED";
      where.checkInDate = { gte: new Date(`${today}T00:00:00.000Z`) };
      break;
    case "current":
    case "check-outs":
      where.status = "CHECKED_IN";
      break;
    case "departures":
      where.status = "CHECKED_IN";
      where.checkOutDate = { gte: new Date(`${today}T00:00:00.000Z`) };
      break;
    case "check-ins":
      where.status = "CONFIRMED";
      where.checkInDate = { lte: new Date(`${today}T00:00:00.000Z`) };
      where.checkOutDate = { gt: new Date(`${today}T00:00:00.000Z`) };
      break;
    case "guests":
      where.status = { in: ["CONFIRMED", "CHECKED_IN"] };
      break;
    case "notes":
      where.status = { in: operationalStatuses };
      where.operationalNotes = { some: {} };
      break;
    default:
      where.status = { in: operationalStatuses };
  }

  const terms = search?.trim().slice(0, 120).split(/\s+/).filter(Boolean) ?? [];
  if (terms.length) {
    where.AND = terms.map((term) => ({
      OR: [
        { publicReference: { contains: term, mode: "insensitive" } },
        { primaryGuestFirstName: { contains: term, mode: "insensitive" } },
        { primaryGuestLastName: { contains: term, mode: "insensitive" } },
        { primaryGuestPhone: { contains: term } },
      ],
    }));
  }
  return where;
}

const staffBookingSelect = {
  id: true,
  publicReference: true,
  status: true,
  checkInDate: true,
  checkOutDate: true,
  adultCount: true,
  childCount: true,
  roomCount: true,
  primaryGuestFirstName: true,
  primaryGuestLastName: true,
  primaryGuestEmail: true,
  primaryGuestPhone: true,
  checkedInAt: true,
  checkedOutAt: true,
  requestedRoomCategory: { select: { name: true } },
  allocations: {
    select: {
      room: { select: { code: true } },
      roomCategory: { select: { name: true } },
    },
    orderBy: { room: { code: "asc" as const } },
  },
} satisfies Prisma.BookingSelect;

export async function listStaffBookings(
  client: PrismaClient,
  actorId: string,
  options: { view?: StaffBookingView; search?: string } = {}
) {
  await assertOperator(client, actorId);
  const view = options.view ?? "all";
  const where = bookingWhere(view, options.search);
  return client.booking.findMany({
    where,
    select: staffBookingSelect,
    orderBy: [{ checkInDate: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function getStaffBookingDetails(
  client: PrismaClient,
  actorId: string,
  bookingId: string
) {
  await assertOperator(client, actorId);
  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      ...staffBookingSelect,
      specialRequests: true,
      statusHistory: {
        select: {
          fromStatus: true,
          toStatus: true,
          reason: true,
          createdAt: true,
          actor: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      operationalNotes: {
        select: {
          id: true,
          note: true,
          createdAt: true,
          createdBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!booking || !operationalStatuses.includes(booking.status)) {
    return null;
  }
  return booking;
}

async function lockBooking(tx: Prisma.TransactionClient, bookingId: string) {
  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`);
  return tx.booking.findUnique({ where: { id: bookingId } });
}

async function activeAllocations(tx: Prisma.TransactionClient, bookingId: string) {
  return tx.bookingRoomAllocation.findMany({
    where: { bookingId, status: "ACTIVE" },
    select: {
      id: true,
      roomNights: { where: { isActive: true }, select: { id: true } },
    },
  });
}

export async function checkInStaffBooking(
  client: PrismaClient,
  actorId: string,
  bookingId: string
) {
  return client.$transaction(async (tx) => {
    await assertOperator(tx as unknown as PrismaClient, actorId);
    const booking = await lockBooking(tx, bookingId);
    if (!booking) throw new StaffOperationsValidationError("Booking not found.");
    if (booking.status !== "CONFIRMED") {
      throw new StaffOperationsValidationError("Only confirmed bookings can be checked in.");
    }
    const today = hotelToday();
    if (dateKey(booking.checkInDate) > today || dateKey(booking.checkOutDate) <= today) {
      throw new StaffOperationsValidationError("Check-in is only available during the booked stay dates.");
    }
    const allocations = await activeAllocations(tx, booking.id);
    if (allocations.length !== booking.roomCount || allocations.some((allocation) => allocation.roomNights.length === 0)) {
      throw new StaffOperationsValidationError("Active room allocations are required before check-in.");
    }
    const now = new Date();
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: "CONFIRMED", version: booking.version },
      data: { status: "CHECKED_IN", checkedInAt: now, checkedInById: actorId, version: { increment: 1 } },
    });
    if (updated.count !== 1) throw new StaffOperationsValidationError("Booking changed; refresh and try again.");
    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: "CONFIRMED",
        toStatus: "CHECKED_IN",
        reason: "Guest checked in.",
        actorId,
        bookingVersion: booking.version + 1,
      },
    });
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
  }, { isolationLevel: "Serializable" });
}

export async function checkOutStaffBooking(
  client: PrismaClient,
  actorId: string,
  bookingId: string
) {
  return client.$transaction(async (tx) => {
    await assertOperator(tx as unknown as PrismaClient, actorId);
    const booking = await lockBooking(tx, bookingId);
    if (!booking) throw new StaffOperationsValidationError("Booking not found.");
    if (booking.status !== "CHECKED_IN") {
      throw new StaffOperationsValidationError("Only checked-in bookings can be checked out.");
    }
    const allocations = await activeAllocations(tx, booking.id);
    if (allocations.length !== booking.roomCount || allocations.some((allocation) => allocation.roomNights.length === 0)) {
      throw new StaffOperationsValidationError("Active room allocations are required before check-out.");
    }
    const activeNightIds = allocations.flatMap(({ roomNights }) => roomNights.map(({ id }) => id));
    let releasedNightCount = 0;
    let releasedAllocationCount = 0;
    for (const allocation of allocations) {
      const released = await releaseBookingAllocationInTransaction(
        tx,
        actorId,
        allocation.id,
        "CHECKOUT"
      );
      releasedNightCount += released.releasedNightCount;
      releasedAllocationCount += released.releasedAllocationCount;
    }
    if (releasedNightCount !== activeNightIds.length) {
      throw new StaffOperationsValidationError("Room inventory changed; check-out was not completed.");
    }
    if (releasedAllocationCount !== booking.roomCount) {
      throw new StaffOperationsValidationError("Room allocation changed; check-out was not completed.");
    }
    const now = new Date();
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: "CHECKED_IN", version: booking.version },
      data: { status: "CHECKED_OUT", checkedOutAt: now, checkedOutById: actorId, version: { increment: 1 } },
    });
    if (updated.count !== 1) throw new StaffOperationsValidationError("Booking changed; refresh and try again.");
    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: "CHECKED_IN",
        toStatus: "CHECKED_OUT",
        reason: "Guest checked out and room inventory released.",
        actorId,
        bookingVersion: booking.version + 1,
      },
    });
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
  }, { isolationLevel: "Serializable" });
}

const noteSchema = z.object({
  bookingId: z.string().min(1),
  note: z.string().trim().min(1).max(2000),
});

export async function addStaffOperationalNote(
  client: PrismaClient,
  actorId: string,
  input: { bookingId: string; note: string }
) {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) {
    throw new StaffOperationsValidationError(parsed.error.issues[0]?.message ?? "Enter a valid note.");
  }
  return client.$transaction(async (tx) => {
    await assertOperator(tx as unknown as PrismaClient, actorId);
    const booking = await tx.booking.findUnique({
      where: { id: parsed.data.bookingId },
      select: { id: true, status: true },
    });
    if (!booking || !operationalStatuses.includes(booking.status)) {
      throw new StaffOperationsValidationError("Notes are only available for confirmed operational bookings.");
    }
    return tx.bookingOperationalNote.create({
      data: { bookingId: booking.id, createdById: actorId, note: parsed.data.note },
      select: { id: true, note: true, createdAt: true, createdBy: { select: { name: true } } },
    });
  }, { isolationLevel: "Serializable" });
}
