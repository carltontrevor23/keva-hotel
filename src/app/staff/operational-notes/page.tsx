import StaffQueuePage from "@/app/staff/queue-page";

export const metadata = { title: "Operational notes | Keva Hotel", robots: { index: false, follow: false } };

export default function OperationalNotesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return <StaffQueuePage title="Operational Notes" description="Find bookings with recorded front desk notes. Notes can be added from each booking detail." view="notes" searchParams={searchParams} searchPath="/staff/operational-notes" hideContact />;
}
