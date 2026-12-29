import StaffQueuePage from "@/app/staff/queue-page";

export const metadata = { title: "Guest information | Keva Hotel", robots: { index: false, follow: false } };

export default function GuestInformationPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return <StaffQueuePage title="Guest Information" description="Search contact and stay details for confirmed bookings and current guests." view="guests" searchParams={searchParams} searchPath="/staff/guest-information" />;
}
