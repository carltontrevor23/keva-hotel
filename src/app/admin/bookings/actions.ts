"use server";

import { revalidatePath } from "next/cache";
import {
  confirmAdminBookingWithAvailableInventory,
  rejectAdminBookingRequest,
  saveAdminAgreedBookingPrice,
} from "@/lib/admin-bookings";
import {
  BookingValidationError,
  RoomAllocationUnavailableError,
} from "@/lib/booking";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export type AdminBookingActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  totalUgx?: number;
  version?: number;
};

export const initialAdminBookingActionState: AdminBookingActionState = {
  status: "idle",
};

function formString(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function failedAction(error: unknown): AdminBookingActionState {
  if (
    error instanceof BookingValidationError ||
    error instanceof RoomAllocationUnavailableError
  ) {
    return { status: "error", message: error.message };
  }
  return {
    status: "error",
    message: "The booking could not be updated. Reload the page and try again.",
  };
}

export async function saveAgreedPriceAction(
  _previousState: AdminBookingActionState,
  formData: FormData
): Promise<AdminBookingActionState> {
  try {
    const admin = await requireAdmin();
    const bookingId = formString(formData, "bookingId");
    const nightlyRatesUgx = formData.getAll("nightlyRateUgx").map((value) =>
      typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN
    );
    const snapshot = await saveAdminAgreedBookingPrice(prisma, admin.id, {
      bookingId,
      nightlyRatesUgx,
    });
    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${bookingId}`);
    return {
      status: "success",
      message: `Price version ${snapshot.version} saved and accepted.`,
      totalUgx: snapshot.grandTotalUgx,
      version: snapshot.version,
    };
  } catch (error) {
    return failedAction(error);
  }
}

export async function rejectBookingAction(
  _previousState: AdminBookingActionState,
  formData: FormData
): Promise<AdminBookingActionState> {
  try {
    const admin = await requireAdmin();
    const bookingId = formString(formData, "bookingId");
    await rejectAdminBookingRequest(prisma, admin.id, {
      bookingId,
      reason: formString(formData, "reason"),
    });
    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${bookingId}`);
    return { status: "success", message: "Booking request rejected." };
  } catch (error) {
    return failedAction(error);
  }
}

export async function confirmBookingAction(
  _previousState: AdminBookingActionState,
  formData: FormData
): Promise<AdminBookingActionState> {
  try {
    const admin = await requireAdmin();
    const bookingId = formString(formData, "bookingId");
    const booking = await confirmAdminBookingWithAvailableInventory(
      prisma,
      admin.id,
      bookingId
    );
    revalidatePath("/admin/bookings");
    revalidatePath(`/admin/bookings/${bookingId}`);
    return { status: "success", message: `Booking ${booking.status.toLowerCase()}.` };
  } catch (error) {
    return failedAction(error);
  }
}
