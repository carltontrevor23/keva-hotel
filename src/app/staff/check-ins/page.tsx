import StaffQueuePage from "@/app/staff/queue-page";

export const metadata = { title: "Check-ins | Keva Hotel", robots: { index: false, follow: false } };

export default function CheckInsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return <StaffQueuePage title="Check-ins" description="Confirmed guests whose booked stay includes today and can be checked in." view="check-ins" searchParams={searchParams} searchPath="/staff/check-ins" />;
}
