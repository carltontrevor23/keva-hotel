import { notFound, redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import {
  EmptyState,
  MetricCard,
  OverviewSection,
} from "@/components/dashboard/DashboardOverview";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireStaff,
} from "@/lib/authz";

export const metadata = {
  title: "Staff portal | Keva Hotel",
  robots: { index: false, follow: false },
};

export default async function StaffPage() {
  let user: Awaited<ReturnType<typeof requireStaff>>;

  try {
    user = await requireStaff();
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
      role="STAFF"
      user={{ name: user.name, email: user.email }}
      title="Overview"
      description="Your workspace for guest service and daily hotel operations."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label="Today's arrivals"
          helper="Expected arrivals"
        />
        <MetricCard
          label="Today's departures"
          helper="Expected departures"
        />
        <MetricCard
          label="Checked in"
          helper="Guests currently on property"
        />
        <MetricCard
          label="Pending check-ins"
          helper="Awaiting arrival"
        />
        <MetricCard
          label="Pending check-outs"
          helper="Awaiting departure"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
        <OverviewSection
          title="Recent operational activity"
          action={
            <span className="text-xs uppercase tracking-[0.12em] text-[#5B554B]">
              Awaiting data
            </span>
          }
        >
          <EmptyState
            title="No operational activity"
            description="Check-in, check-out and guest note activity will appear here once operational records are available."
          />
        </OverviewSection>

        <OverviewSection title="Quick access">
          <div className="grid gap-2 p-4">
            {[
              "View bookings",
              "Process check-in",
              "Process check-out",
              "Find guest",
              "Add operational note",
            ].map((label) => (
              <div
                key={label}
                title={`${label} is coming in a future phase`}
                className="flex min-h-11 items-center justify-between gap-3 border border-[#E7E1D6] px-3 text-sm text-[#4E4A43]"
              >
                <span>{label}</span>
                <span
                  aria-hidden="true"
                  className="text-[#6E572E]"
                >
                  —
                </span>
              </div>
            ))}
          </div>
        </OverviewSection>
      </div>
    </DashboardShell>
  );
}
