import "dotenv/config";

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";

const authState = vi.hoisted(() => ({
  principal: null as { id: string; role: "ADMIN" | "STAFF" } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/authz", () => ({
  requireAdmin: async () => {
    if (!authState.principal) throw new Error("Authentication required");
    if (authState.principal.role !== "ADMIN") throw new Error("Administrator authorization required");
    return { id: authState.principal.id };
  },
}));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDatabase = Boolean(testDatabaseUrl) && testDatabaseUrl !== process.env.DATABASE_URL;
const integration = hasIsolatedTestDatabase ? describe : describe.skip;

let prisma: typeof import("@/lib/prisma").prisma;
let payments: typeof import("@/lib/payments");
const adminId = randomUUID();
const staffId = randomUUID();
let sequence = 0;

async function withRollback(run: (client: PrismaClient) => Promise<void>) {
  const marker = new Error("rollback payment integration fixture");
  try {
    await prisma.$transaction(async (tx) => {
      const client = new Proxy(tx, {
        get(target, property) {
          if (property === "$transaction") {
            return (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx);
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

async function createBooking(
  client: PrismaClient,
  options: { status?: "CONFIRMED" | "PENDING_CONFIRMATION" | "REJECTED"; totals?: number[] } = {}
) {
  sequence += 1;
  const id = randomUUID();
  const booking = await client.booking.create({
    data: {
      id,
      publicReference: `PAYMENT-TEST-${id}`,
      source: "ADMIN",
      status: options.status ?? "CONFIRMED",
      checkInDate: new Date("2027-04-10T00:00:00.000Z"),
      checkOutDate: new Date("2027-04-12T00:00:00.000Z"),
      adultCount: 1,
      roomCount: 1,
      primaryGuestFirstName: "Payment",
      primaryGuestLastName: `Test ${sequence}`,
      primaryGuestEmail: `payment-test-${id}@example.invalid`,
      primaryGuestPhone: "+256700000000",
    },
  });
  const totals = options.totals ?? [300_000];
  const snapshots = [];
  for (let index = 0; index < totals.length; index += 1) {
    snapshots.push(await client.bookingPriceSnapshot.create({
      data: {
        bookingId: booking.id,
        version: index + 1,
        numberOfNights: 2,
        roomSubtotalUgx: totals[index]!,
        serviceTotalUgx: 0,
        discountUgx: 0,
        grandTotalUgx: totals[index]!,
        calculationCode: "PAYMENT_INTEGRATION_TEST",
        calculationVersion: 1,
        createdById: adminId,
      },
    }));
  }
  return { booking, snapshots };
}

function actAsAdmin() {
  authState.principal = { id: adminId, role: "ADMIN" };
}

integration("manual payment services", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    ({ prisma } = await import("@/lib/prisma"));
    payments = await import("@/lib/payments");
    await prisma.user.createMany({
      data: [
        { id: adminId, name: "Payment Test Admin", email: `payment-admin-${adminId}@example.invalid`, role: "ADMIN", isActive: true },
        { id: staffId, name: "Payment Test Staff", email: `payment-staff-${staffId}@example.invalid`, role: "STAFF", isActive: true },
      ],
    });
  }, 20_000);

  beforeEach(() => {
    authState.principal = null;
  });

  afterAll(async () => {
    authState.principal = null;
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { id: { in: [adminId, staffId] } } });
    await prisma.$disconnect();
  });

  it("denies anonymous and STAFF access to recording, review and balances", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client);
      actAsAdmin();
      const payment = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 50_000,
        method: "CASH",
        receivedAt: "2027-04-10",
        internalNote: "Front desk cash test",
      }, client);
      const historyBefore = await client.paymentStatusHistory.findMany({ where: { paymentId: payment.id } });

      authState.principal = null;
      await expect(payments.recordPayment({ bookingId: booking.id, amountUgx: 1, method: "CASH", receivedAt: "2027-04-10", internalNote: "x" }, client)).rejects.toThrow();
      await expect(payments.verifyPayment({ paymentId: payment.id, evidenceChecked: true }, client)).rejects.toThrow();
      await expect(payments.rejectPayment({ paymentId: payment.id, reason: "Not valid." }, client)).rejects.toThrow();
      await expect(payments.getBookingPaymentPosition(booking.id, client)).rejects.toThrow();

      authState.principal = { id: staffId, role: "STAFF" };
      await expect(payments.recordPayment({ bookingId: booking.id, amountUgx: 1, method: "CASH", receivedAt: "2027-04-10", internalNote: "x" }, client)).rejects.toThrow();
      await expect(payments.verifyPayment({ paymentId: payment.id, evidenceChecked: true }, client)).rejects.toThrow();
      await expect(payments.rejectPayment({ paymentId: payment.id, reason: "Not valid." }, client)).rejects.toThrow();
      await expect(payments.getBookingPaymentPosition(booking.id, client)).rejects.toThrow();

      expect(await client.paymentRecord.findUniqueOrThrow({ where: { id: payment.id } })).toMatchObject({ status: "PENDING", reviewedById: null });
      await expect(client.paymentStatusHistory.findMany({ where: { paymentId: payment.id } })).resolves.toEqual(historyBefore);
    });
  });

  it("records supported methods as pending against the latest snapshot with ADMIN attribution", async () => {
    await withRollback(async (client) => {
      const { booking, snapshots } = await createBooking(client, { totals: [250_000, 300_000] });
      actAsAdmin();
      const records = await Promise.all([
        payments.recordPayment({ bookingId: booking.id, amountUgx: 20_000, method: "MOBILE_MONEY", reference: "MM-TEST-1", receivedAt: "2027-04-10" }, client),
        payments.recordPayment({ bookingId: booking.id, amountUgx: 30_000, method: "VISA_MASTERCARD", reference: "CARD-TEST-1", receivedAt: "2027-04-10" }, client),
        payments.recordPayment({ bookingId: booking.id, amountUgx: 10_000, method: "CASH", receivedAt: "2027-04-10", internalNote: "Cash test note" }, client),
      ]);

      expect(records).toHaveLength(3);
      for (const payment of records) {
        expect(payment).toMatchObject({
          bookingId: booking.id,
          priceSnapshotId: snapshots[1]!.id,
          status: "PENDING",
          recordedById: adminId,
          reviewedById: null,
        });
        expect(payment.statusHistory).toMatchObject([
          { fromStatus: null, toStatus: "PENDING", actorId: adminId },
        ]);
      }
    });
  });

  it("rejects payments for pending and rejected bookings", async () => {
    await withRollback(async (client) => {
      const pending = await createBooking(client, { status: "PENDING_CONFIRMATION" });
      const rejected = await createBooking(client, { status: "REJECTED" });
      actAsAdmin();
      const input = (bookingId: string) => ({ bookingId, amountUgx: 10_000, method: "CASH" as const, receivedAt: "2027-04-10", internalNote: "Cash note" });
      await expect(payments.recordPayment(input(pending.booking.id), client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(payments.recordPayment(input(rejected.booking.id), client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(client.paymentRecord.count()).resolves.toBe(0);
    });
  });

  it("rejects invalid amounts and missing method-specific information", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client);
      actAsAdmin();
      const base = { bookingId: booking.id, method: "MOBILE_MONEY" as const, reference: "MM-VALID", receivedAt: "2027-04-10" };
      for (const amountUgx of [0, -1, 1.5, 2_147_483_648]) {
        await expect(payments.recordPayment({ ...base, amountUgx }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      }
      await expect(payments.recordPayment({ ...base, amountUgx: 10_000, reference: " " }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(payments.recordPayment({ bookingId: booking.id, amountUgx: 10_000, method: "VISA_MASTERCARD", receivedAt: "2027-04-10" }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(payments.recordPayment({ bookingId: booking.id, amountUgx: 10_000, method: "CASH", receivedAt: "2027-04-10", internalNote: " " }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(payments.recordPayment({ ...base, amountUgx: 10_000, receivedAt: "2027-02-30" }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await expect(client.paymentRecord.count()).resolves.toBe(0);
    });
  });

  it("excludes pending and rejected payments and calculates multiple verified instalments", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client, { totals: [300_000] });
      actAsAdmin();
      const first = await payments.recordPayment({ bookingId: booking.id, amountUgx: 100_000, method: "MOBILE_MONEY", reference: "MM-INSTALLMENT-1", receivedAt: "2027-04-10" }, client);
      const pendingPosition = await payments.getBookingPaymentPosition(booking.id, client);
      expect(pendingPosition).toMatchObject({ verifiedUgx: 0, pendingUgx: 100_000, balanceDueUgx: 300_000, settlementStatus: "UNPAID" });
      await payments.verifyPayment({ paymentId: first.id, evidenceChecked: true }, client);

      const second = await payments.recordPayment({ bookingId: booking.id, amountUgx: 150_000, method: "CASH", receivedAt: "2027-04-11", internalNote: "Second instalment" }, client);
      await payments.verifyPayment({ paymentId: second.id, evidenceChecked: true }, client);
      const partial = await payments.getBookingPaymentPosition(booking.id, client);
      expect(partial).toMatchObject({ verifiedUgx: 250_000, pendingUgx: 0, rejectedUgx: 0, balanceDueUgx: 50_000, customerCreditUgx: 0, settlementStatus: "PARTIALLY_PAID" });

      const rejected = await payments.recordPayment({ bookingId: booking.id, amountUgx: 80_000, method: "VISA_MASTERCARD", reference: "CARD-REJECTED", receivedAt: "2027-04-12" }, client);
      await payments.rejectPayment({ paymentId: rejected.id, reason: "Reference did not match the evidence." }, client);
      const afterRejected = await payments.getBookingPaymentPosition(booking.id, client);
      expect(afterRejected).toMatchObject({ verifiedUgx: 250_000, rejectedUgx: 80_000, balanceDueUgx: 50_000, settlementStatus: "PARTIALLY_PAID" });

      const final = await payments.recordPayment({ bookingId: booking.id, amountUgx: 50_000, method: "MOBILE_MONEY", reference: "MM-INSTALLMENT-2", receivedAt: "2027-04-13" }, client);
      await payments.verifyPayment({ paymentId: final.id, evidenceChecked: true }, client);
      await expect(payments.getBookingPaymentPosition(booking.id, client)).resolves.toMatchObject({
        verifiedUgx: 300_000,
        balanceDueUgx: 0,
        customerCreditUgx: 0,
        settlementStatus: "FULLY_PAID",
      });
    });
  });

  it("represents verified overpayments as customer credit", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client, { totals: [100_000] });
      actAsAdmin();
      const payment = await payments.recordPayment({ bookingId: booking.id, amountUgx: 140_000, method: "CASH", receivedAt: "2027-04-10", internalNote: "Overpayment test" }, client);
      await payments.verifyPayment({ paymentId: payment.id, evidenceChecked: true }, client);
      await expect(payments.getBookingPaymentPosition(booking.id, client)).resolves.toMatchObject({
        totalUgx: 100_000,
        verifiedUgx: 140_000,
        balanceDueUgx: 0,
        customerCreditUgx: 40_000,
        settlementStatus: "CREDIT",
      });
    });
  });

  it("retains payments from older snapshots while using the latest snapshot total", async () => {
    await withRollback(async (client) => {
      const { booking, snapshots } = await createBooking(client, { totals: [300_000] });
      const originalSnapshot = snapshots[0]!;
      actAsAdmin();

      const verified = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 100_000,
        method: "MOBILE_MONEY",
        reference: "MM-OLDER-SNAPSHOT-VERIFIED",
        receivedAt: "2027-04-10",
      }, client);
      await payments.verifyPayment({ paymentId: verified.id, evidenceChecked: true }, client);

      const pending = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 75_000,
        method: "CASH",
        receivedAt: "2027-04-11",
        internalNote: "Pending payment on original snapshot",
      }, client);
      const rejected = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 25_000,
        method: "VISA_MASTERCARD",
        reference: "CARD-OLDER-SNAPSHOT-REJECTED",
        receivedAt: "2027-04-12",
      }, client);
      await payments.rejectPayment({ paymentId: rejected.id, reason: "Evidence did not match." }, client);

      const currentSnapshot = await client.bookingPriceSnapshot.create({
        data: {
          bookingId: booking.id,
          version: 2,
          numberOfNights: 2,
          roomSubtotalUgx: 350_000,
          serviceTotalUgx: 0,
          discountUgx: 0,
          grandTotalUgx: 350_000,
          calculationCode: "PAYMENT_INTEGRATION_TEST_REVISED_TOTAL",
          calculationVersion: 1,
          createdById: adminId,
        },
      });

      const position = await payments.getBookingPaymentPosition(booking.id, client);
      expect(position).toMatchObject({
        priceSnapshotId: currentSnapshot.id,
        totalUgx: 350_000,
        verifiedUgx: 100_000,
        pendingUgx: 75_000,
        rejectedUgx: 25_000,
        balanceDueUgx: 250_000,
        customerCreditUgx: 0,
        settlementStatus: "PARTIALLY_PAID",
      });
      expect(position.payments).toHaveLength(3);
      expect(position.payments).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: verified.id, priceSnapshotId: originalSnapshot.id, status: "VERIFIED", amountUgx: 100_000 }),
        expect.objectContaining({ id: pending.id, priceSnapshotId: originalSnapshot.id, status: "PENDING", amountUgx: 75_000 }),
        expect.objectContaining({ id: rejected.id, priceSnapshotId: originalSnapshot.id, status: "REJECTED", amountUgx: 25_000 }),
      ]));
      await expect(client.paymentRecord.findMany({ where: { bookingId: booking.id }, select: { id: true, priceSnapshotId: true } })).resolves.toEqual(expect.arrayContaining([
        { id: verified.id, priceSnapshotId: originalSnapshot.id },
        { id: pending.id, priceSnapshotId: originalSnapshot.id },
        { id: rejected.id, priceSnapshotId: originalSnapshot.id },
      ]));
    });
  });

  it("lists payment records for administrators with status filters and original snapshot details", async () => {
    await withRollback(async (client) => {
      const { booking, snapshots } = await createBooking(client, { totals: [300_000, 350_000] });
      actAsAdmin();
      const pending = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 25_000,
        method: "CASH",
        receivedAt: "2027-04-10",
        internalNote: "Cash counter record",
      }, client);
      const verified = await payments.recordPayment({
        bookingId: booking.id,
        amountUgx: 40_000,
        method: "MOBILE_MONEY",
        reference: "OVERVIEW-MM-1",
        receivedAt: "2027-04-10",
      }, client);
      await payments.verifyPayment({ paymentId: verified.id, evidenceChecked: true }, client);

      const all = await payments.listAdminPaymentRecords(undefined, client);
      expect(all).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: pending.id, status: "PENDING", priceSnapshot: { version: 2 }, booking: { id: booking.id, publicReference: booking.publicReference, primaryGuestFirstName: "Payment", primaryGuestLastName: expect.any(String) } }),
        expect.objectContaining({ id: verified.id, status: "VERIFIED" }),
      ]));
      await expect(payments.listAdminPaymentRecords("PENDING", client)).resolves.toEqual([
        expect.objectContaining({ id: pending.id, priceSnapshot: { version: 2 } }),
      ]);
      expect(snapshots).toHaveLength(2);

      authState.principal = { id: staffId, role: "STAFF" };
      await expect(payments.listAdminPaymentRecords(undefined, client)).rejects.toThrow();
      authState.principal = null;
      await expect(payments.listAdminPaymentRecords(undefined, client)).rejects.toThrow();
    });
  });

  it("requires deliberate evidence confirmation and preserves verification/rejection actor history", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client);
      actAsAdmin();
      const verified = await payments.recordPayment({ bookingId: booking.id, amountUgx: 10_000, method: "CASH", receivedAt: "2027-04-10", internalNote: "Verified history" }, client);
      await expect(payments.verifyPayment({ paymentId: verified.id, evidenceChecked: false }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      expect(await client.paymentRecord.findUniqueOrThrow({ where: { id: verified.id } })).toMatchObject({ status: "PENDING", reviewedById: null });
      await payments.verifyPayment({ paymentId: verified.id, evidenceChecked: true }, client);
      const verifiedHistory = await client.paymentStatusHistory.findMany({ where: { paymentId: verified.id }, orderBy: { createdAt: "asc" } });
      expect(verifiedHistory).toMatchObject([
        { fromStatus: null, toStatus: "PENDING", actorId: adminId },
        { fromStatus: "PENDING", toStatus: "VERIFIED", actorId: adminId, reason: "Administrator confirmed payment evidence was checked." },
      ]);
      expect(await client.paymentRecord.findUniqueOrThrow({ where: { id: verified.id } })).toMatchObject({ recordedById: adminId, reviewedById: adminId, status: "VERIFIED" });

      const rejected = await payments.recordPayment({ bookingId: booking.id, amountUgx: 15_000, method: "MOBILE_MONEY", reference: "MM-REJECT-1", receivedAt: "2027-04-10" }, client);
      await expect(payments.rejectPayment({ paymentId: rejected.id, reason: "  no " }, client)).rejects.toBeInstanceOf(payments.PaymentServiceValidationError);
      await payments.rejectPayment({ paymentId: rejected.id, reason: "Evidence did not match." }, client);
      const rejectedHistory = await client.paymentStatusHistory.findMany({ where: { paymentId: rejected.id }, orderBy: { createdAt: "asc" } });
      expect(rejectedHistory).toMatchObject([
        { fromStatus: null, toStatus: "PENDING", actorId: adminId },
        { fromStatus: "PENDING", toStatus: "REJECTED", actorId: adminId, reason: "Evidence did not match." },
      ]);
    });
  });

  it("rejects duplicate verification and rejection attempts", async () => {
    await withRollback(async (client) => {
      const { booking } = await createBooking(client);
      actAsAdmin();
      const payment = await payments.recordPayment({ bookingId: booking.id, amountUgx: 10_000, method: "CASH", receivedAt: "2027-04-10", internalNote: "One review only" }, client);
      await payments.verifyPayment({ paymentId: payment.id, evidenceChecked: true }, client);
      await expect(payments.verifyPayment({ paymentId: payment.id, evidenceChecked: true }, client)).rejects.toBeInstanceOf(payments.PaymentReviewConflictError);
      await expect(payments.rejectPayment({ paymentId: payment.id, reason: "Second review attempt." }, client)).rejects.toBeInstanceOf(payments.PaymentReviewConflictError);
      await expect(client.paymentStatusHistory.count({ where: { paymentId: payment.id } })).resolves.toBe(2);
    });
  });
});
