import { notFound, redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import {
  EmptyState,
  MetricCard,
  OverviewSection,
  StatusPlaceholder,
} from "@/components/dashboard/DashboardOverview";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireAdmin,
} from "@/lib/authz";

export const metadata = {
  title: "Administrator dashboard | Keva Hotel",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  let user: Awaited<ReturnType<typeof requireAdmin>>;

  try {
    user = await requireAdmin();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) {
      redirect("/login");
    }
    if (error instanceof AuthorizationDeniedError) {
      notFound();
    }
    throw error;
  }

  return (
    <DashboardShell
      role="ADMIN"
      user={{ name: user.name, email: user.email }}
      title="Overview"
      description="Hotel-wide operating summary and recent booking activity."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total bookings" helper="All booking records" />
        <MetricCard label="Today's arrivals" helper="Scheduled for today" />
        <MetricCard label="Today's departures" helper="Scheduled for today" />
        <MetricCard label="Occupancy rate" helper="Current room occupancy" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]">
        <OverviewSection title="Revenue overview">
          <div className="flex min-h-72 items-center justify-center px-5 py-8">
            <div className="w-full max-w-lg text-center">
              <div
                aria-hidden="true"
                className="h-36 border-b border-l border-dashed border-[#D6CDBD] bg-[linear-gradient(to_right,transparent_calc(100%-1px),#E7E1D6_calc(100%-1px))] bg-[length:25%_100%]"
              />
              <p className="mt-5 text-sm font-medium text-[#1A1A1A]">
                Revenue data unavailable
              </p>
              <p className="mt-2 text-xs leading-5 text-[#4E4A43]">
                The revenue chart will appear after financial records are
                available.
              </p>
            </div>
          </div>
        </OverviewSection>

        <OverviewSection title="Booking status">
          <div className="px-5 py-4">
            <StatusPlaceholder label="Confirmed" />
            <StatusPlaceholder label="Checked in" />
            <StatusPlaceholder label="Checked out" />
            <StatusPlaceholder label="Pending" />
            <StatusPlaceholder label="Cancelled" />
          </div>
        </OverviewSection>
      </div>

      <div className="mt-6">
        <OverviewSection
          title="Recent bookings"
          action={
            <span className="text-xs uppercase tracking-[0.12em] text-[#5B554B]">
              Awaiting data
            </span>
          }
        >
          <EmptyState
            title="No recent bookings"
            description="Recent booking activity will appear here once booking records are available."
          />
        </OverviewSection>
      </div>
    </DashboardShell>
  );
}
