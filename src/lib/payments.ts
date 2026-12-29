import "server-only";

import { Prisma, type PaymentMethod } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const paymentMethods = ["MOBILE_MONEY", "VISA_MASTERCARD", "CASH"] as const;
const maxPostgresInteger = 2_147_483_647;

const recordPaymentSchema = z.object({
  bookingId: z.string().trim().min(1),
  amountUgx: z.number().int().positive().max(maxPostgresInteger),
  method: z.enum(paymentMethods),
  reference: z.string().trim().max(200).optional(),
  receivedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid payment date."),
  internalNote: z.string().trim().max(2000).optional(),
}).superRefine((value, context) => {
  if (value.method !== "CASH" && !value.reference) {
    context.addIssue({
      code: "custom",
      path: ["reference"],
      message: "A transaction reference is required for Mobile Money and Visa/Mastercard payments.",
    });
  }
  if (value.method === "CASH" && !value.internalNote) {
    context.addIssue({
      code: "custom",
      path: ["internalNote"],
      message: "An internal note is required for cash payments.",
    });
  }
  const parsedDate = new Date(`${value.receivedAt}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value.receivedAt) {
    context.addIssue({
      code: "custom",
      path: ["receivedAt"],
      message: "Enter a valid payment date.",
    });
  }
});

const verifyPaymentSchema = z.object({
  paymentId: z.string().trim().min(1),
  evidenceChecked: z.literal(true),
});

const rejectPaymentSchema = z.object({
  paymentId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500),
});

export class PaymentServiceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentServiceValidationError";
  }
}

export class PaymentNotFoundError extends Error {
  constructor() {
    super("Payment or booking was not found.");
    this.name = "PaymentNotFoundError";
  }
}

export class PaymentReviewConflictError extends Error {
  constructor() {
    super("This payment has already been reviewed.");
    this.name = "PaymentReviewConflictError";
  }
}

export class PaymentPriceSnapshotMissingError extends Error {
  constructor() {
    super("The booking does not have an accepted price snapshot.");
    this.name = "PaymentPriceSnapshotMissingError";
  }
}

function firstIssue(error: z.ZodError, fallback: string) {
  return error.issues[0]?.message ?? fallback;
}

function pgCode(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code;
  return undefined;
}

export async function recordPayment(
  rawInput: unknown,
  client: PrismaClient = prisma
) {
  const admin = await requireAdmin();
  const parsed = recordPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PaymentServiceValidationError(
      firstIssue(parsed.error, "Enter valid payment details.")
    );
  }

  const input = parsed.data;
  const receivedAt = new Date(`${input.receivedAt}T00:00:00.000Z`);
  return client.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE
    `);
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
      select: {
        status: true,
        priceSnapshots: {
          orderBy: [{ version: "desc" }, { acceptedAt: "desc" }],
          take: 1,
          select: { id: true },
        },
      },
    });
    if (!booking) throw new PaymentNotFoundError();
    if (booking.status !== "CONFIRMED") {
      throw new PaymentServiceValidationError(
        "Payments can only be recorded against confirmed bookings."
      );
    }
    const snapshot = booking.priceSnapshots[0];
    if (!snapshot) throw new PaymentPriceSnapshotMissingError();

    return tx.paymentRecord.create({
      data: {
        bookingId: input.bookingId,
        priceSnapshotId: snapshot.id,
        amountUgx: input.amountUgx,
        method: input.method as PaymentMethod,
        reference: input.reference || null,
        receivedAt,
        internalNote: input.internalNote || null,
        status: "PENDING",
        recordedById: admin.id,
      },
      include: { statusHistory: { orderBy: { createdAt: "asc" } } },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function verifyPayment(
  rawInput: unknown,
  client: PrismaClient = prisma
) {
  const admin = await requireAdmin();
  const parsed = verifyPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PaymentServiceValidationError(
      firstIssue(parsed.error, "Confirm that payment evidence was checked.")
    );
  }

  try {
    return await client.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`
        SELECT "id" FROM "PaymentRecord" WHERE "id" = ${parsed.data.paymentId} FOR UPDATE
      `);
      const payment = await tx.paymentRecord.findUnique({
        where: { id: parsed.data.paymentId },
        select: { id: true, status: true },
      });
      if (!payment) throw new PaymentNotFoundError();
      if (payment.status !== "PENDING") throw new PaymentReviewConflictError();

      const updated = await tx.paymentRecord.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: {
          status: "VERIFIED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewReason: "Administrator confirmed payment evidence was checked.",
        },
      });
      if (updated.count !== 1) throw new PaymentReviewConflictError();
      return tx.paymentRecord.findUniqueOrThrow({
        where: { id: payment.id },
        include: { statusHistory: { orderBy: { createdAt: "asc" } } },
      });
    });
  } catch (error) {
    if (pgCode(error) === "P2034") throw new PaymentReviewConflictError();
    throw error;
  }
}

