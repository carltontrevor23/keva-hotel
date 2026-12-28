"use server";

import {
  BookingValidationError,
  createPublicBookingRequest,
} from "@/lib/booking";
import { prisma } from "@/lib/prisma";

export type BookRequestState = {
  status: "idle" | "error" | "submitted";
  message?: string;
  publicReference?: string;
  duplicate?: boolean;
};

export const initialBookRequestState: BookRequestState = { status: "idle" };

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function integerField(formData: FormData, name: string) {
  const value = field(formData, name);
  return value === "" ? Number.NaN : Number(value);
}

export async function submitGuestBookingRequest(
  _previousState: BookRequestState,
  formData: FormData
): Promise<BookRequestState> {
  if (field(formData, "companyWebsite")) {
    return {
      status: "error",
      message: "We could not accept this request. Please reload and try again.",
    };
  }

  try {
    const result = await createPublicBookingRequest(prisma, {
      submissionToken: field(formData, "submissionToken"),
      checkInDate: field(formData, "checkInDate"),
      checkOutDate: field(formData, "checkOutDate"),
      categorySlug: field(formData, "categorySlug") as "standard" | "deluxe",
      roomCount: integerField(formData, "roomCount"),
      adultCount: integerField(formData, "adultCount"),
      childCount: integerField(formData, "childCount"),
      primaryGuestFirstName: field(formData, "primaryGuestFirstName"),
      primaryGuestLastName: field(formData, "primaryGuestLastName"),
      primaryGuestEmail: field(formData, "primaryGuestEmail"),
      primaryGuestPhone: field(formData, "primaryGuestPhone"),
    });

    return {
      status: "submitted",
      publicReference: result.publicReference,
      duplicate: result.duplicate,
    };
  } catch (error) {
    if (error instanceof BookingValidationError) {
      return { status: "error", message: error.message };
    }
    return {
      status: "error",
      message: "We could not submit your request right now. Please try again.",
    };
  }
}
