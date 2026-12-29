import "server-only";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

export const HOTEL_TIME_ZONE = "Africa/Kampala";

export class BookingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookingValidationError";
  }
}

export class BookingAuthorizationError extends Error {
  constructor(message = "Administrator authorization is required.") {
    super(message);
    this.name = "BookingAuthorizationError";
  }
}

export class RoomAllocationUnavailableError extends Error {
  constructor(message = "The requested room is no longer available.") {
    super(message);
    this.name = "RoomAllocationUnavailableError";
  }
}

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use an ISO YYYY-MM-DD date.");

const bookingInputSchema = z.object({
  checkInDate: dateSchema,
  checkOutDate: dateSchema,
  adultCount: z.number().int().min(1),
  childCount: z.number().int().min(0),
  roomCount: z.number().int().min(1),
  requestedRoomCategoryId: z.string().min(1).optional(),
  primaryGuestFirstName: z.string().trim().min(1).max(100),
  primaryGuestLastName: z.string().trim().min(1).max(100),
  primaryGuestEmail: z.string().trim().email().max(254),
  primaryGuestPhone: z.string().trim().min(5).max(40),
  specialRequests: z.string().trim().max(2000).optional(),
});

const roomSelectionSchema = z.object({
  roomId: z.string().min(1),
  adultCount: z.number().int().min(1),
  childCount: z.number().int().min(0),
});

export type BookingInput = z.infer<typeof bookingInputSchema>;
export type RoomSelection = z.infer<typeof roomSelectionSchema>;

const publicBookingRequestSchema = z.object({
  submissionToken: z.string().regex(/^[a-f0-9]{48}$/i),
  checkInDate: dateSchema,
  checkOutDate: dateSchema,
  categorySlug: z.enum(["standard", "deluxe"]),
  roomCount: z.number().int().min(1).max(8),
  adultCount: z.number().int().min(1).max(16),
  childCount: z.number().int().min(0).max(16),
  primaryGuestFirstName: z.string().trim().min(1).max(100),
  primaryGuestLastName: z.string().trim().min(1).max(100),
  primaryGuestEmail: z.string().trim().email().max(254),
  primaryGuestPhone: z.string().trim().min(5).max(40),
});

export type PublicBookingRequestInput = z.infer<
  typeof publicBookingRequestSchema
>;

function parseHotelDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new BookingValidationError("Use an ISO YYYY-MM-DD date.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BookingValidationError("Stay dates must be valid calendar dates.");
  }

  return date;
}

function validateBookingInput(input: BookingInput) {
  const parsed = bookingInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new BookingValidationError(
      parsed.error.issues[0]?.message ?? "Invalid booking input."
    );
  }

  const checkInDate = parseHotelDate(parsed.data.checkInDate);
  const checkOutDate = parseHotelDate(parsed.data.checkOutDate);
  if (checkOutDate <= checkInDate) {
    throw new BookingValidationError(
      "Check-out date must be later than check-in date."
    );
  }

  return {
    data: parsed.data,
    checkInDate,
    checkOutDate,
  };
}

function validatePublicBookingRequest(input: PublicBookingRequestInput) {
  const parsed = publicBookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new BookingValidationError(
      parsed.error.issues[0]?.message ?? "Invalid booking request."
    );
  }

  const checkInDate = parseHotelDate(parsed.data.checkInDate);
  const checkOutDate = parseHotelDate(parsed.data.checkOutDate);
  if (checkOutDate <= checkInDate) {
    throw new BookingValidationError(
      "Check-out date must be later than check-in date."
    );
  }

  return { data: parsed.data, checkInDate, checkOutDate };
}

function publicBookingReference() {
  return `KV-${randomBytes(10).toString("hex").toUpperCase()}`;
}

