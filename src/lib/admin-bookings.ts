import "server-only";

import { z } from "zod";
import { BookingStatus, Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  BookingValidationError,
  RoomAllocationUnavailableError,
  confirmPendingBooking,
  type RoomSelection,
} from "@/lib/booking";

const statusValues = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
  "EXPIRED",
] as const;

const adminPriceInputSchema = z.object({
  bookingId: z.string().min(1),
  nightlyRatesUgx: z.array(z.number().int().positive()).min(1).max(8),
});

const rejectInputSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
});

export type AdminBookingListFilters = {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
};

function buildBookingWhere(filters: AdminBookingListFilters) {
  const where: Prisma.BookingWhereInput = {};
  const status = statusValues.find((value) => value === filters.status);
  if (status) where.status = status;

  const search = filters.search?.trim().slice(0, 120);
  if (search) {
    const terms = search.split(/\s+/).filter(Boolean);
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

export async function listAdminBookings(
  client: PrismaClient = prisma,
  filters: AdminBookingListFilters = {}
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 1), 100);
  const page = Math.max(filters.page ?? 1, 1);
  const where = buildBookingWhere(filters);
  const [total, bookings] = await Promise.all([
    client.booking.count({ where }),
    client.booking.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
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
        primaryGuestPhone: true,
        createdAt: true,
        requestedRoomCategory: { select: { name: true } },
      },
    }),
  ]);

  return { bookings, total, page, pageSize, pageCount: Math.ceil(total / pageSize) };
}

export async function getAdminBookingDetails(
  bookingId: string,
  client: PrismaClient = prisma
) {
  return client.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      publicReference: true,
      source: true,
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
      specialRequests: true,
      cancellationReason: true,
      version: true,
      createdAt: true,
      updatedAt: true,
      requestedRoomCategory: {
        select: {
          id: true,
          slug: true,
          name: true,
          displayRateMinUgx: true,
          displayRateMaxUgx: true,
          maxAdults: true,
          maxChildren: true,
          maxOccupancy: true,
        },
      },
      statusHistory: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          fromStatus: true,
          toStatus: true,
          reason: true,
          createdAt: true,
          actor: { select: { name: true } },
        },
      },
      priceSnapshots: {
        orderBy: { version: "desc" },
        select: {
          id: true,
          version: true,
          currency: true,
          numberOfNights: true,
          roomSubtotalUgx: true,
          serviceTotalUgx: true,
          discountUgx: true,
          grandTotalUgx: true,
          acceptedAt: true,
          createdBy: { select: { name: true } },
          adminRoomPriceLines: {
            orderBy: { requestSequence: "asc" },
            select: {
              requestSequence: true,
              roomCategoryName: true,
              nightlyRateUgx: true,
              numberOfNights: true,
              lineTotalUgx: true,
            },
          },
        },
      },
      allocations: {
        where: { status: "ACTIVE" },
        select: {
          id: true,
          status: true,
          room: { select: { code: true } },
        },
      },
    },
  });
}

export async function getAvailableAdminRoomCount(
  bookingId: string,
  client: PrismaClient = prisma
) {
  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      requestedRoomCategoryId: true,
      checkInDate: true,
      checkOutDate: true,
    },
  });
  if (!booking?.requestedRoomCategoryId) return 0;

  return client.room.count({
    where: {
      categoryId: booking.requestedRoomCategoryId,
      isActive: true,
      bookedRoomNights: {
        none: {
          isActive: true,
          stayDate: { gte: booking.checkInDate, lt: booking.checkOutDate },
        },
      },
    },
  });
}

async function requireActiveAdministrator(
  tx: Prisma.TransactionClient,
  actorId: string
) {
  const actor = await tx.user.findUnique({
    where: { id: actorId },
    select: { role: true, isActive: true },
  });
  if (!actor?.isActive || actor.role !== "ADMIN") {
    throw new BookingValidationError("Administrator authorization is required.");
  }
}

function stayNightCount(checkInDate: Date, checkOutDate: Date) {
  const nights =
    (checkOutDate.getTime() - checkInDate.getTime()) / (24 * 60 * 60 * 1000);
  if (!Number.isInteger(nights) || nights < 1) {
    throw new BookingValidationError("The booking stay dates are invalid.");
  }
  return nights;
}

