import { notFound, redirect } from "next/navigation";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireAdminOrStaff,
} from "@/lib/authz";

export async function requireStaffWorkspaceUser() {
  try {
    return await requireAdminOrStaff();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/login");
    if (error instanceof AuthorizationDeniedError) notFound();
    throw error;
  }
}
