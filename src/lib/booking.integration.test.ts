import "dotenv/config";

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDatabase =
  Boolean(testDatabaseUrl) && testDatabaseUrl !== process.env.DATABASE_URL;
const integration = hasIsolatedTestDatabase ? describe : describe.skip;

let prisma: typeof import("@/lib/prisma").prisma;
let bookingModule: typeof import("@/lib/booking");

const ids = {
  admin: randomUUID(),
  category: randomUUID(),
  rooms: [randomUUID(), randomUUID(), randomUUID()],
};

const baseInput = {
  checkInDate: "2027-01-10",
  checkOutDate: "2027-01-12",
  adultCount: 2,
  childCount: 0,
  roomCount: 1,
  primaryGuestFirstName: "Test",
  primaryGuestLastName: "Guest",
  primaryGuestEmail: "booking-test@example.com",
  primaryGuestPhone: "+256700000000",
};

integration("Stage 1 booking inventory", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;

    ({ prisma } = await import("@/lib/prisma"));
    bookingModule = await import("@/lib/booking");

    await prisma.user.create({
      data: {
        id: ids.admin,
        name: "Booking Test Administrator",
        email: `booking-admin-${ids.admin}@example.com`,
        role: "ADMIN",
        isActive: true,
      },
    });

    await prisma.roomCategory.create({
      data: {
        id: ids.category,
        slug: `booking-test-${ids.category}`,
        name: "Synthetic Test Category",
        description: "Synthetic category used only by integration tests.",
        baseRateUgx: 100000,
        extraGuestRateUgx: 0,
        maxAdults: 2,
        maxChildren: 2,
        maxOccupancy: 4,
        isActive: true,
      },
    });

    await prisma.room.createMany({
      data: [
        {
          id: ids.rooms[0],
          categoryId: ids.category,
          code: `TEST-${ids.rooms[0]}`,
          isActive: true,
        },
        {
          id: ids.rooms[1],
          categoryId: ids.category,
          code: `TEST-${ids.rooms[1]}`,
          isActive: true,
        },
        {
          id: ids.rooms[2],
          categoryId: ids.category,
          code: `TEST-INACTIVE-${ids.rooms[2]}`,
          isActive: false,
        },
      ],
    });
  }, 20_000);

  afterAll(async () => {
    if (!prisma) return;

    await prisma.bookedRoomNight.deleteMany({
      where: { allocation: { booking: { createdById: ids.admin } } },
    });
    await prisma.bookingRoomAllocation.deleteMany({
      where: { booking: { createdById: ids.admin } },
    });
    await prisma.bookingStatusHistory.deleteMany({
      where: { booking: { createdById: ids.admin } },
    });
    await prisma.booking.deleteMany({ where: { createdById: ids.admin } });
    await prisma.room.deleteMany({ where: { id: { in: ids.rooms } } });
    await prisma.roomCategory.deleteMany({ where: { id: ids.category } });
    await prisma.user.deleteMany({ where: { id: ids.admin } });
    await prisma.$disconnect();
  });

  it("creates a pending booking without inventory reservations", async () => {
    const booking = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category }
    );

    await expect(
      prisma.bookingRoomAllocation.count({
        where: { bookingId: booking.id },
      })
    ).resolves.toBe(0);
    await expect(
      prisma.bookedRoomNight.count({
        where: { allocation: { bookingId: booking.id } },
      })
    ).resolves.toBe(0);
  });

  it("confirms a booking and creates one room-night per stay date", async () => {
    const booking = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category }
    );

    const confirmed = await bookingModule.confirmPendingBooking(
      prisma,
      ids.admin,
      booking.id,
      [{ roomId: ids.rooms[0], adultCount: 2, childCount: 0 }]
    );

    expect(confirmed.status).toBe("CONFIRMED");
    await expect(
      prisma.bookingRoomAllocation.count({
        where: { bookingId: booking.id, roomId: ids.rooms[0], status: "ACTIVE" },
      })
    ).resolves.toBe(1);
    await expect(
      prisma.bookedRoomNight.count({
        where: {
          roomId: ids.rooms[0],
          isActive: true,
          allocation: { bookingId: booking.id },
        },
      })
    ).resolves.toBe(2);
  });

  it("rejects an inactive room and leaves confirmation unchanged", async () => {
    const booking = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category }
    );

    await expect(
      bookingModule.confirmPendingBooking(
        prisma,
        ids.admin,
        booking.id,
        [{ roomId: ids.rooms[2], adultCount: 2, childCount: 0 }]
      )
    ).rejects.toBeInstanceOf(
      bookingModule.RoomAllocationUnavailableError
    );

    await expect(
      prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })
    ).resolves.toMatchObject({ status: "PENDING_CONFIRMATION" });
    await expect(
      prisma.bookingRoomAllocation.count({ where: { bookingId: booking.id } })
    ).resolves.toBe(0);
  });

  it("rolls back a new booking when confirmed allocation fails", async () => {
    const rollbackEmail = `rollback-${ids.admin}@example.com`;
    await expect(
      bookingModule.createConfirmedBooking(
        prisma,
        ids.admin,
        {
          ...baseInput,
          roomCount: 2,
          adultCount: 2,
          requestedRoomCategoryId: ids.category,
          primaryGuestEmail: rollbackEmail,
        },
        [
          { roomId: ids.rooms[0], adultCount: 1, childCount: 0 },
          { roomId: ids.rooms[2], adultCount: 1, childCount: 0 },
        ]
      )
    ).rejects.toBeInstanceOf(bookingModule.RoomAllocationUnavailableError);

    await expect(
      prisma.booking.count({ where: { primaryGuestEmail: rollbackEmail } })
    ).resolves.toBe(0);
    await expect(
      prisma.bookingRoomAllocation.count({
        where: { booking: { primaryGuestEmail: rollbackEmail } },
      })
    ).resolves.toBe(0);
  });

  it("rejects overlapping allocations for an already-reserved room", async () => {
    const overlapInput = {
      ...baseInput,
      checkInDate: "2027-03-10",
      checkOutDate: "2027-03-12",
    };
    const first = await bookingModule.createConfirmedBooking(
      prisma,
      ids.admin,
      { ...overlapInput, requestedRoomCategoryId: ids.category },
      [{ roomId: ids.rooms[0], adultCount: 2, childCount: 0 }]
    );
    expect(first.status).toBe("CONFIRMED");

    const second = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...overlapInput, requestedRoomCategoryId: ids.category }
    );

    await expect(
      bookingModule.confirmPendingBooking(
        prisma,
        ids.admin,
        second.id,
        [{ roomId: ids.rooms[0], adultCount: 2, childCount: 0 }]
      )
    ).rejects.toBeInstanceOf(
      bookingModule.RoomAllocationUnavailableError
    );
  });

  it("allows rebooking after active room-nights are released and preserves history", async () => {
    const first = await bookingModule.createConfirmedBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category },
      [{ roomId: ids.rooms[1], adultCount: 2, childCount: 0 }]
    );
    const allocation = await prisma.bookingRoomAllocation.findFirstOrThrow({
      where: { bookingId: first.id },
    });

    await bookingModule.releaseBookingAllocations(
      prisma,
      ids.admin,
      allocation.id,
      "CANCELLATION"
    );

    await expect(
      prisma.bookedRoomNight.count({
        where: { roomAllocationId: allocation.id, isActive: true },
      })
    ).resolves.toBe(0);
    await expect(
      prisma.bookedRoomNight.count({
        where: { roomAllocationId: allocation.id, isActive: false },
      })
    ).resolves.toBe(2);

    const second = await bookingModule.createConfirmedBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category },
      [{ roomId: ids.rooms[1], adultCount: 2, childCount: 0 }]
    );
    expect(second.status).toBe("CONFIRMED");
  });

  it("rejects invalid stay dates and occupancy values", async () => {
    await expect(
      bookingModule.createPendingBooking(prisma, ids.admin, {
        ...baseInput,
        checkInDate: "2027-01-12",
        checkOutDate: "2027-01-10",
        requestedRoomCategoryId: ids.category,
      })
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    const booking = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...baseInput, requestedRoomCategoryId: ids.category }
    );
    await expect(
      bookingModule.confirmPendingBooking(
        prisma,
        ids.admin,
        booking.id,
        [{ roomId: ids.rooms[0], adultCount: 3, childCount: 0 }]
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);
  });

  it("allows only one concurrent confirmation of the same room and dates", async () => {
    const concurrentInput = {
      ...baseInput,
      checkInDate: "2027-02-10",
      checkOutDate: "2027-02-12",
    };
    const firstPending = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...concurrentInput, requestedRoomCategoryId: ids.category }
    );
    const secondPending = await bookingModule.createPendingBooking(
      prisma,
      ids.admin,
      { ...concurrentInput, requestedRoomCategoryId: ids.category }
    );

    const results = await Promise.allSettled([
      bookingModule.confirmPendingBooking(
        prisma,
        ids.admin,
        firstPending.id,
        [{ roomId: ids.rooms[0], adultCount: 2, childCount: 0 }]
      ),
      bookingModule.confirmPendingBooking(
        prisma,
        ids.admin,
        secondPending.id,
        [{ roomId: ids.rooms[0], adultCount: 2, childCount: 0 }]
      ),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
  });
});