export async function saveAdminAgreedBookingPrice(
  client: PrismaClient,
  actorId: string,
  rawInput: unknown
) {
  const parsed = adminPriceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new BookingValidationError(
      parsed.error.issues[0]?.message ?? "Enter a valid nightly rate for every requested room."
    );
  }

  return client.$transaction(
    async (tx) => {
      await requireActiveAdministrator(tx, actorId);
      const booking = await tx.booking.findUnique({
        where: { id: parsed.data.bookingId },
        include: { requestedRoomCategory: true },
      });
      if (!booking) throw new BookingValidationError("Booking request not found.");
      if (booking.status !== BookingStatus.PENDING_CONFIRMATION) {
        throw new BookingValidationError("Only pending requests can be priced.");
      }

      const category = booking.requestedRoomCategory;
      if (
        !category ||
        category.displayRateMinUgx === null ||
        category.displayRateMaxUgx === null
      ) {
        throw new BookingValidationError("The category rate range is not configured.");
      }
      if (parsed.data.nightlyRatesUgx.length !== booking.roomCount) {
        throw new BookingValidationError(
          "Enter one agreed nightly rate for each requested room."
        );
      }
      if (
        parsed.data.nightlyRatesUgx.some(
          (rate) =>
            rate < category.displayRateMinUgx! ||
            rate > category.displayRateMaxUgx!
        )
      ) {
        throw new BookingValidationError(
          `Each ${category.name} nightly rate must be between UGX ${category.displayRateMinUgx.toLocaleString("en-UG")} and UGX ${category.displayRateMaxUgx.toLocaleString("en-UG")}.`
        );
      }

      const numberOfNights = stayNightCount(
        booking.checkInDate,
        booking.checkOutDate
      );
      const roomSubtotalUgx = parsed.data.nightlyRatesUgx.reduce(
        (total, rate) => total + rate * numberOfNights,
        0
      );
      if (
        !Number.isSafeInteger(roomSubtotalUgx) ||
        roomSubtotalUgx > 2_147_483_647
      ) {
        throw new BookingValidationError("The calculated booking total is too large.");
      }

      const latestSnapshot = await tx.bookingPriceSnapshot.findFirst({
        where: { bookingId: booking.id },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      const version = (latestSnapshot?.version ?? 0) + 1;

      const changed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: BookingStatus.PENDING_CONFIRMATION,
          version: booking.version,
        },
        data: { version: { increment: 1 } },
      });
      if (changed.count !== 1) {
        throw new BookingValidationError("This booking changed. Reload and try again.");
      }

      const snapshot = await tx.bookingPriceSnapshot.create({
        data: {
          bookingId: booking.id,
          version,
          currency: "UGX",
          numberOfNights,
          roomSubtotalUgx,
          serviceTotalUgx: 0,
          discountUgx: 0,
          grandTotalUgx: roomSubtotalUgx,
          calculationCode: "ADMIN_AGREED_NIGHTLY_RATE",
          calculationVersion: 1,
          createdById: actorId,
          adminRoomPriceLines: {
            create: parsed.data.nightlyRatesUgx.map((nightlyRateUgx, index) => ({
              requestSequence: index + 1,
              roomCategoryName: category.name,
              nightlyRateUgx,
              numberOfNights,
              lineTotalUgx: nightlyRateUgx * numberOfNights,
            })),
          },
        },
        select: { id: true, version: true, grandTotalUgx: true },
      });

      return snapshot;
    },
    { isolationLevel: "Serializable" }
  );
}

