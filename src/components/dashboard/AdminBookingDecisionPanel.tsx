"use client";

import { useActionState } from "react";
import {
  confirmBookingAction,
  initialAdminBookingActionState,
  rejectBookingAction,
  saveAgreedPriceAction,
} from "@/app/admin/bookings/actions";

type Props = {
  bookingId: string;
  status: string;
  categoryName: string;
  roomCount: number;
  numberOfNights: number;
  minimumNightlyRateUgx: number | null;
  maximumNightlyRateUgx: number | null;
  existingNightlyRatesUgx: number[];
  availableRoomCount: number;
};

const ugx = new Intl.NumberFormat("en-UG", {
  style: "currency",
  currency: "UGX",
  maximumFractionDigits: 0,
});

function ActionMessage({
  state,
}: {
  state: { status: string; message?: string; totalUgx?: number };
}) {
  if (state.status === "idle") return null;
  return (
    <p
      className={`mt-4 text-sm leading-relaxed ${state.status === "error" ? "text-red-800" : "text-[#315B3B]"}`}
      role={state.status === "error" ? "alert" : "status"}
    >
      {state.message}
      {state.totalUgx !== undefined && ` Total: ${ugx.format(state.totalUgx)}.`}
    </p>
  );
}

export default function AdminBookingDecisionPanel({
  bookingId,
  status,
  categoryName,
  roomCount,
  numberOfNights,
  minimumNightlyRateUgx,
  maximumNightlyRateUgx,
  existingNightlyRatesUgx,
  availableRoomCount,
}: Props) {
  const [priceState, priceAction, savingPrice] = useActionState(
    saveAgreedPriceAction,
    initialAdminBookingActionState
  );
  const [rejectState, rejectAction, rejecting] = useActionState(
    rejectBookingAction,
    initialAdminBookingActionState
  );
  const [confirmState, confirmAction, confirming] = useActionState(
    confirmBookingAction,
    initialAdminBookingActionState
  );

  if (status !== "PENDING_CONFIRMATION") {
    return (
      <p className="text-sm leading-relaxed text-[#5B554B]">
        This request is no longer pending, so pricing and decision actions are unavailable.
      </p>
    );
  }

  const hasConfiguredRange =
    minimumNightlyRateUgx !== null && maximumNightlyRateUgx !== null;
  const hasEnoughRooms = availableRoomCount >= roomCount;

  return (
    <div className="space-y-8">
      <section className="border-b border-[#E7E1D6] pb-7">
        <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
          Agree nightly rates
        </h2>
        {hasConfiguredRange ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-[#5B554B]">
              Enter the agreed nightly rate for each requested room. The approved
              {` ${categoryName} `}range is {ugx.format(minimumNightlyRateUgx)}–
              {ugx.format(maximumNightlyRateUgx)}. The server calculates the stay
              total from {numberOfNights} night(s); no services or discounts are added.
            </p>
            <form action={priceAction} className="mt-5 space-y-4">
              <input type="hidden" name="bookingId" value={bookingId} />
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: roomCount }, (_, index) => (
                  <label key={index} className="block text-sm font-medium">
                    Requested room {index + 1} nightly rate (UGX)
                    <input
                      className="mt-2 min-h-11 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3"
                      name="nightlyRateUgx"
                      type="number"
                      min={minimumNightlyRateUgx}
                      max={maximumNightlyRateUgx}
                      step="1"
                      defaultValue={existingNightlyRatesUgx[index]}
                      required
                    />
                  </label>
                ))}
              </div>
              <button
                type="submit"
                disabled={savingPrice}
                className="min-h-11 border border-[#1A1A1A] px-5 text-xs uppercase tracking-[0.14em] disabled:opacity-60"
              >
                {savingPrice ? "Saving…" : "Save agreed price"}
              </button>
              <ActionMessage state={priceState} />
            </form>
          </>
        ) : (
          <p className="mt-3 text-sm text-[#5B554B]">
            No approved nightly rate range is configured for this category.
          </p>
        )}
      </section>

      <section className="border-b border-[#E7E1D6] pb-7">
        <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
          Confirm booking
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#5B554B]">
          {availableRoomCount} active physical room(s) are currently free for these dates;
          {` ${roomCount} `}are required. Availability is rechecked in the allocation transaction.
        </p>
        <form action={confirmAction} className="mt-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <button
            type="submit"
            disabled={confirming || !hasEnoughRooms || existingNightlyRatesUgx.length !== roomCount}
            className="min-h-11 bg-[#1A1A1A] px-5 text-xs uppercase tracking-[0.14em] text-[#FBF9F4] disabled:cursor-not-allowed disabled:opacity-50"
            title={!hasEnoughRooms ? "Required physical room inventory is unavailable." : undefined}
          >
            {confirming ? "Confirming…" : "Confirm and allocate"}
          </button>
          {!hasEnoughRooms && (
            <p className="mt-3 text-xs leading-relaxed text-[#5B554B]">
              Confirmation is unavailable until enough actual physical rooms have
              been entered and are free for the stay.
            </p>
          )}
          <ActionMessage state={confirmState} />
        </form>
      </section>

      <section>
        <h2 className="text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
          Reject request
        </h2>
        <form action={rejectAction} className="mt-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <label className="block text-sm font-medium">
            Reason
            <textarea
              className="mt-2 min-h-24 w-full border border-[#CFC6B7] bg-[#FBF9F4] p-3"
              name="reason"
              minLength={3}
              maxLength={500}
              required
            />
          </label>
          <button
            type="submit"
            disabled={rejecting}
            className="mt-4 min-h-11 border border-[#8D3A32] px-5 text-xs uppercase tracking-[0.14em] text-[#7B2F28] disabled:opacity-60"
          >
            {rejecting ? "Rejecting…" : "Reject request"}
          </button>
          <ActionMessage state={rejectState} />
        </form>
      </section>
    </div>
  );
}
