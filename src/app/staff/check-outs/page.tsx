import StaffQueuePage from "@/app/staff/queue-page";

export const metadata = { title: "Check-outs | Keva Hotel", robots: { index: false, follow: false } };

export default function CheckOutsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return <StaffQueuePage title="Check-outs" description="Guests currently checked in. Open a booking to record departure and release its room nights." view="check-outs" searchParams={searchParams} searchPath="/staff/check-outs" />;
}
