import StaffQueuePage from "@/app/staff/queue-page";

export const metadata = { title: "Staff bookings | Keva Hotel", robots: { index: false, follow: false } };

export default async function StaffBookingsPage({ searchParams }: { searchParams: Promise<{ q?: string; view?: string }> }) {
  const params = await searchParams;
  const view = params.view === "arrivals" || params.view === "current" || params.view === "departures" ? params.view : "all";
  return <StaffQueuePage title="Bookings" description="Confirmed stays and the guest information needed for front desk operations." view={view} searchParams={searchParams} searchPath="/staff/bookings" />;
}
