import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  listAdminPaymentRecords: vi.fn(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock("@/lib/authz", () => ({
  requireAdmin: mocks.requireAdmin,
  AuthenticationRequiredError: class AuthenticationRequiredError extends Error {},
  AuthorizationDeniedError: class AuthorizationDeniedError extends Error {},
}));
vi.mock("@/lib/payments", () => ({ listAdminPaymentRecords: mocks.listAdminPaymentRecords }));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect.mockImplementation(() => { throw new Error("redirected"); }),
  notFound: mocks.notFound.mockImplementation(() => { throw new Error("not found"); }),
}));
vi.mock("@/components/dashboard/DashboardShell", () => ({ default: () => null }));

import AdminPaymentsPage from "@/app/admin/payments/page";
import { AuthenticationRequiredError, AuthorizationDeniedError } from "@/lib/authz";

describe("admin payments page authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listAdminPaymentRecords.mockResolvedValue([]);
  });

  it("allows ADMIN access and applies the requested status filter", async () => {
    mocks.requireAdmin.mockResolvedValue({ id: "admin-1", name: "Admin", email: "admin@example.invalid" });
    await AdminPaymentsPage({ searchParams: Promise.resolve({ status: "PENDING" }) });
    expect(mocks.listAdminPaymentRecords).toHaveBeenCalledWith("PENDING");
  });

  it("redirects anonymous users and hides the page from STAFF without reading payments", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new AuthenticationRequiredError());
    await expect(AdminPaymentsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirected");
    mocks.requireAdmin.mockRejectedValueOnce(new AuthorizationDeniedError());
    await expect(AdminPaymentsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("not found");
    expect(mocks.listAdminPaymentRecords).not.toHaveBeenCalled();
  });
});