export async function rejectPayment(
  rawInput: unknown,
  client: PrismaClient = prisma
) {
  const admin = await requireAdmin();
  const parsed = rejectPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PaymentServiceValidationError(
      firstIssue(parsed.error, "Enter a reason for rejecting this payment.")
    );
  }

  try {
    return await client.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`
        SELECT "id" FROM "PaymentRecord" WHERE "id" = ${parsed.data.paymentId} FOR UPDATE
      `);
      const payment = await tx.paymentRecord.findUnique({
        where: { id: parsed.data.paymentId },
        select: { id: true, status: true },
      });
      if (!payment) throw new PaymentNotFoundError();
      if (payment.status !== "PENDING") throw new PaymentReviewConflictError();

      const updated = await tx.paymentRecord.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewReason: parsed.data.reason,
        },
      });
      if (updated.count !== 1) throw new PaymentReviewConflictError();
      return tx.paymentRecord.findUniqueOrThrow({
        where: { id: payment.id },
        include: { statusHistory: { orderBy: { createdAt: "asc" } } },
      });
    });
  } catch (error) {
    if (pgCode(error) === "P2034") throw new PaymentReviewConflictError();
    throw error;
  }
}

export type BookingPaymentPosition = {
  bookingId: string;
  bookingStatus: string;
  priceSnapshotId: string;
  currency: "UGX";
  totalUgx: number;
  verifiedUgx: number;
  pendingUgx: number;
  rejectedUgx: number;
  balanceDueUgx: number;
  customerCreditUgx: number;
  settlementStatus: "UNPAID" | "PARTIALLY_PAID" | "FULLY_PAID" | "CREDIT";
  payments: Array<{
    id: string;
    priceSnapshotId: string;
    priceSnapshotVersion: number;
    amountUgx: number;
    method: PaymentMethod;
    reference: string | null;
    receivedAt: Date;
    status: string;
    recordedAt: Date;
    recordedBy: { id: string; name: string };
    reviewedAt: Date | null;
    reviewedBy: { id: string; name: string } | null;
    reviewReason: string | null;
    internalNote: string | null;
  }>;
};

export type AdminPaymentListStatus = "PENDING" | "VERIFIED" | "REJECTED";

export async function listAdminPaymentRecords(
  status?: AdminPaymentListStatus,
  client: PrismaClient = prisma
) {
  await requireAdmin();
  return client.paymentRecord.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true,
      amountUgx: true,
      method: true,
      reference: true,
      receivedAt: true,
      recordedAt: true,
      status: true,
      priceSnapshot: { select: { version: true } },
      booking: {
        select: {
          id: true,
          publicReference: true,
          primaryGuestFirstName: true,
          primaryGuestLastName: true,
        },
      },
    },
  });
}

export async function getBookingPaymentPosition(
  bookingId: string,
  client: PrismaClient = prisma
): Promise<BookingPaymentPosition> {
  await requireAdmin();
  return client.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        status: true,
        priceSnapshots: {
          orderBy: [{ version: "desc" }, { acceptedAt: "desc" }],
          take: 1,
          select: { id: true, currency: true, grandTotalUgx: true },
        },
      },
    });
    if (!booking) throw new PaymentNotFoundError();
    const snapshot = booking.priceSnapshots[0];
    if (!snapshot) throw new PaymentPriceSnapshotMissingError();
    if (snapshot.currency !== "UGX") {
      throw new PaymentServiceValidationError("Only UGX payment snapshots are supported.");
    }

    const payments = await tx.paymentRecord.findMany({
      where: { bookingId: booking.id },
      orderBy: [{ receivedAt: "asc" }, { recordedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        priceSnapshotId: true,
        priceSnapshot: { select: { version: true } },
        amountUgx: true,
        method: true,
        reference: true,
        receivedAt: true,
        status: true,
        recordedAt: true,
        recordedBy: { select: { id: true, name: true } },
        reviewedAt: true,
        reviewedBy: { select: { id: true, name: true } },
        reviewReason: true,
        internalNote: true,
      },
    });
    const sum = (status: "VERIFIED" | "PENDING" | "REJECTED") =>
      payments.reduce((total, payment) =>
        payment.status === status ? total + payment.amountUgx : total, 0);
    const verifiedUgx = sum("VERIFIED");
    const totalUgx = snapshot.grandTotalUgx;
    const settlementStatus = verifiedUgx > totalUgx
      ? "CREDIT"
      : verifiedUgx === totalUgx
        ? "FULLY_PAID"
        : verifiedUgx > 0
          ? "PARTIALLY_PAID"
          : totalUgx === 0
            ? "FULLY_PAID"
            : "UNPAID";

    return {
      bookingId: booking.id,
      bookingStatus: booking.status,
      priceSnapshotId: snapshot.id,
      currency: "UGX",
      totalUgx,
      verifiedUgx,
      pendingUgx: sum("PENDING"),
      rejectedUgx: sum("REJECTED"),
      balanceDueUgx: Math.max(totalUgx - verifiedUgx, 0),
      customerCreditUgx: Math.max(verifiedUgx - totalUgx, 0),
      settlementStatus,
      payments: payments.map(({ priceSnapshot, ...payment }) => ({
        ...payment,
        priceSnapshotVersion: priceSnapshot.version,
      })),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
