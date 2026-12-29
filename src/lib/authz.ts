import "server-only";

import { headers } from "next/headers";
import type { UserRole } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication is required.");
    this.name = "AuthenticationRequiredError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor() {
    super("The authenticated user does not have the required role.");
    this.name = "AuthorizationDeniedError";
  }
}

export async function getAuthenticatedUser() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!user?.isActive) {
    await prisma.session.deleteMany({ where: { userId: session.user.id } });
    return null;
  }

  return user;
}

export async function requireAuthenticatedUser() {
  const user = await getAuthenticatedUser();

  if (!user) {
    throw new AuthenticationRequiredError();
  }

  return user;
}

async function requireRole(...roles: UserRole[]) {
  const user = await requireAuthenticatedUser();

  if (!roles.includes(user.role)) {
    throw new AuthorizationDeniedError();
  }

  return user;
}

export function requireAdmin() {
  return requireRole("ADMIN");
}

export function requireStaff() {
  return requireRole("STAFF");
}

export function requireAdminOrStaff() {
  return requireRole("ADMIN", "STAFF");
}
