"use client";

import { useActionState } from "react";
import type { BookingPaymentPosition } from "@/lib/payments";
import {
  initialPaymentActionState,
  recordPaymentAction,
  rejectPaymentAction,
  verifyPaymentAction,
} from "@/app/admin/payments/actions";

const ugx = new Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeZone: "Africa/Kampala" });
const dateTimeFormat = new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kampala" });

const statusStyle: Record<string, string> = {
  PENDING: "border-[#B38A2E] bg-[#FFF8E6] text-[#694F16]",
  VERIFIED: "border-[#46734E] bg-[#EDF6EF] text-[#285436]",
  REJECTED: "border-[#A64C43] bg-[#FFF0EE] text-[#7B2F28]",
};

function ActionFeedback({ state }: { state: { status: string; message?: string } }) {
  if (state.status === "idle") return null;
  return <p className={`mt-3 text-sm ${state.status === "error" ? "text-red-800" : "text-[#315B3B]"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>;
}

function PaymentReviewControls({ paymentId, bookingId }: { paymentId: string; bookingId: string }) {
  const [verifyState, verifyAction, verifying] = useActionState(verifyPaymentAction, initialPaymentActionState);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectPaymentAction, initialPaymentActionState);
  return (
    <div className="mt-4 grid gap-4 border-t border-[#E7E1D6] pt-4 sm:grid-cols-2">
      <form action={verifyAction}>
        <input type="hidden" name="paymentId" value={paymentId} />
        <input type="hidden" name="bookingId" value={bookingId} />
        <label className="flex items-start gap-2 text-sm leading-5">
          <input className="mt-1 h-4 w-4 accent-[#315B3B]" type="checkbox" name="evidenceChecked" value="true" required />
          I checked the relevant payment evidence.
        </label>
        <button disabled={verifying} className="mt-3 min-h-10 bg-[#315B3B] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white disabled:opacity-60">
          {verifying ? "Verifying…" : "Verify payment"}
        </button>
        <ActionFeedback state={verifyState} />
      </form>
      <form action={rejectAction}>
        <input type="hidden" name="paymentId" value={paymentId} />
        <input type="hidden" name="bookingId" value={bookingId} />
        <label className="block text-sm font-medium">
          Rejection reason
          <textarea name="reason" minLength={3} maxLength={500} required className="mt-2 min-h-20 w-full border border-[#CFC6B7] bg-[#FBF9F4] p-2 font-normal" />
        </label>
        <button disabled={rejecting} className="mt-2 min-h-10 border border-[#A64C43] px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#7B2F28] disabled:opacity-60">
          {rejecting ? "Rejecting…" : "Reject payment"}
        </button>
        <ActionFeedback state={rejectState} />
      </form>
    </div>
  );
}

function PaymentRecordForm({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(recordPaymentAction, initialPaymentActionState);
  return (
    <form action={action} className="mt-5 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <label className="text-sm font-medium">Amount received (UGX)
        <input name="amountUgx" type="number" min="1" step="1" required inputMode="numeric" className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3 font-normal" />
      </label>
      <label className="text-sm font-medium">Payment method
        <select name="method" required defaultValue="" className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3 font-normal">
          <option value="" disabled>Select a method</option>
          <option value="MOBILE_MONEY">Mobile Money</option>
          <option value="VISA_MASTERCARD">Visa/Mastercard</option>
          <option value="CASH">Cash at Hotel</option>
        </select>
      </label>
      <label className="text-sm font-medium">Transaction reference <span className="font-normal text-[#5B554B]">(required for Mobile Money and Visa/Mastercard)</span>
        <input name="reference" maxLength={200} className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3 font-normal" />
      </label>
      <label className="text-sm font-medium">Date received
        <input name="receivedAt" type="date" required defaultValue={new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" })} className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3 font-normal" />
      </label>
      <label className="text-sm font-medium sm:col-span-2">Internal note <span className="font-normal text-[#5B554B]">(required for cash)</span>
        <textarea name="internalNote" maxLength={2000} className="mt-2 min-h-20 w-full border border-[#CFC6B7] bg-[#FBF9F4] p-3 font-normal" />
      </label>
      <div className="sm:col-span-2">
        <button disabled={pending} className="min-h-11 bg-[#1A1A1A] px-5 text-xs uppercase tracking-[0.14em] text-[#FBF9F4] disabled:opacity-60">
          {pending ? "Recording…" : "Record payment"}
        </button>
        <ActionFeedback state={state} />
      </div>
    </form>
  );
}

export default function AdminBookingPayments({
  bookingId,
  bookingStatus,
  position,
  missingSnapshot = false,
}: {
  bookingId: string;
  bookingStatus: string;
  position: BookingPaymentPosition | null;
  missingSnapshot?: boolean;
}) {
  return (
    <section className="border border-[#E7E1D6] bg-white p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>Payments</h2>
          <p className="mt-2 text-sm leading-6 text-[#5B554B]">Verified payments count as money received. Pending amounts await review; rejected amounts were not accepted.</p>
        </div>
        {position && <span className={`border px-3 py-1.5 text-xs font-medium uppercase tracking-[0.1em] ${position.settlementStatus === "CREDIT" ? "border-[#315B3B] bg-[#EDF6EF] text-[#285436]" : position.balanceDueUgx > 0 ? "border-[#B38A2E] bg-[#FFF8E6] text-[#694F16]" : "border-[#46734E] bg-[#EDF6EF] text-[#285436]"}`}>{position.settlementStatus.replaceAll("_", " ")}</span>}
      </div>

      {missingSnapshot || !position ? (
        <p className="mt-5 border border-[#E7E1D6] bg-[#FBF9F4] p-4 text-sm leading-6 text-[#5B554B]">No accepted booking price is available, so a total or balance cannot be shown and a payment cannot be recorded.</p>
      ) : (
        <>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="border border-[#E7E1D6] p-4"><dt className="text-xs uppercase tracking-wide text-[#5B554B]">Current accepted total</dt><dd className="mt-1 text-lg font-semibold">{ugx.format(position.totalUgx)}</dd></div>
            <div className="border border-[#B8D0BE] bg-[#F5FAF6] p-4"><dt className="text-xs uppercase tracking-wide text-[#315B3B]">Verified money received</dt><dd className="mt-1 text-lg font-semibold text-[#285436]">{ugx.format(position.verifiedUgx)}</dd></div>
            <div className="border border-[#E3D2A7] bg-[#FFFCF3] p-4"><dt className="text-xs uppercase tracking-wide text-[#694F16]">Awaiting verification</dt><dd className="mt-1 text-lg font-semibold">{ugx.format(position.pendingUgx)}</dd></div>
            <div className="border border-[#E7C4C0] bg-[#FFF7F6] p-4"><dt className="text-xs uppercase tracking-wide text-[#7B2F28]">Rejected payments</dt><dd className="mt-1 text-lg font-semibold">{ugx.format(position.rejectedUgx)}</dd></div>
            <div className="border border-[#E3D2A7] bg-[#FFFCF3] p-4"><dt className="text-xs uppercase tracking-wide text-[#694F16]">Outstanding balance</dt><dd className="mt-1 text-lg font-semibold">{ugx.format(position.balanceDueUgx)}</dd></div>
            <div className={`border p-4 ${position.customerCreditUgx > 0 ? "border-[#B8D0BE] bg-[#F5FAF6]" : "border-[#E7E1D6]"}`}><dt className="text-xs uppercase tracking-wide text-[#5B554B]">Customer credit</dt><dd className="mt-1 text-lg font-semibold">{ugx.format(position.customerCreditUgx)}</dd></div>
          </dl>
          {bookingStatus === "CONFIRMED" ? (
            <div className="mt-6 border-t border-[#E7E1D6] pt-5">
              <h3 className="text-lg font-medium">Record a payment</h3>
              <p className="mt-1 text-sm text-[#5B554B]">New payments are saved as pending until an administrator reviews them.</p>
              <PaymentRecordForm bookingId={bookingId} />
            </div>
          ) : (
            <p className="mt-5 text-sm text-[#5B554B]">Payments can be recorded only after the booking is confirmed.</p>
          )}
          <div className="mt-7 border-t border-[#E7E1D6] pt-5">
            <h3 className="text-lg font-medium">Payment history</h3>
            {position.payments.length ? <ol className="mt-4 space-y-4">{position.payments.map((payment) => (
              <li key={payment.id} className="border border-[#E7E1D6] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-lg font-semibold">{ugx.format(payment.amountUgx)} <span className="text-sm font-normal text-[#5B554B]">· {payment.method === "CASH" ? "Cash at Hotel" : payment.method === "MOBILE_MONEY" ? "Mobile Money" : "Visa/Mastercard"}</span></p><p className="mt-1 text-xs text-[#5B554B]">Received {dateFormat.format(payment.receivedAt)} · recorded {dateTimeFormat.format(payment.recordedAt)} by {payment.recordedBy.name}</p></div>
                  <span className={`border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${statusStyle[payment.status] ?? "border-[#E7E1D6]"}`}>{payment.status}</span>
                </div>
                <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                  {payment.reference && <div><dt className="text-xs uppercase text-[#5B554B]">Reference</dt><dd className="break-all">{payment.reference}</dd></div>}
                  <div><dt className="text-xs uppercase text-[#5B554B]">Original accepted price</dt><dd>Version {payment.priceSnapshotVersion}</dd></div>
                  {payment.internalNote && <div className="sm:col-span-2"><dt className="text-xs uppercase text-[#5B554B]">Internal note</dt><dd className="whitespace-pre-wrap">{payment.internalNote}</dd></div>}
                  {payment.reviewedAt && <div className="sm:col-span-2"><dt className="text-xs uppercase text-[#5B554B]">{payment.status === "VERIFIED" ? "Verified" : "Rejected"}</dt><dd>{payment.reviewedBy?.name ?? "Administrator"} · {dateTimeFormat.format(payment.reviewedAt)}{payment.reviewReason ? ` · ${payment.reviewReason}` : ""}</dd></div>}
                </dl>
                {payment.status === "PENDING" && <PaymentReviewControls paymentId={payment.id} bookingId={bookingId} />}
              </li>
            ))}</ol> : <p className="mt-3 text-sm text-[#5B554B]">No payments have been recorded for this booking.</p>}
          </div>
        </>
      )}
    </section>
  );
}
