import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AdminBookingDecisionPanel from "@/components/dashboard/AdminBookingDecisionPanel";
import AdminBookingPayments from "@/components/dashboard/AdminBookingPayments";
import DashboardShell from "@/components/dashboard/DashboardShell";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireAdmin,
} from "@/lib/authz";
import {
  getAdminBookingDetails,
  getAvailableAdminRoomCount,
} from "@/lib/admin-bookings";
import { prisma } from "@/lib/prisma";
import { getBookingPaymentPosition, PaymentPriceSnapshotMissingError } from "@/lib/payments";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Booking details | Keva Hotel Administrator",
  robots: { index: false, follow: false },
};

const ugx = new Intl.NumberFormat("en-UG", {
  style: "currency",
  currency: "UGX",
  maximumFractionDigits: 0,
});

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeZone: "Africa/Kampala",
  }).format(value);
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Kampala",
  }).format(value);
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING_CONFIRMATION: "Pending review",
    CONFIRMED: "Confirmed",
    CHECKED_IN: "Checked in",
    CHECKED_OUT: "Completed",
    CANCELLED: "Cancelled",
    REJECTED: "Rejected",
    NO_SHOW: "No show",
    EXPIRED: "Expired",
  };
  return labels[status] ?? status;
}

export default async function AdminBookingDetailsPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  let admin: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/login");
    if (error instanceof AuthorizationDeniedError) notFound();
    throw error;
  }

  const { bookingId } = await params;
  const booking = await getAdminBookingDetails(bookingId, prisma);
  if (!booking) notFound();
  let paymentPosition: Awaited<ReturnType<typeof getBookingPaymentPosition>> | null = null;
  let missingPaymentSnapshot = false;
  try {
    paymentPosition = await getBookingPaymentPosition(booking.id, prisma);
  } catch (error) {
    if (error instanceof PaymentPriceSnapshotMissingError) missingPaymentSnapshot = true;
    else throw error;
  }
  const availableRoomCount =
    booking.status === "PENDING_CONFIRMATION"
      ? await getAvailableAdminRoomCount(booking.id, prisma)
      : 0;
  const nights = Math.round(
    (booking.checkOutDate.getTime() - booking.checkInDate.getTime()) /
      (24 * 60 * 60 * 1000)
  );
  const latestSnapshot = booking.priceSnapshots[0];
  const existingNightlyRatesUgx =
    latestSnapshot?.adminRoomPriceLines.map((line) => line.nightlyRateUgx) ?? [];

  return (
    <DashboardShell
      role="ADMIN"
      user={{ name: admin.name, email: admin.email }}
      title="Booking details"
      description={booking.publicReference}
    >
      <p className="mb-6">
        <Link href="/admin/bookings" className="text-xs uppercase tracking-[0.14em] text-[#6E572E] underline underline-offset-4">
          Back to booking requests
        </Link>
      </p>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
        <div className="space-y-6">
          <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#6E572E]">{booking.publicReference}</p>
                <h2 className="mt-2 text-3xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
                  {booking.primaryGuestFirstName} {booking.primaryGuestLastName}
                </h2>
              </div>
              <span className="border border-[#E7E1D6] px-3 py-2 text-xs uppercase tracking-[0.12em]">
                {statusLabel(booking.status)}
              </span>
            </div>
            <div className="mt-6 grid gap-5 border-t border-[#E7E1D6] pt-6 sm:grid-cols-2">
              <div>
                <h3 className="text-xs uppercase tracking-[0.12em] text-[#5B554B]">Guest contact</h3>
                <p className="mt-2 text-sm">{booking.primaryGuestEmail}</p>
                <p className="mt-1 text-sm">{booking.primaryGuestPhone}</p>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-[0.12em] text-[#5B554B]">Request submitted</h3>
                <p className="mt-2 text-sm">{formatDateTime(booking.createdAt)}</p>
                <p className="mt-1 text-xs text-[#5B554B]">Source: {booking.source.toLowerCase()}</p>
              </div>
            </div>
          </section>

          <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
            <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
              Requested stay
            </h2>
            <dl className="mt-5 grid gap-x-5 gap-y-5 sm:grid-cols-2">
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Category</dt><dd className="mt-1 text-sm">{booking.requestedRoomCategory?.name ?? "Not recorded"}</dd></div>
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Rooms requested</dt><dd className="mt-1 text-sm">{booking.roomCount}</dd></div>
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Check-in</dt><dd className="mt-1 text-sm">{formatDate(booking.checkInDate)}</dd></div>
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Check-out</dt><dd className="mt-1 text-sm">{formatDate(booking.checkOutDate)}</dd></div>
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Adults</dt><dd className="mt-1 text-sm">{booking.adultCount}</dd></div>
              <div><dt className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Children</dt><dd className="mt-1 text-sm">{booking.childCount}</dd></div>
            </dl>
            {booking.specialRequests && (
              <div className="mt-5 border-t border-[#E7E1D6] pt-5">
                <h3 className="text-xs uppercase tracking-[0.1em] text-[#5B554B]">Guest request notes</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{booking.specialRequests}</p>
              </div>
            )}
          </section>

          <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
            <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
              Booking history
            </h2>
            {booking.statusHistory.length > 0 ? (
              <ol className="mt-5 space-y-4">
                {booking.statusHistory.map((entry, index) => (
                  <li key={`${entry.toStatus}-${entry.createdAt.toISOString()}-${index}`} className="border-l-2 border-[#A8884F] pl-4">
                    <p className="text-sm font-medium">
                      {entry.fromStatus ? `${statusLabel(entry.fromStatus)} → ` : ""}{statusLabel(entry.toStatus)}
                    </p>
                    <p className="mt-1 text-xs text-[#5B554B]">
                      {formatDateTime(entry.createdAt)} · {entry.actor?.name ?? "Guest / system"}
                    </p>
                    {entry.reason && <p className="mt-2 text-sm leading-relaxed">{entry.reason}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-[#5B554B]">No status history is recorded.</p>
            )}
          </section>

          {booking.allocations.length > 0 && (
            <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
              <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
                Active physical allocations
              </h2>
              <ul className="mt-4 space-y-2 text-sm">
                {booking.allocations.map((allocation) => (
                  <li key={allocation.id}>Room {allocation.room.code}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
            <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
              Accepted prices
            </h2>
            {booking.priceSnapshots.length > 0 ? (
              <div className="mt-5 space-y-5">
                {booking.priceSnapshots.map((snapshot) => (
                  <article key={snapshot.id} className="border-t border-[#E7E1D6] pt-4">
                    <div className="flex justify-between gap-3 text-sm">
                      <h3 className="font-medium">Version {snapshot.version}</h3>
                      <span>{formatDateTime(snapshot.acceptedAt)}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#5B554B]">Agreed by {snapshot.createdBy?.name ?? "Administrator"}</p>
                    <ul className="mt-4 space-y-2 text-sm">
                      {snapshot.adminRoomPriceLines.map((line) => (
                        <li key={line.requestSequence} className="flex justify-between gap-3">
                          <span>Requested room {line.requestSequence}: {ugx.format(line.nightlyRateUgx)} × {line.numberOfNights} nights</span>
                          <span className="whitespace-nowrap">{ugx.format(line.lineTotalUgx)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 border-t border-[#E7E1D6] pt-3 text-sm">
                      <p className="flex justify-between"><span>Room subtotal</span><span>{ugx.format(snapshot.roomSubtotalUgx)}</span></p>
                      <p className="mt-1 flex justify-between font-semibold"><span>Total</span><span>{ugx.format(snapshot.grandTotalUgx)}</span></p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-[#5B554B]">No agreed price has been recorded.</p>
            )}
          </section>

          <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
            <AdminBookingDecisionPanel
              bookingId={booking.id}
              status={booking.status}
              categoryName={booking.requestedRoomCategory?.name ?? "Room"}
              roomCount={booking.roomCount}
              numberOfNights={latestSnapshot?.numberOfNights ?? nights}
              minimumNightlyRateUgx={booking.requestedRoomCategory?.displayRateMinUgx ?? null}
              maximumNightlyRateUgx={booking.requestedRoomCategory?.displayRateMaxUgx ?? null}
              existingNightlyRatesUgx={existingNightlyRatesUgx}
              availableRoomCount={availableRoomCount}
            />
          </section>
        </aside>
      </div>
      <div className="mt-6">
        <AdminBookingPayments
          bookingId={booking.id}
          bookingStatus={booking.status}
          position={paymentPosition}
          missingSnapshot={missingPaymentSnapshot}
        />
      </div>
    </DashboardShell>
  );
}