export async function createPublicBookingRequest(
  prisma: PrismaClient,
  input: PublicBookingRequestInput
) {
  const { data, checkInDate, checkOutDate } =
    validatePublicBookingRequest(input);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const priorRequest = await tx.booking.findUnique({
          where: { publicRequestToken: data.submissionToken },
          select: { publicReference: true },
        });
        if (priorRequest) {
          return { publicReference: priorRequest.publicReference, duplicate: true };
        }

        const category = await tx.roomCategory.findUnique({
          where: { slug: data.categorySlug },
          select: {
            id: true,
            isActive: true,
            maxAdults: true,
            maxChildren: true,
            maxOccupancy: true,
            reportedRoomCount: true,
          },
        });
        if (!category?.isActive) {
          throw new BookingValidationError(
            "The selected room category is not accepting requests."
          );
        }
        if (!category.reportedRoomCount) {
          throw new BookingValidationError(
            "The selected room category is not configured for requests."
          );
        }
        if (data.roomCount > category.reportedRoomCount) {
          throw new BookingValidationError(
            "Requested room count exceeds the category's reported room count."
          );
        }
        if (data.adultCount < data.roomCount) {
          throw new BookingValidationError(
            "At least one adult is required for each requested room."
          );
        }

        if (
          data.adultCount > category.maxAdults * data.roomCount ||
          data.childCount > category.maxChildren * data.roomCount ||
          data.adultCount + data.childCount >
            category.maxOccupancy * data.roomCount
        ) {
          throw new BookingValidationError(
            "Guest count exceeds the selected category's occupancy limit."
          );
        }

        const booking = await tx.booking.create({
          data: {
            publicReference: publicBookingReference(),
            publicRequestToken: data.submissionToken,
            status: "PENDING_CONFIRMATION",
            source: "PUBLIC",
            checkInDate,
            checkOutDate,
            adultCount: data.adultCount,
            childCount: data.childCount,
            roomCount: data.roomCount,
            requestedRoomCategoryId: category.id,
            primaryGuestFirstName: data.primaryGuestFirstName,
            primaryGuestLastName: data.primaryGuestLastName,
            primaryGuestEmail: data.primaryGuestEmail.toLowerCase(),
            primaryGuestPhone: data.primaryGuestPhone,
          },
          select: { id: true, publicReference: true },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: null,
            toStatus: "PENDING_CONFIRMATION",
            reason: "Guest submitted a booking request for administrator review.",
            bookingVersion: 1,
          },
        });

        return {
          publicReference: booking.publicReference,
          duplicate: false,
        };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      const priorRequest = await prisma.booking.findUnique({
        where: { publicRequestToken: data.submissionToken },
        select: { publicReference: true },
      });
      if (priorRequest) {
        return { publicReference: priorRequest.publicReference, duplicate: true };
      }
    }
    throw error;
  }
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
    throw new BookingAuthorizationError();
  }
}

