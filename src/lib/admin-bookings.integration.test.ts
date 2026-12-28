import "dotenv/config";

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BookingAuthorizationError,
  BookingValidationError,
  RoomAllocationUnavailableError,
  releaseBookingAllocations,
} from "@/lib/booking";
import type { PrismaClient } from "@/generated/prisma/client";

const authMocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/authz", () => ({ requireAdmin: authMocks.requireAdmin }));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDatabase =
  Boolean(testDatabaseUrl) && testDatabaseUrl !== process.env.DATABASE_URL;
const integration = hasIsolatedTestDatabase ? describe : describe.skip;

let prisma: typeof import("@/lib/prisma").prisma;
let adminBookings: typeof import("@/lib/admin-bookings");
let adminActions: typeof import("@/app/admin/bookings/actions");

const adminId = randomUUID();
const staffId = randomUUID();
const bookingPrefix = `KV-ADMIN-${randomUUID().slice(0, 8).toUpperCase()}`;
let requestSequence = 0;

async function createRequest(
  client: PrismaClient,
  overrides: Record<string, unknown> = {}
) {
  const category = await client.roomCategory.findUniqueOrThrow({
    where: { slug: "standard" },
  });
  requestSequence += 1;
  const booking = await client.booking.create({
    data: {
      publicReference: `${bookingPrefix}-${requestSequence}`,
      source: "PUBLIC",
      status: "PENDING_CONFIRMATION",
      checkInDate: new Date("2027-03-10T00:00:00.000Z"),
      checkOutDate: new Date("2027-03-13T00:00:00.000Z"),
      adultCount: 2,
      childCount: 0,
      roomCount: 2,
      requestedRoomCategoryId: category.id,
      primaryGuestFirstName: "Ada",
      primaryGuestLastName: "Mirembe",
      primaryGuestEmail: "ada.admin-test@example.com",
      primaryGuestPhone: "+256701234567",
      ...overrides,
    },
  });
  await client.bookingStatusHistory.create({
    data: {
      bookingId: booking.id,
      toStatus: "PENDING_CONFIRMATION",
      reason: "Guest submitted a booking request for administrator review.",
    },
  });
  return booking;
}

async function createInventory(
  client: PrismaClient,
  categorySlug: "standard" | "deluxe",
  count: number
) {
  const category = await client.roomCategory.findUniqueOrThrow({
    where: { slug: categorySlug },
  });
  const rooms = await Promise.all(
    Array.from({ length: count }, (_, index) =>
      client.room.create({
        data: {
          categoryId: category.id,
          code: `${bookingPrefix}-ROOM-${categorySlug}-${index + 1}`,
          isActive: true,
        },
      })
    )
  );
  return rooms;
}

async function withRollback(
  run: (client: PrismaClient) => Promise<void>
) {
  const rollbackMarker = new Error("rollback integration fixture");
  try {
    await prisma.$transaction(async (tx) => {
      const client = new Proxy(tx, {
        get(target, property) {
          if (property === "$transaction") {
            return (callback: (transaction: typeof tx) => Promise<unknown>) =>
              callback(tx);
          }
          return Reflect.get(target, property, target);
        },
      }) as unknown as PrismaClient;
      await run(client);
      throw rollbackMarker;
    });
  } catch (error) {
    if (error !== rollbackMarker) throw error;
  }
}

