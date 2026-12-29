import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { AuthenticationRequiredError, AuthorizationDeniedError, requireAdmin } from "@/lib/authz";
import { listAdminPaymentRecords, type AdminPaymentListStatus } from "@/lib/payments";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payments | Keva Hotel Administrator", robots: { index: false, follow: false } };

const filters: Array<{ label: string; value: AdminPaymentListStatus | undefined }> = [
  { label: "All payments", value: undefined },
  { label: "Pending", value: "PENDING" },
  { label: "Verified", value: "VERIFIED" },
  { label: "Rejected", value: "REJECTED" },
];
const ugx = new Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeZone: "Africa/Kampala" });

function methodLabel(method: string) {
  if (method === "MOBILE_MONEY") return "Mobile Money";
  if (method === "VISA_MASTERCARD") return "Visa/Mastercard";
  return "Cash at Hotel";
}

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  let admin: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/login");
    if (error instanceof AuthorizationDeniedError) notFound();
    throw error;
  }
  const params = await searchParams;
  const status = filters.find((filter) => filter.value === params.status)?.value;
  const payments = await listAdminPaymentRecords(status);

  return (
    <DashboardShell role="ADMIN" user={{ name: admin.name, email: admin.email }} title="Payments" description="Review manual payment entries and open the associated booking for its full balance and history.">
      <nav aria-label="Filter payments" className="mb-5 flex flex-wrap gap-2">
        {filters.map((filter) => {
          const href = filter.value ? `/admin/payments?status=${filter.value}` : "/admin/payments";
          const active = filter.value === status;
          return <Link key={filter.label} href={href} aria-current={active ? "page" : undefined} className={`min-h-10 border px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] ${active ? "border-[#1A1A1A] bg-[#1A1A1A] text-white" : "border-[#D6CDBD] text-[#1A1A1A] hover:bg-[#F2ECE1]"}`}>{filter.label}</Link>;
        })}
      </nav>
      <p className="mb-3 text-sm text-[#5B554B]">Showing up to 100 most recently recorded payment(s).</p>
      {payments.length ? (
        <div className="overflow-x-auto border border-[#E7E1D6] bg-white">
          <table className="w-full min-w-[850px] border-collapse text-left text-sm">
            <thead className="bg-[#F2ECE1] text-xs uppercase tracking-[0.1em] text-[#4E4A43]"><tr><th className="p-4">Payment</th><th className="p-4">Booking / guest</th><th className="p-4">Received</th><th className="p-4">Original price</th><th className="p-4">Status</th><th className="p-4"><span className="sr-only">Booking details</span></th></tr></thead>
            <tbody>{payments.map((payment) => (
              <tr key={payment.id} className="border-t border-[#E7E1D6] align-top">
                <td className="p-4"><p className="font-semibold">{ugx.format(payment.amountUgx)}</p><p className="mt-1 text-xs text-[#5B554B]">{methodLabel(payment.method)}</p>{payment.reference && <p className="mt-1 break-all text-xs text-[#5B554B]">Ref: {payment.reference}</p>}</td>
                <td className="p-4"><p className="font-medium">{payment.booking.primaryGuestFirstName} {payment.booking.primaryGuestLastName}</p><p className="mt-1 text-xs text-[#5B554B]">{payment.booking.publicReference}</p></td>
                <td className="p-4">{dateFormat.format(payment.receivedAt)}</td>
                <td className="p-4">Version {payment.priceSnapshot.version}</td>
                <td className="p-4"><span className={`inline-block border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${payment.status === "PENDING" ? "border-[#B38A2E] bg-[#FFF8E6] text-[#694F16]" : payment.status === "VERIFIED" ? "border-[#46734E] bg-[#EDF6EF] text-[#285436]" : "border-[#A64C43] bg-[#FFF0EE] text-[#7B2F28]"}`}>{payment.status}</span></td>
                <td className="p-4"><Link href={`/admin/bookings/${payment.booking.id}`} className="text-xs font-medium uppercase tracking-[0.1em] text-[#6E572E] underline underline-offset-4">Open booking</Link></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="border border-[#E7E1D6] bg-white p-8 text-sm text-[#5B554B]">No payments match this filter.</div>
      )}
    </DashboardShell>
  );
}