function roomNightsForStay(checkInDate: Date, checkOutDate: Date) {
  const nights: Date[] = [];
  const cursor = new Date(checkInDate);

  while (cursor < checkOutDate) {
    nights.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return nights;
}

async function allocateBooking(
  tx: Prisma.TransactionClient,
  booking: {
    id: string;
    status: string;
    checkInDate: Date;
    checkOutDate: Date;
    adultCount: number;
    childCount: number;
    roomCount: number;
    requestedRoomCategoryId: string | null;
    version: number;
  },
  roomSelectionsInput: RoomSelection[],
  actorId: string
) {
  if (booking.status !== "PENDING_CONFIRMATION") {
    throw new BookingValidationError(
      "Only pending bookings can be confirmed."
    );
  }

  const selectionsResult = z
    .array(roomSelectionSchema)
    .min(1)
    .safeParse(roomSelectionsInput);
  if (!selectionsResult.success) {
    throw new BookingValidationError(
      selectionsResult.error.issues[0]?.message ?? "Invalid room selection."
    );
  }
  const selections = selectionsResult.data;
  if (selections.length !== booking.roomCount) {
    throw new BookingValidationError(
      "The number of selected rooms must match the booking room count."
    );
  }

  const roomIds = [...new Set(selections.map((selection) => selection.roomId))];
  if (roomIds.length !== selections.length) {
    throw new BookingValidationError("A room cannot be allocated twice.");
  }

  const allocatedAdultCount = selections.reduce(
    (total, selection) => total + selection.adultCount,
    0
  );
  const allocatedChildCount = selections.reduce(
    (total, selection) => total + selection.childCount,
    0
  );
  if (
    allocatedAdultCount !== booking.adultCount ||
    allocatedChildCount !== booking.childCount
  ) {
    throw new BookingValidationError(
      "Room occupancy counts must match the booking guest counts."
    );
  }

  await tx.$queryRaw(
    Prisma.sql`SELECT "id" FROM "Room" WHERE "id" IN (${Prisma.join(roomIds)}) ORDER BY "id" FOR UPDATE`
  );

  const rooms = await tx.room.findMany({
    where: { id: { in: roomIds } },
    include: { category: true },
  });
  if (rooms.length !== roomIds.length) {
    throw new RoomAllocationUnavailableError();
  }

  for (const room of rooms) {
    if (!room.isActive) {
      throw new RoomAllocationUnavailableError(
        "An inactive room cannot be allocated."
      );
    }

    if (
      booking.requestedRoomCategoryId &&
      room.categoryId !== booking.requestedRoomCategoryId
    ) {
      throw new BookingValidationError(
        "Selected room is outside the requested room category."
      );
    }
  }

  for (const selection of selections) {
    const room = rooms.find((candidate) => candidate.id === selection.roomId);
    if (!room) {
      throw new RoomAllocationUnavailableError();
    }

    if (
      selection.adultCount > room.category.maxAdults ||
      selection.childCount > room.category.maxChildren ||
      selection.adultCount + selection.childCount >
        room.category.maxOccupancy
    ) {
      throw new BookingValidationError(
        "Room occupancy exceeds the selected category limits."
      );
    }
  }

  const stayNights = roomNightsForStay(
    booking.checkInDate,
    booking.checkOutDate
  );

  const existingReservations = await tx.bookedRoomNight.findMany({
    where: {
      isActive: true,
      roomId: { in: roomIds },
      stayDate: {
        gte: booking.checkInDate,
        lt: booking.checkOutDate,
      },
    },
    select: { roomId: true, stayDate: true },
  });
  if (existingReservations.length > 0) {
    throw new RoomAllocationUnavailableError();
  }

  for (const selection of selections) {
    const room = rooms.find((candidate) => candidate.id === selection.roomId);
    if (!room) {
      throw new RoomAllocationUnavailableError();
    }

    const allocation = await tx.bookingRoomAllocation.create({
      data: {
        bookingId: booking.id,
        roomCategoryId: room.categoryId,
        roomId: room.id,
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        adultCount: selection.adultCount,
        childCount: selection.childCount,
        status: "ACTIVE",
        assignedById: actorId,
      },
    });

    await tx.bookedRoomNight.createMany({
      data: stayNights.map((stayDate) => ({
        roomId: room.id,
        roomAllocationId: allocation.id,
        stayDate,
        isActive: true,
      })),
    });
  }

  await tx.booking.update({
    where: { id: booking.id },
    data: {
      status: "CONFIRMED",
      version: booking.version + 1,
    },
  });

  await tx.bookingStatusHistory.create({
    data: {
      bookingId: booking.id,
      fromStatus: "PENDING_CONFIRMATION",
      toStatus: "CONFIRMED",
      reason: "Administrator confirmed booking and allocated inventory.",
      actorId,
      bookingVersion: booking.version + 1,
    },
  });
}

export async function createPendingBooking(
  prisma: PrismaClient,
  actorId: string,
  input: BookingInput
) {
  const { data, checkInDate, checkOutDate } = validateBookingInput(input);

  return prisma.$transaction(async (tx) => {
    await requireActiveAdministrator(tx, actorId);

    if (data.requestedRoomCategoryId) {
      const category = await tx.roomCategory.findUnique({
        where: { id: data.requestedRoomCategoryId },
        select: { id: true, isActive: true },
      });
      if (!category?.isActive) {
        throw new BookingValidationError(
          "Requested room category is unavailable."
        );
      }
    }

    const booking = await tx.booking.create({
      data: {
        publicReference: publicBookingReference(),
        status: "PENDING_CONFIRMATION",
        source: "ADMIN",
        checkInDate,
        checkOutDate,
        adultCount: data.adultCount,
        childCount: data.childCount,
        roomCount: data.roomCount,
        requestedRoomCategoryId: data.requestedRoomCategoryId,
        primaryGuestFirstName: data.primaryGuestFirstName,
        primaryGuestLastName: data.primaryGuestLastName,
        primaryGuestEmail: data.primaryGuestEmail,
        primaryGuestPhone: data.primaryGuestPhone,
        specialRequests: data.specialRequests,
        createdById: actorId,
      },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: null,
        toStatus: "PENDING_CONFIRMATION",
        reason: "Administrator created pending booking.",
        actorId,
        bookingVersion: booking.version,
      },
    });

    return booking;
  });
}