integration("administrator booking management", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    ({ prisma } = await import("@/lib/prisma"));
    adminBookings = await import("@/lib/admin-bookings");
    adminActions = await import("@/app/admin/bookings/actions");
    await prisma.user.createMany({
      data: [
        {
          id: adminId,
          name: "Booking Test Admin",
          email: `booking-admin-${adminId}@example.com`,
          role: "ADMIN",
          isActive: true,
        },
        {
          id: staffId,
          name: "Booking Test Staff",
          email: `booking-staff-${staffId}@example.com`,
          role: "STAFF",
          isActive: true,
        },
      ],
    });
    authMocks.requireAdmin.mockResolvedValue({ id: adminId });
  }, 20_000);

  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { id: { in: [adminId, staffId] } } });
    await prisma.$disconnect();
  });

  it("lists, searches, filters and retrieves request details", async () => {
    await withRollback(async (client) => {
    const booking = await createRequest(client);

    const byName = await adminBookings.listAdminBookings(client, {
      search: "Ada Mirembe",
      status: "PENDING_CONFIRMATION",
      pageSize: 10,
    });
    expect(byName.bookings.map(({ id }) => id)).toContain(booking.id);

    const byReference = await adminBookings.listAdminBookings(client, {
      search: booking.publicReference,
    });
    expect(byReference.bookings.map(({ id }) => id)).toContain(booking.id);

    const byPhone = await adminBookings.listAdminBookings(client, {
      search: "701234567",
    });
    expect(byPhone.bookings.map(({ id }) => id)).toContain(booking.id);

    const wrongStatus = await adminBookings.listAdminBookings(client, {
      search: booking.publicReference,
      status: "CONFIRMED",
    });
    expect(wrongStatus.total).toBe(0);

    const details = await adminBookings.getAdminBookingDetails(booking.id, client);
    expect(details).toMatchObject({
      publicReference: booking.publicReference,
      status: "PENDING_CONFIRMATION",
      roomCount: 2,
      adultCount: 2,
      childCount: 0,
      requestedRoomCategory: { name: "Standard" },
    });
    expect(details?.statusHistory).toHaveLength(1);
    });
  });

  it("validates rates server-side and stores calculated immutable price versions", async () => {
    await withRollback(async (client) => {
    const booking = await createRequest(client);

    await expect(
      adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: booking.id,
        nightlyRatesUgx: [99_999, 120_000],
      })
    ).rejects.toBeInstanceOf(BookingValidationError);
    await expect(
      adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: booking.id,
        nightlyRatesUgx: [100_000],
      })
    ).rejects.toBeInstanceOf(BookingValidationError);

    const first = await adminBookings.saveAdminAgreedBookingPrice(
      client,
      adminId,
      { bookingId: booking.id, nightlyRatesUgx: [100_000, 120_000] }
    );
    expect(first).toMatchObject({ version: 1, grandTotalUgx: 660_000 });

    const second = await adminBookings.saveAdminAgreedBookingPrice(
      client,
      adminId,
      { bookingId: booking.id, nightlyRatesUgx: [110_000, 120_000] }
    );
    expect(second).toMatchObject({ version: 2, grandTotalUgx: 690_000 });

    const snapshots = await client.bookingPriceSnapshot.findMany({
      where: { bookingId: booking.id },
      orderBy: { version: "asc" },
      include: { adminRoomPriceLines: { orderBy: { requestSequence: "asc" } } },
    });
    expect(snapshots[0]).toMatchObject({
      roomSubtotalUgx: 660_000,
      grandTotalUgx: 660_000,
      serviceTotalUgx: 0,
      discountUgx: 0,
    });
    expect(snapshots[0]?.adminRoomPriceLines.map(({ nightlyRateUgx }) => nightlyRateUgx)).toEqual([
      100_000,
      120_000,
    ]);
    expect(snapshots[1]?.adminRoomPriceLines.map(({ nightlyRateUgx }) => nightlyRateUgx)).toEqual([
      110_000,
      120_000,
    ]);
    });
  });

  it("rejects pending requests with an actor and reason in history", async () => {
    await withRollback(async (client) => {
    const booking = await createRequest(client);
    await expect(
      adminBookings.rejectAdminBookingRequest(client, adminId, {
        bookingId: booking.id,
        reason: "Requested dates cannot be accommodated.",
      })
    ).resolves.toMatchObject({ status: "REJECTED" });

    const rejected = await client.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: { statusHistory: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.statusHistory[0]).toMatchObject({
      fromStatus: "PENDING_CONFIRMATION",
      toStatus: "REJECTED",
      reason: "Requested dates cannot be accommodated.",
      actorId: adminId,
    });
    });
  });

  it("blocks confirmation without enough physical rooms and leaves the request pending", async () => {
    await withRollback(async (client) => {
    await createInventory(client, "standard", 1);
    const booking = await createRequest(client);
    await adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
      bookingId: booking.id,
      nightlyRatesUgx: [100_000, 100_000],
    });

    await expect(
      adminBookings.confirmAdminBookingWithAvailableInventory(
        client,
        adminId,
        booking.id
      )
    ).rejects.toBeInstanceOf(RoomAllocationUnavailableError);
    await expect(
      client.booking.findUniqueOrThrow({ where: { id: booking.id } })
    ).resolves.toMatchObject({ status: "PENDING_CONFIRMATION" });
    await expect(
      client.bookingRoomAllocation.count({ where: { bookingId: booking.id } })
    ).resolves.toBe(0);
    await expect(
      client.bookedRoomNight.count({
        where: { allocation: { bookingId: booking.id } },
      })
    ).resolves.toBe(0);
    });
  });

  it("confirms a multiple-room request with available category inventory", async () => {
    await withRollback(async (client) => {
      const rooms = await createInventory(client, "standard", 2);
      const booking = await createRequest(client);
      await adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: booking.id,
        nightlyRatesUgx: [100_000, 110_000],
      });

      const confirmed =
        await adminBookings.confirmAdminBookingWithAvailableInventory(
          client,
          adminId,
          booking.id
        );

      expect(confirmed.status).toBe("CONFIRMED");
      const allocations = await client.bookingRoomAllocation.findMany({
        where: { bookingId: booking.id },
        include: { room: true, roomNights: true },
      });
      expect(allocations).toHaveLength(2);
      expect(new Set(allocations.map(({ roomId }) => roomId)).size).toBe(2);
      expect(allocations.every(({ roomId }) => rooms.some((room) => room.id === roomId))).toBe(true);
      expect(allocations.map(({ roomNights }) => roomNights.length)).toEqual([3, 3]);
    });
  });

  it("prevents overlapping admin confirmations and leaves the later request pending", async () => {
    await withRollback(async (client) => {
      await createInventory(client, "standard", 1);
      const first = await createRequest(client, { roomCount: 1, adultCount: 1 });
      await adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: first.id,
        nightlyRatesUgx: [100_000],
      });
      await adminBookings.confirmAdminBookingWithAvailableInventory(
        client,
        adminId,
        first.id
      );

      const overlapping = await createRequest(client, {
        roomCount: 1,
        adultCount: 1,
      });
      await adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: overlapping.id,
        nightlyRatesUgx: [100_000],
      });
      await expect(
        adminBookings.confirmAdminBookingWithAvailableInventory(
          client,
          adminId,
          overlapping.id
        )
      ).rejects.toBeInstanceOf(RoomAllocationUnavailableError);

      await expect(
        client.booking.findUniqueOrThrow({ where: { id: overlapping.id } })
      ).resolves.toMatchObject({ status: "PENDING_CONFIRMATION" });
      await expect(
        client.bookingRoomAllocation.count({ where: { bookingId: overlapping.id } })
      ).resolves.toBe(0);
      await expect(
        client.bookedRoomNight.count({
          where: { allocation: { bookingId: overlapping.id } },
        })
      ).resolves.toBe(0);
    });
  });

  it("denies staff and anonymous action access", async () => {
    await withRollback(async (client) => {
    const booking = await createRequest(client);
    await expect(
      adminBookings.rejectAdminBookingRequest(client, staffId, {
        bookingId: booking.id,
        reason: "Staff may not reject requests.",
      })
    ).rejects.toBeInstanceOf(BookingValidationError);

    authMocks.requireAdmin.mockRejectedValueOnce(new Error("unauthorized"));
    const formData = new FormData();
    formData.set("bookingId", booking.id);
    formData.set("reason", "Unauthenticated rejection attempt.");
    await expect(
      adminActions.rejectBookingAction(
        adminActions.initialAdminBookingActionState,
        formData
      )
    ).resolves.toMatchObject({ status: "error" });
    });
  });

  it("denies staff price-version and room-allocation mutations without changing records", async () => {
    await withRollback(async (client) => {
      await createInventory(client, "standard", 1);
      const booking = await createRequest(client, {
        roomCount: 1,
        adultCount: 1,
      });
      await adminBookings.saveAdminAgreedBookingPrice(client, adminId, {
        bookingId: booking.id,
        nightlyRatesUgx: [100_000],
      });

      const pricesBeforeStaffAttempt = await client.bookingPriceSnapshot.findMany({
        where: { bookingId: booking.id },
        include: { adminRoomPriceLines: true },
        orderBy: { version: "asc" },
      });
      const bookingBeforeStaffAttempt = await client.booking.findUniqueOrThrow({
        where: { id: booking.id },
      });

      await expect(
        adminBookings.saveAdminAgreedBookingPrice(client, staffId, {
          bookingId: booking.id,
          nightlyRatesUgx: [120_000],
        })
      ).rejects.toBeInstanceOf(BookingValidationError);
      await expect(
        adminBookings.confirmAdminBookingWithAvailableInventory(
          client,
          staffId,
          booking.id
        )
      ).rejects.toBeInstanceOf(BookingAuthorizationError);

      await expect(
        client.bookingPriceSnapshot.findMany({
          where: { bookingId: booking.id },
          include: { adminRoomPriceLines: true },
          orderBy: { version: "asc" },
        })
      ).resolves.toEqual(pricesBeforeStaffAttempt);
      await expect(
        client.booking.findUniqueOrThrow({ where: { id: booking.id } })
      ).resolves.toMatchObject({
        status: bookingBeforeStaffAttempt.status,
        version: bookingBeforeStaffAttempt.version,
      });
      await expect(
        client.bookingRoomAllocation.count({ where: { bookingId: booking.id } })
      ).resolves.toBe(0);

      await adminBookings.confirmAdminBookingWithAvailableInventory(
        client,
        adminId,
        booking.id
      );
      const allocation = await client.bookingRoomAllocation.findFirstOrThrow({
        where: { bookingId: booking.id, status: "ACTIVE" },
      });
      const allocationBeforeStaffAttempt = await client.bookingRoomAllocation.findUniqueOrThrow({
        where: { id: allocation.id },
        include: { roomNights: true },
      });

      await expect(
        releaseBookingAllocations(client, staffId, allocation.id, "REALLOCATION")
      ).rejects.toBeInstanceOf(BookingAuthorizationError);
      await expect(
        client.bookingRoomAllocation.findUniqueOrThrow({
          where: { id: allocation.id },
          include: { roomNights: true },
        })
      ).resolves.toEqual(allocationBeforeStaffAttempt);
    });
  });
});
