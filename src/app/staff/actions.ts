"use server";

import { redirect } from "next/navigation";
import { requireAdminOrStaff } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import {
  addStaffOperationalNote,
  checkInStaffBooking,
  checkOutStaffBooking,
  StaffOperationsValidationError,
} from "@/lib/staff-operations";

function value(formData: FormData, key: string) {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

function back(path: string, message?: string): never {
  const url = new URL(path, "https://keva-hotel.local");
  if (message) url.searchParams.set("message", message);
  redirect(`${url.pathname}${url.search}`);
}

function safeError(error: unknown, fallback: string) {
  return error instanceof StaffOperationsValidationError ? error.message : fallback;
}

export async function checkInAction(formData: FormData) {
  const bookingId = value(formData, "bookingId");
  const path = `/staff/bookings/${encodeURIComponent(bookingId)}`;
  try {
    const user = await requireAdminOrStaff();
    await checkInStaffBooking(prisma, user.id, bookingId);
  } catch (error) {
    back(path, safeError(error, "Check-in could not be recorded."));
  }
  back(path, "Guest checked in.");
}

export async function checkOutAction(formData: FormData) {
  const bookingId = value(formData, "bookingId");
  const path = `/staff/bookings/${encodeURIComponent(bookingId)}`;
  try {
    const user = await requireAdminOrStaff();
    await checkOutStaffBooking(prisma, user.id, bookingId);
  } catch (error) {
    back(path, safeError(error, "Check-out could not be recorded."));
  }
  back(path, "Guest checked out and room inventory released.");
}

export async function addOperationalNoteAction(formData: FormData) {
  const bookingId = value(formData, "bookingId");
  const path = `/staff/bookings/${encodeURIComponent(bookingId)}`;
  try {
    const user = await requireAdminOrStaff();
    await addStaffOperationalNote(prisma, user.id, {
      bookingId,
      note: value(formData, "note"),
    });
  } catch (error) {
    back(path, safeError(error, "Note could not be saved."));
  }
  back(path, "Operational note added.");
}