export async function createConfirmedBooking(
  prisma: PrismaClient,
  actorId: string,
  input: BookingInput,
  roomSelectionsInput: RoomSelection[]
) {
  const { data, checkInDate, checkOutDate } = validateBookingInput(input);

  try {
    return await prisma.$transaction(
      async (tx) => {
        await requireActiveAdministrator(tx, actorId);

        if (data.requestedRoomCategoryId) {
          const category = await tx.roomCategory.findUnique({
            where: { id: data.requestedRoomCategoryId },
            select: { id: true, isActive: true },
          });
          if (!category?.isActive) {
            throw new BookingValidationError(
              "Requested room category is unavailable."
            );
          }
        }

        const booking = await tx.booking.create({
          data: {
            publicReference: publicBookingReference(),
            status: "PENDING_CONFIRMATION",
            source: "ADMIN",
            checkInDate,
            checkOutDate,
            adultCount: data.adultCount,
            childCount: data.childCount,
            roomCount: data.roomCount,
            requestedRoomCategoryId: data.requestedRoomCategoryId,
            primaryGuestFirstName: data.primaryGuestFirstName,
            primaryGuestLastName: data.primaryGuestLastName,
            primaryGuestEmail: data.primaryGuestEmail,
            primaryGuestPhone: data.primaryGuestPhone,
            specialRequests: data.specialRequests,
            createdById: actorId,
          },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            toStatus: "PENDING_CONFIRMATION",
            reason: "Administrator created booking.",
            actorId,
            bookingVersion: booking.version,
          },
        });

        await allocateBooking(tx, booking, roomSelectionsInput, actorId);
        return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      throw new RoomAllocationUnavailableError();
    }
    throw error;
  }
}

export async function confirmPendingBooking(
  prisma: PrismaClient,
  actorId: string,
  bookingId: string,
  roomSelectionsInput: RoomSelection[]
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await requireActiveAdministrator(tx, actorId);

        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
        });
        if (!booking) {
          throw new BookingValidationError("Booking does not exist.");
        }

        await allocateBooking(tx, booking, roomSelectionsInput, actorId);
        return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      throw new RoomAllocationUnavailableError();
    }
    throw error;
  }
}

export async function releaseBookingAllocations(
  prisma: PrismaClient,
  actorId: string,
  allocationId: string,
  reason: "CANCELLATION" | "REALLOCATION" | "EXPIRATION" | "ADMIN_CORRECTION"
) {
  return prisma.$transaction(async (tx) => {
    await requireActiveAdministrator(tx, actorId);
    return releaseBookingAllocationInTransaction(tx, actorId, allocationId, reason);
  });
}

export async function releaseBookingAllocationInTransaction(
  tx: Prisma.TransactionClient,
  actorId: string,
  allocationId: string,
  reason: "CANCELLATION" | "REALLOCATION" | "EXPIRATION" | "ADMIN_CORRECTION" | "CHECKOUT"
) {
  const now = new Date();
  const nights = await tx.bookedRoomNight.updateMany({
    where: { roomAllocationId: allocationId, isActive: true },
    data: {
      isActive: false,
      releaseReason: reason,
      releasedAt: now,
      releasedById: actorId,
    },
  });
  const allocation = await tx.bookingRoomAllocation.updateMany({
    where: { id: allocationId, status: "ACTIVE" },
    data: {
      status: "RELEASED",
      releasedAt: now,
      releasedById: actorId,
      releaseReason: reason,
    },
  });
  return { releasedNightCount: nights.count, releasedAllocationCount: allocation.count };
}
