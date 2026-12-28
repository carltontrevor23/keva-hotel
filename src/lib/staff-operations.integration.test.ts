import "dotenv/config";

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";

vi.mock("server-only", () => ({}));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const integration = testDatabaseUrl && testDatabaseUrl !== process.env.DATABASE_URL ? describe : describe.skip;
let prisma: typeof import("@/lib/prisma").prisma;
let staffOperations: typeof import("@/lib/staff-operations");
const staffId = randomUUID();
const adminId = randomUUID();
const fixturePrefix = `STAFF-OPS-${randomUUID().slice(0, 8).toUpperCase()}`;
let sequence = 0;

function dates() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  const today = new Date(Date.UTC(read("year"), read("month") - 1, read("day")));
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return { today, tomorrow };
}

async function withRollback(run: (client: PrismaClient) => Promise<void>) {
  const marker = new Error("rollback staff test fixture");
  try {
    await prisma.$transaction(async (tx) => {
      const client = new Proxy(tx, {
        get(target, property) {
          if (property === "$transaction") {
            return (callback: (inner: typeof tx) => Promise<unknown>) => callback(tx);
          }
          return Reflect.get(target, property, target);
        },
      }) as unknown as PrismaClient;
      await run(client);
      throw marker;
    });
  } catch (error) {
    if (error !== marker) throw error;
  }
}

async function fixture(client: PrismaClient, status: "CONFIRMED" | "PENDING_CONFIRMATION" = "CONFIRMED") {
  sequence += 1;
  const category = await client.roomCategory.findUniqueOrThrow({ where: { slug: "standard" } });
  const room = await client.room.create({
    data: { categoryId: category.id, code: `${fixturePrefix}-${sequence}`, isActive: true },
  });
  const { today, tomorrow } = dates();
  const booking = await client.booking.create({
    data: {
      publicReference: `${fixturePrefix}-BOOKING-${sequence}`,
      source: "PUBLIC",
      status,
      checkInDate: today,
      checkOutDate: tomorrow,
      adultCount: 1,
      childCount: 0,
      roomCount: 1,
      requestedRoomCategoryId: category.id,
      primaryGuestFirstName: "Grace",
      primaryGuestLastName: "Nakato",
      primaryGuestEmail: "grace.staff-test@example.com",
      primaryGuestPhone: "+256701112233",
    },
  });
  await client.bookingStatusHistory.create({
    data: { bookingId: booking.id, toStatus: status, reason: "Integration fixture.", actorId: adminId },
  });
  if (status === "CONFIRMED") {
    const allocation = await client.bookingRoomAllocation.create({
      data: {
        bookingId: booking.id,
        roomCategoryId: category.id,
        roomId: room.id,
        checkInDate: today,
        checkOutDate: tomorrow,
        adultCount: 1,
        assignedById: adminId,
      },
    });
    await client.bookedRoomNight.create({
      data: { roomId: room.id, roomAllocationId: allocation.id, stayDate: today },
    });
  }
  return { booking, room };
}

