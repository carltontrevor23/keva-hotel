import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findUser: vi.fn(),
  deleteSessions: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.findUser },
    session: { deleteMany: mocks.deleteSessions },
  },
}));

import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  getAuthenticatedUser,
  requireAdmin,
  requireAdminOrStaff,
  requireAuthenticatedUser,
  requireStaff,
} from "@/lib/authz";

describe("server-side authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", role: "ADMIN" },
    });
    mocks.findUser.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role: "STAFF",
      isActive: true,
    });
    mocks.deleteSessions.mockResolvedValue({ count: 0 });
  });

  it("requires a valid authenticated session", async () => {
    mocks.getSession.mockResolvedValue(null);

    await expect(requireAuthenticatedUser()).rejects.toBeInstanceOf(
      AuthenticationRequiredError
    );
  });

  it("uses the current database role instead of session-supplied role data", async () => {
    await expect(requireAdmin()).rejects.toBeInstanceOf(
      AuthorizationDeniedError
    );
    await expect(requireStaff()).resolves.toMatchObject({ role: "STAFF" });
  });

  it("allows ADMIN and STAFF through shared staff authorization", async () => {
    mocks.findUser.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role: "ADMIN",
      isActive: true,
    });
    await expect(requireAdmin()).resolves.toMatchObject({ role: "ADMIN" });
    await expect(requireAdminOrStaff()).resolves.toMatchObject({
      role: "ADMIN",
    });
    await expect(requireStaff()).rejects.toBeInstanceOf(
      AuthorizationDeniedError
    );

    mocks.findUser.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role: "STAFF",
      isActive: true,
    });
    await expect(requireAdminOrStaff()).resolves.toMatchObject({
      role: "STAFF",
    });
  });

  it("denies and revokes sessions for an inactive account", async () => {
    mocks.findUser.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role: "ADMIN",
      isActive: false,
    });

    await expect(getAuthenticatedUser()).resolves.toBeNull();
    await expect(requireAdmin()).rejects.toBeInstanceOf(
      AuthenticationRequiredError
    );
    expect(mocks.deleteSessions).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
  });
});
