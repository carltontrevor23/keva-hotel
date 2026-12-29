import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  recordPayment: vi.fn(),
  verifyPayment: vi.fn(),
  rejectPayment: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/authz", () => ({
  requireAdmin: mocks.requireAdmin,
  AuthenticationRequiredError: class AuthenticationRequiredError extends Error {},
  AuthorizationDeniedError: class AuthorizationDeniedError extends Error {},
}));
vi.mock("@/lib/payments", () => ({
  recordPayment: mocks.recordPayment,
  verifyPayment: mocks.verifyPayment,
  rejectPayment: mocks.rejectPayment,
  PaymentNotFoundError: class PaymentNotFoundError extends Error {},
  PaymentPriceSnapshotMissingError: class PaymentPriceSnapshotMissingError extends Error {},
  PaymentReviewConflictError: class PaymentReviewConflictError extends Error {},
  PaymentServiceValidationError: class PaymentServiceValidationError extends Error {},
}));

import { recordPaymentAction, rejectPaymentAction, verifyPaymentAction } from "@/app/admin/payments/actions";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("admin payment server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: "admin-1" });
    mocks.recordPayment.mockResolvedValue({ id: "payment-1" });
    mocks.verifyPayment.mockResolvedValue({ id: "payment-1" });
    mocks.rejectPayment.mockResolvedValue({ id: "payment-1" });
  });

  it("records form values through the payment service and revalidates the booking", async () => {
    const result = await recordPaymentAction({ status: "idle" }, form({
      bookingId: "booking-1",
      amountUgx: "125000",
      method: "MOBILE_MONEY",
      reference: "MM-ACT-1",
      receivedAt: "2027-04-10",
      internalNote: "",
    }));
    expect(result.status).toBe("success");
    expect(mocks.recordPayment).toHaveBeenCalledWith({
      bookingId: "booking-1",
      amountUgx: 125_000,
      method: "MOBILE_MONEY",
      reference: "MM-ACT-1",
      receivedAt: "2027-04-10",
      internalNote: "",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/payments");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/bookings/booking-1");
  });

  it("requires administrator authentication for record, verify and reject actions", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("denied"));
    const data = form({ bookingId: "booking-1", paymentId: "payment-1" });
    expect((await recordPaymentAction({ status: "idle" }, data)).status).toBe("error");
    expect((await verifyPaymentAction({ status: "idle" }, data)).status).toBe("error");
    expect((await rejectPaymentAction({ status: "idle" }, data)).status).toBe("error");
    expect(mocks.recordPayment).not.toHaveBeenCalled();
    expect(mocks.verifyPayment).not.toHaveBeenCalled();
    expect(mocks.rejectPayment).not.toHaveBeenCalled();
  });

  it("passes explicit evidence confirmation and required rejection reason to services", async () => {
    const verified = await verifyPaymentAction({ status: "idle" }, form({ paymentId: "payment-1", bookingId: "booking-1", evidenceChecked: "true" }));
    const rejected = await rejectPaymentAction({ status: "idle" }, form({ paymentId: "payment-2", bookingId: "booking-1", reason: "Evidence does not match." }));
    expect(verified.status).toBe("success");
    expect(rejected.status).toBe("success");
    expect(mocks.verifyPayment).toHaveBeenCalledWith({ paymentId: "payment-1", evidenceChecked: true });
    expect(mocks.rejectPayment).toHaveBeenCalledWith({ paymentId: "payment-2", reason: "Evidence does not match." });
  });
});
