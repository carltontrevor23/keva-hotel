import Link from "next/link";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { prisma } from "@/lib/prisma";
import { listStaffBookings } from "@/lib/staff-operations";
import { requireStaffWorkspaceUser } from "@/app/staff/staff-page";

export const metadata = {
  title: "Staff portal | Keva Hotel",
  robots: { index: false, follow: false },
};

export default async function StaffPage() {
  const user = await requireStaffWorkspaceUser();
  const [arrivals, currentStays, departures, recent] = await Promise.all([
    listStaffBookings(prisma, user.id, { view: "arrivals" }),
    listStaffBookings(prisma, user.id, { view: "current" }),
    listStaffBookings(prisma, user.id, { view: "departures" }),
    listStaffBookings(prisma, user.id, { view: "all" }),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const arrivalsToday = arrivals.filter(
    (booking) => booking.checkInDate.toISOString().slice(0, 10) === today
  ).length;
  const departuresToday = departures.filter(
    (booking) => booking.checkOutDate.toISOString().slice(0, 10) === today
  ).length;

  return (
    <DashboardShell
      role={user.role}
      user={{ name: user.name, email: user.email }}
      title="Overview"
      description="Your workspace for guest service and daily hotel operations."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Today's arrivals", arrivalsToday, "Confirmed check-ins due today"],
          ["Current stays", currentStays.length, "Guests checked in"],
          ["Today's departures", departuresToday, "Guests due to check out today"],
          ["Upcoming arrivals", arrivals.length, "Confirmed future arrivals"],
        ].map(([label, count, helper]) => (
          <article key={String(label)} className="min-w-0 border border-[#E7E1D6] bg-white/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5B554B]">{label}</p>
            <p className="mt-5 text-3xl leading-none text-[#1A1A1A]">{count}</p>
            <p className="mt-3 text-xs leading-5 text-[#4E4A43]">{helper}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
        <section className="border border-[#E7E1D6] bg-white/70">
          <div className="flex min-h-16 items-center justify-between border-b border-[#E7E1D6] px-5">
            <h2 className="text-xl">Current operational bookings</h2>
            <Link href="/staff/bookings" className="text-sm text-[#4D3D20] underline underline-offset-2">All bookings</Link>
          </div>
          <div className="p-4">
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5B554B]">No confirmed or current bookings to show.</p>
            ) : (
              <ul className="divide-y divide-[#E7E1D6]">
                {recent.slice(0, 5).map((booking) => (
                  <li key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <span><strong>{booking.primaryGuestFirstName} {booking.primaryGuestLastName}</strong><span className="ml-2 text-[#5B554B]">{booking.publicReference}</span></span>
                    <Link href={`/staff/bookings/${encodeURIComponent(booking.id)}`} className="text-[#4D3D20] underline underline-offset-2">Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="border border-[#E7E1D6] bg-white/70">
          <div className="border-b border-[#E7E1D6] px-5 py-5"><h2 className="text-xl">Quick access</h2></div>
          <div className="grid gap-2 p-4">
            {[
              ["Bookings", "/staff/bookings"],
              ["Check-ins", "/staff/check-ins"],
              ["Check-outs", "/staff/check-outs"],
              ["Guest Information", "/staff/guest-information"],
              ["Operational Notes", "/staff/operational-notes"],
            ].map(([label, href]) => (
              <Link key={href} href={href} className="flex min-h-11 items-center justify-between gap-3 border border-[#E7E1D6] px-3 text-sm hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">
                <span>{label}</span><span aria-hidden="true" className="text-[#6E572E]">→</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