export async function rejectAdminBookingRequest(
  client: PrismaClient,
  actorId: string,
  rawInput: unknown
) {
  const parsed = rejectInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new BookingValidationError(
      parsed.error.issues[0]?.message ?? "Enter a reason for rejecting this request."
    );
  }

  return client.$transaction(
    async (tx) => {
      await requireActiveAdministrator(tx, actorId);
      const booking = await tx.booking.findUnique({
        where: { id: parsed.data.bookingId },
        select: { id: true, status: true, version: true },
      });
      if (!booking) throw new BookingValidationError("Booking request not found.");
      if (booking.status !== BookingStatus.PENDING_CONFIRMATION) {
        throw new BookingValidationError("Only pending requests can be rejected.");
      }

      const rejectedAt = new Date();
      const changed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: BookingStatus.PENDING_CONFIRMATION,
          version: booking.version,
        },
        data: {
          status: BookingStatus.REJECTED,
          version: { increment: 1 },
        },
      });
      if (changed.count !== 1) {
        throw new BookingValidationError("This booking changed. Reload and try again.");
      }

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: BookingStatus.PENDING_CONFIRMATION,
          toStatus: BookingStatus.REJECTED,
          reason: parsed.data.reason,
          actorId,
          bookingVersion: booking.version + 1,
          createdAt: rejectedAt,
        },
      });

      return { status: BookingStatus.REJECTED, rejectedAt };
    },
    { isolationLevel: "Serializable" }
  );
}

function distributeGuests(
  adultCount: number,
  childCount: number,
  roomCount: number,
  maxAdults: number,
  maxChildren: number,
  maxOccupancy: number
) {
  if (adultCount < roomCount) {
    throw new BookingValidationError(
      "At least one adult is required for each requested room before confirmation."
    );
  }

  const allocations = Array.from({ length: roomCount }, () => ({
    adultCount: 1,
    childCount: 0,
  }));
  let adultsRemaining = adultCount - roomCount;
  for (const allocation of allocations) {
    const adultSlots = Math.min(
      adultsRemaining,
      maxAdults - allocation.adultCount,
      maxOccupancy - allocation.adultCount
    );
    allocation.adultCount += adultSlots;
    adultsRemaining -= adultSlots;
  }

  let childrenRemaining = childCount;
  for (const allocation of allocations) {
    const childSlots = Math.min(
      childrenRemaining,
      maxChildren,
      maxOccupancy - allocation.adultCount
    );
    allocation.childCount += childSlots;
    childrenRemaining -= childSlots;
  }

  if (adultsRemaining > 0 || childrenRemaining > 0) {
    throw new BookingValidationError(
      "Guest counts cannot be distributed within the category occupancy limits."
    );
  }
  return allocations;
}

export async function confirmAdminBookingWithAvailableInventory(
  client: PrismaClient,
  actorId: string,
  bookingId: string
) {
  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    include: {
      requestedRoomCategory: true,
      priceSnapshots: {
        orderBy: { version: "desc" },
        take: 1,
        select: {
          id: true,
          adminRoomPriceLines: { select: { id: true } },
        },
      },
    },
  });
  if (!booking) throw new BookingValidationError("Booking request not found.");
  if (booking.status !== BookingStatus.PENDING_CONFIRMATION) {
    throw new BookingValidationError("Only pending requests can be confirmed.");
  }
  const category = booking.requestedRoomCategory;
  if (!category) {
    throw new BookingValidationError("The booking has no requested room category.");
  }
  const latestSnapshot = booking.priceSnapshots[0];
  if (!latestSnapshot || latestSnapshot.adminRoomPriceLines.length !== booking.roomCount) {
    throw new BookingValidationError("Save an agreed rate for every requested room before confirmation.");
  }

  const candidateRooms = await client.room.findMany({
    where: {
      categoryId: category.id,
      isActive: true,
      bookedRoomNights: {
        none: {
          isActive: true,
          stayDate: { gte: booking.checkInDate, lt: booking.checkOutDate },
        },
      },
    },
    orderBy: { id: "asc" },
    take: booking.roomCount,
    select: { id: true },
  });
  if (candidateRooms.length !== booking.roomCount) {
    throw new RoomAllocationUnavailableError(
      "Confirmation is unavailable because enough physical rooms are not currently available."
    );
  }

  const guestDistribution = distributeGuests(
    booking.adultCount,
    booking.childCount,
    booking.roomCount,
    category.maxAdults,
    category.maxChildren,
    category.maxOccupancy
  );
  const selections: RoomSelection[] = candidateRooms.map((room, index) => ({
    roomId: room.id,
    adultCount: guestDistribution[index]!.adultCount,
    childCount: guestDistribution[index]!.childCount,
  }));

  return confirmPendingBooking(client, actorId, booking.id, selections);
}

export function isAdminBookingStatus(value: string): value is (typeof statusValues)[number] {
  return statusValues.some((status) => status === value);
}