integration("staff operations", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    ({ prisma } = await import("@/lib/prisma"));
    staffOperations = await import("@/lib/staff-operations");
    await prisma.user.createMany({
      data: [
        { id: staffId, name: "Staff Operations Test", email: `staff-ops-${staffId}@example.com`, role: "STAFF", isActive: true },
        { id: adminId, name: "Admin Operations Test", email: `admin-ops-${adminId}@example.com`, role: "ADMIN", isActive: true },
      ],
    });
  }, 20_000);

  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { id: { in: [staffId, adminId] } } });
    await prisma.$disconnect();
  });

  it("lets staff search confirmed operational bookings without returning pending requests", async () => {
    await withRollback(async (client) => {
      const { booking, room } = await fixture(client);
      const pending = await fixture(client, "PENDING_CONFIRMATION");
      const byGuest = await staffOperations.listStaffBookings(client, staffId, { search: "Grace Nakato" });
      expect(byGuest.map(({ id }) => id)).toContain(booking.id);
      expect(byGuest.map(({ id }) => id)).not.toContain(pending.booking.id);
      const details = await staffOperations.getStaffBookingDetails(client, staffId, booking.id);
      expect(details).toMatchObject({ primaryGuestPhone: "+256701112233", roomCount: 1 });
      expect(details?.allocations[0]?.room.code).toBe(room.code);
      expect(Object.keys(details ?? {})).not.toContain("priceSnapshots");
      await expect(staffOperations.getStaffBookingDetails(client, staffId, pending.booking.id)).resolves.toBeNull();
      await expect(staffOperations.checkInStaffBooking(client, staffId, pending.booking.id)).rejects.toBeInstanceOf(staffOperations.StaffOperationsValidationError);
    });
  });

  it("records check-in and check-out once, attributes both, and releases room nights", async () => {
    await withRollback(async (client) => {
      const { booking } = await fixture(client);
      const checkedIn = await staffOperations.checkInStaffBooking(client, staffId, booking.id);
      expect(checkedIn).toMatchObject({ status: "CHECKED_IN", checkedInById: staffId });
      await expect(staffOperations.checkInStaffBooking(client, staffId, booking.id)).rejects.toBeInstanceOf(staffOperations.StaffOperationsValidationError);

      const checkedOut = await staffOperations.checkOutStaffBooking(client, staffId, booking.id);
      expect(checkedOut).toMatchObject({ status: "CHECKED_OUT", checkedOutById: staffId });
      const allocation = await client.bookingRoomAllocation.findFirstOrThrow({ where: { bookingId: booking.id } });
      expect(allocation.status).toBe("RELEASED");
      expect(allocation.releaseReason).toBe("CHECKOUT");
      await expect(client.bookedRoomNight.findMany({ where: { roomAllocationId: allocation.id } })).resolves.toMatchObject([
        { isActive: false, releasedById: staffId, releaseReason: "CHECKOUT" },
      ]);
      await expect(staffOperations.checkOutStaffBooking(client, staffId, booking.id)).rejects.toBeInstanceOf(staffOperations.StaffOperationsValidationError);
      const history = await client.bookingStatusHistory.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "asc" } });
      expect(history.map(({ toStatus }) => toStatus)).toEqual(["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"]);
    });
  });

  it("records append-only notes with authors and permits administrator operational access", async () => {
    await withRollback(async (client) => {
      const { booking } = await fixture(client);
      const note = await staffOperations.addStaffOperationalNote(client, staffId, {
        bookingId: booking.id,
        note: "Guest requested a quiet room.",
      });
      expect(note).toMatchObject({ note: "Guest requested a quiet room.", createdBy: { name: "Staff Operations Test" } });
      const adminNote = await staffOperations.addStaffOperationalNote(client, adminId, {
        bookingId: booking.id,
        note: "Administrator follow-up note.",
      });
      expect(adminNote.createdBy.name).toBe("Admin Operations Test");
      const details = await staffOperations.getStaffBookingDetails(client, adminId, booking.id);
      expect(details?.operationalNotes).toHaveLength(2);
      expect(Object.keys(details ?? {})).not.toContain("priceSnapshots");
      await expect(
        client.bookingOperationalNote.update({ where: { id: note.id }, data: { note: "Edited" } })
      ).rejects.toThrow();
    });
  });

  it("prevents deletion of previously recorded operational notes", async () => {
    await withRollback(async (client) => {
      const { booking } = await fixture(client);
      const note = await staffOperations.addStaffOperationalNote(client, staffId, {
        bookingId: booking.id,
        note: "Keep the guest contact at the desk.",
      });
      await expect(
        client.bookingOperationalNote.delete({ where: { id: note.id } })
      ).rejects.toThrow();
    });
  });

  it("prevents staff lifecycle actions from changing booking data outside check-in and checkout", async () => {
    await withRollback(async (client) => {
      const { booking } = await fixture(client);
      const before = await client.booking.findUniqueOrThrow({ where: { id: booking.id } });
      await expect(staffOperations.checkOutStaffBooking(client, staffId, booking.id)).rejects.toBeInstanceOf(staffOperations.StaffOperationsValidationError);
      await expect(staffOperations.addStaffOperationalNote(client, staffId, { bookingId: booking.id, note: "   " })).rejects.toBeInstanceOf(staffOperations.StaffOperationsValidationError);
      const after = await client.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(after).toMatchObject({
        checkInDate: before.checkInDate,
        checkOutDate: before.checkOutDate,
        requestedRoomCategoryId: before.requestedRoomCategoryId,
        adultCount: before.adultCount,
        childCount: before.childCount,
        primaryGuestFirstName: before.primaryGuestFirstName,
        primaryGuestLastName: before.primaryGuestLastName,
        primaryGuestEmail: before.primaryGuestEmail,
        primaryGuestPhone: before.primaryGuestPhone,
      });
      expect("priceSnapshots" in after).toBe(false);
    });
  });
});
