import "dotenv/config";

import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDatabase =
  Boolean(testDatabaseUrl) && testDatabaseUrl !== process.env.DATABASE_URL;
const integration = hasIsolatedTestDatabase ? describe : describe.skip;

let prisma: typeof import("@/lib/prisma").prisma;
let bookingModule: typeof import("@/lib/booking");
let publicAction: typeof import("@/app/book/actions");
const submissionTokens: string[] = [];

function requestInput(
  overrides: Partial<import("@/lib/booking").PublicBookingRequestInput> = {}
) {
  const submissionToken = randomBytes(24).toString("hex");
  submissionTokens.push(submissionToken);
  return {
    submissionToken,
    checkInDate: "2027-02-10",
    checkOutDate: "2027-02-12",
    categorySlug: "standard" as const,
    roomCount: 1,
    adultCount: 1,
    childCount: 1,
    primaryGuestFirstName: "Guest",
    primaryGuestLastName: "Request",
    primaryGuestEmail: "guest-request@example.com",
    primaryGuestPhone: "+256700000000",
    ...overrides,
  };
}

integration("public guest booking requests", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    ({ prisma } = await import("@/lib/prisma"));
    bookingModule = await import("@/lib/booking");
    publicAction = await import("@/app/book/actions");
  }, 20_000);

  afterAll(async () => {
    if (!prisma || submissionTokens.length === 0) return;

    const bookings = await prisma.booking.findMany({
      where: { publicRequestToken: { in: submissionTokens } },
      select: { id: true },
    });
    const bookingIds = bookings.map(({ id }) => id);
    if (bookingIds.length > 0) {
      await prisma.bookedRoomNight.deleteMany({
        where: { allocation: { bookingId: { in: bookingIds } } },
      });
      await prisma.bookingRoomAllocation.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.bookingStatusHistory.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }
    await prisma.$disconnect();
  });

  it("uses the confirmed category facts without physical Room rows or fixed rates", async () => {
    const standard = await prisma.roomCategory.findUniqueOrThrow({
      where: { slug: "standard" },
    });
    const deluxe = await prisma.roomCategory.findUniqueOrThrow({
      where: { slug: "deluxe" },
    });

    expect(standard).toMatchObject({
      reportedRoomCount: 8,
      maxOccupancy: 2,
      displayRateMinUgx: 100_000,
      displayRateMaxUgx: 120_000,
      baseRateUgx: null,
    });
    expect(deluxe).toMatchObject({
      reportedRoomCount: 4,
      maxOccupancy: 2,
      displayRateMinUgx: 120_000,
      displayRateMaxUgx: 150_000,
      baseRateUgx: null,
    });
    await expect(
      prisma.room.count({
        where: { categoryId: { in: [standard.id, deluxe.id] } },
      })
    ).resolves.toBe(0);
  });

  it("accepts the two guest occupancy boundary for Standard and Deluxe", async () => {
    for (const categorySlug of ["standard", "deluxe"] as const) {
      const result = await bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ categorySlug, adultCount: 1, childCount: 1 })
      );
      const saved = await prisma.booking.findUniqueOrThrow({
        where: { publicReference: result.publicReference },
      });
      expect(saved).toMatchObject({
        status: "PENDING_CONFIRMATION",
        source: "PUBLIC",
        adultCount: 1,
        childCount: 1,
      });
    }
  });

  it("accepts two adults in one room and rejects occupancy above two", async () => {
    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ adultCount: 2, childCount: 0 })
      )
    ).resolves.toMatchObject({ duplicate: false });

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ adultCount: 2, childCount: 1 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);
  });

  it("rejects invalid dates and malformed guest counts", async () => {
    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ checkOutDate: "2027-02-10" })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ adultCount: 0 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ checkInDate: "2027-02-30" })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ childCount: -1 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);
  });

  it("rejects invalid room quantities for each category", async () => {
    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ roomCount: 0 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ roomCount: 9 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);

    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ categorySlug: "deluxe", roomCount: 5 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);
  });

  it("requires an adult in every requested room for later safe allocation", async () => {
    await expect(
      bookingModule.createPublicBookingRequest(
        prisma,
        requestInput({ roomCount: 2, adultCount: 1, childCount: 1 })
      )
    ).rejects.toBeInstanceOf(bookingModule.BookingValidationError);
  });

  it("stores pending requests without allocations or booked nights", async () => {
    const input = requestInput();
    const result = await bookingModule.createPublicBookingRequest(prisma, input);
    const booking = await prisma.booking.findUniqueOrThrow({
      where: { publicReference: result.publicReference },
    });

    expect(booking.status).toBe("PENDING_CONFIRMATION");
    await expect(
      prisma.bookingRoomAllocation.count({ where: { bookingId: booking.id } })
    ).resolves.toBe(0);
    await expect(
      prisma.bookedRoomNight.count({
        where: { allocation: { bookingId: booking.id } },
      })
    ).resolves.toBe(0);
  });

  it("returns the same request reference for duplicate submissions", async () => {
    const input = requestInput();
    const results = await Promise.all([
      bookingModule.createPublicBookingRequest(prisma, input),
      bookingModule.createPublicBookingRequest(prisma, input),
    ]);

    expect(results[0]?.publicReference).toBe(results[1]?.publicReference);
    expect(results.filter(({ duplicate }) => !duplicate)).toHaveLength(1);
    expect(results.filter(({ duplicate }) => duplicate)).toHaveLength(1);
    await expect(
      prisma.booking.count({
        where: { publicRequestToken: input.submissionToken },
      })
    ).resolves.toBe(1);
  });

  it("allows unauthenticated submission through the public server action", async () => {
    const input = requestInput({ categorySlug: "deluxe" });
    const formData = new FormData();
    for (const [key, value] of Object.entries(input)) {
      formData.set(key, String(value));
    }

    const result = await publicAction.submitGuestBookingRequest(
      publicAction.initialBookRequestState,
      formData
    );

    expect(result.status).toBe("submitted");
    expect(result.publicReference).toMatch(/^KV-[A-F0-9]{20}$/);
    expect(Object.keys(result).some((key) => /payment|balance|financial/i.test(key))).toBe(false);
  });
});
