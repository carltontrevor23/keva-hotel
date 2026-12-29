"use server";

import { revalidatePath } from "next/cache";
import { AuthenticationRequiredError, AuthorizationDeniedError, requireAdmin } from "@/lib/authz";
import {
  PaymentNotFoundError,
  PaymentPriceSnapshotMissingError,
  PaymentReviewConflictError,
  PaymentServiceValidationError,
  recordPayment,
  rejectPayment,
  verifyPayment,
} from "@/lib/payments";

export type PaymentActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export const initialPaymentActionState: PaymentActionState = { status: "idle" };

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function actionError(error: unknown): PaymentActionState {
  if (error instanceof AuthenticationRequiredError) {
    return { status: "error", message: "Sign in with an administrator account to manage payments." };
  }
  if (error instanceof AuthorizationDeniedError) {
    return { status: "error", message: "Only administrators can manage payments." };
  }
  if (
    error instanceof PaymentServiceValidationError ||
    error instanceof PaymentNotFoundError ||
    error instanceof PaymentPriceSnapshotMissingError ||
    error instanceof PaymentReviewConflictError
  ) {
    return { status: "error", message: error.message };
  }
  return { status: "error", message: "The payment could not be updated. Reload the page and try again." };
}

export async function recordPaymentAction(
  _previousState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  try {
    await requireAdmin();
    const bookingId = field(formData, "bookingId");
    await recordPayment({
      bookingId,
      amountUgx: Number(field(formData, "amountUgx")),
      method: field(formData, "method"),
      reference: field(formData, "reference"),
      receivedAt: field(formData, "receivedAt"),
      internalNote: field(formData, "internalNote"),
    });
    revalidatePath("/admin/payments");
    revalidatePath(`/admin/bookings/${bookingId}`);
    return { status: "success", message: "Payment recorded and awaiting verification." };
  } catch (error) {
    return actionError(error);
  }
}

export async function verifyPaymentAction(
  _previousState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  try {
    await requireAdmin();
    const paymentId = field(formData, "paymentId");
    await verifyPayment({ paymentId, evidenceChecked: field(formData, "evidenceChecked") === "true" });
    revalidatePath("/admin/payments");
    const bookingId = field(formData, "bookingId");
    if (bookingId) revalidatePath(`/admin/bookings/${bookingId}`);
    return { status: "success", message: "Payment verified." };
  } catch (error) {
    return actionError(error);
  }
}

export async function rejectPaymentAction(
  _previousState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  try {
    await requireAdmin();
    const paymentId = field(formData, "paymentId");
    await rejectPayment({ paymentId, reason: field(formData, "reason") });
    revalidatePath("/admin/payments");
    const bookingId = field(formData, "bookingId");
    if (bookingId) revalidatePath(`/admin/bookings/${bookingId}`);
    return { status: "success", message: "Payment rejected and retained in history." };
  } catch (error) {
    return actionError(error);
  }
}
