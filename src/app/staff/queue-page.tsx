import Link from "next/link";
import DashboardShell from "@/components/dashboard/DashboardShell";
import StaffBookingList from "@/components/dashboard/StaffBookingList";
import { prisma } from "@/lib/prisma";
import { listStaffBookings, type StaffBookingView } from "@/lib/staff-operations";
import { requireStaffWorkspaceUser } from "@/app/staff/staff-page";

const views: Array<{ view: StaffBookingView; label: string; href: string }> = [
  { view: "all", label: "All bookings", href: "/staff/bookings" },
  { view: "arrivals", label: "Upcoming arrivals", href: "/staff/bookings?view=arrivals" },
  { view: "current", label: "Current stays", href: "/staff/bookings?view=current" },
  { view: "departures", label: "Upcoming departures", href: "/staff/bookings?view=departures" },
];

export default async function StaffQueuePage({
  title,
  description,
  view,
  searchParams,
  searchPath,
  hideContact = false,
}: {
  title: string;
  description: string;
  view: StaffBookingView;
  searchParams?: Promise<{ q?: string }>;
  searchPath: string;
  hideContact?: boolean;
}) {
  const user = await requireStaffWorkspaceUser();
  const params = (await searchParams) ?? {};
  const search = params.q?.trim() ?? "";
  const bookings = await listStaffBookings(prisma, user.id, { view, search });
  return (
    <DashboardShell
      role={user.role}
      user={{ name: user.name, email: user.email }}
      title={title}
      description={description}
    >
      {searchPath === "/staff/bookings" && (
        <nav aria-label="Booking date queues" className="mb-5 flex flex-wrap gap-2">
          {views.map((item) => (
            <Link key={item.label} href={item.href} className="inline-flex min-h-10 items-center border border-[#D6CDBD] bg-white/70 px-3 text-sm hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">
              {item.label}
            </Link>
          ))}
        </nav>
      )}
      <form method="get" action={searchPath} className="mb-5 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="staff-booking-search">Search guest name, reference or phone</label>
        <input id="staff-booking-search" name="q" defaultValue={search} placeholder="Guest name, booking reference or phone" className="min-h-11 min-w-0 flex-1 border border-[#D6CDBD] bg-white px-3 text-sm outline-none focus:border-[#6E572E] focus:ring-2 focus:ring-[#6E572E]/20" />
        <button className="min-h-11 bg-[#1A1A1A] px-5 text-sm font-medium text-[#FBF9F4] hover:bg-[#34312C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">Search</button>
      </form>
      <StaffBookingList bookings={bookings} showContact={!hideContact} />
    </DashboardShell>
  );
}
