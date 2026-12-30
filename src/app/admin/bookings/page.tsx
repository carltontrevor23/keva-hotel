import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireAdmin,
} from "@/lib/authz";
import { listAdminBookings } from "@/lib/admin-bookings";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bookings | Keva Hotel Administrator",
  robots: { index: false, follow: false },
};

const statusOptions = [
  ["PENDING_CONFIRMATION", "Pending review"],
  ["CONFIRMED", "Confirmed"],
  ["CHECKED_IN", "Checked in"],
  ["CHECKED_OUT", "Completed"],
  ["CANCELLED", "Cancelled"],
  ["REJECTED", "Rejected"],
  ["NO_SHOW", "No show"],
  ["EXPIRED", "Expired"],
] as const;

function statusLabel(status: string) {
  return statusOptions.find(([value]) => value === status)?.[1] ?? status;
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeZone: "Africa/Kampala",
  }).format(value);
}

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  let admin: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/login");
    if (error instanceof AuthorizationDeniedError) notFound();
    throw error;
  }

  const params = await searchParams;
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const result = await listAdminBookings(prisma, {
    search: params.q,
    status: params.status,
    page: Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1,
  });

  const pageHref = (page: number) => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.status) query.set("status", params.status);
    query.set("page", String(page));
    return `/admin/bookings?${query.toString()}`;
  };

  return (
    <DashboardShell
      role="ADMIN"
      user={{ name: admin.name, email: admin.email }}
      title="Booking requests"
      description="Search, review and manage guest booking requests."
    >
      <form method="get" className="mb-6 grid gap-3 border border-[#E7E1D6] bg-white p-4 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
        <label className="text-sm font-medium">
          Search guest, reference or phone
          <input
            name="q"
            defaultValue={params.q}
            className="mt-2 min-h-11 w-full border border-[#CFC6B7] px-3 font-normal"
            maxLength={120}
          />
        </label>
        <label className="text-sm font-medium">
          Booking status
          <select
            name="status"
            defaultValue={params.status ?? ""}
            className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-white px-3 font-normal"
          >
            <option value="">All statuses</option>
            {statusOptions.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <button className="min-h-11 self-end bg-[#1A1A1A] px-5 text-xs uppercase tracking-[0.14em] text-[#FBF9F4]">
          Search
        </button>
      </form>

      <div className="mb-4 text-sm text-[#5B554B]">
        {result.total} booking request(s)
      </div>

      {result.bookings.length > 0 ? (
        <>
          <p className="mb-2 text-xs text-[#5B554B] lg:hidden">
            Swipe horizontally to view all columns.
          </p>
          <div className="overflow-x-auto border border-[#E7E1D6] bg-white">
          <table className="w-full min-w-[850px] border-collapse text-left text-sm">
            <thead className="bg-[#F2ECE1] text-xs uppercase tracking-[0.1em] text-[#4E4A43]">
              <tr>
                <th className="p-4">Guest / reference</th>
                <th className="p-4">Stay</th>
                <th className="p-4">Requested</th>
                <th className="p-4">Guests</th>
                <th className="p-4">Status</th>
                <th className="p-4"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {result.bookings.map((booking) => (
                <tr key={booking.id} className="border-t border-[#E7E1D6] align-top">
                  <td className="p-4">
                    <p className="font-medium">{booking.primaryGuestFirstName} {booking.primaryGuestLastName}</p>
                    <p className="mt-1 text-xs text-[#5B554B]">{booking.publicReference}</p>
                    <p className="mt-1 text-xs text-[#5B554B]">{booking.primaryGuestPhone}</p>
                  </td>
                  <td className="p-4">
                    <p>{formatDate(booking.checkInDate)} – {formatDate(booking.checkOutDate)}</p>
                    <p className="mt-1 text-xs text-[#5B554B]">Submitted {formatDate(booking.createdAt)}</p>
                  </td>
                  <td className="p-4">{booking.requestedRoomCategory?.name ?? "Category not recorded"}<br />{booking.roomCount} room(s)</td>
                  <td className="p-4">{booking.adultCount} adult(s)<br />{booking.childCount} child(ren)</td>
                  <td className="p-4">{statusLabel(booking.status)}</td>
                  <td className="p-4">
                    <Link
                      href={`/admin/bookings/${booking.id}`}
                      className="text-xs font-medium uppercase tracking-[0.12em] text-[#6E572E] underline underline-offset-4"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      ) : (
        <div className="border border-[#E7E1D6] bg-white p-8 text-sm text-[#5B554B]">
          No booking requests match these filters.
        </div>
      )}

      {result.pageCount > 1 && (
        <nav aria-label="Booking list pages" className="mt-5 flex items-center justify-between text-sm">
          {result.page > 1 ? (
            <Link href={pageHref(result.page - 1)} className="underline underline-offset-4">Previous</Link>
          ) : <span />}
          <span>Page {result.page} of {result.pageCount}</span>
          {result.page < result.pageCount ? (
            <Link href={pageHref(result.page + 1)} className="underline underline-offset-4">Next</Link>
          ) : <span />}
        </nav>
      )}
    </DashboardShell>
  );
}
