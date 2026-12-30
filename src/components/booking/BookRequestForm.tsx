"use client";

import { useActionState, useState } from "react";
import {
  initialBookRequestState,
  submitGuestBookingRequest,
} from "@/app/book/actions";
import { hotelContact } from "@/lib/hotel-contact";

type CategoryOption = {
  slug: string;
  name: string;
  maximumRooms: number;
};

type Props = {
  categories: CategoryOption[];
  initialCategory: string;
  submissionToken: string;
};

const fieldClass =
  "mt-2 min-h-12 w-full border border-[#CFC6B7] bg-[#FBF9F4] px-3 text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]";
const labelClass = "block text-sm font-medium text-[#1A1A1A]";

export default function BookRequestForm({
  categories,
  initialCategory,
  submissionToken,
}: Props) {
  const [state, formAction, isPending] = useActionState(
    submitGuestBookingRequest,
    initialBookRequestState
  );
  const [reviewing, setReviewing] = useState(false);
  const [categorySlug, setCategorySlug] = useState(initialCategory);
  const [roomCount, setRoomCount] = useState("1");
  const [adultCount, setAdultCount] = useState("1");
  const [childCount, setChildCount] = useState("0");
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const category = categories.find(({ slug }) => slug === categorySlug) ?? categories[0]!;

  if (state.status === "submitted" && state.publicReference) {
    return (
      <section className="mx-auto max-w-2xl px-6 py-16" aria-live="polite">
        <div className="border border-[#E7E1D6] bg-white p-7 md:p-10">
          <p className="text-xs uppercase tracking-[0.18em] text-[#6E572E]">
            Request received
          </p>
          <h2 className="mt-3 text-3xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
            Pending administrator review
          </h2>
          <p className="mt-5 leading-relaxed text-[#4E4A43]">
            Your request has been received. It does not reserve a room or confirm
            availability. The hotel will review the details before confirming a booking.
          </p>
          <p className="mt-5 text-sm">
            Request reference: <strong>{state.publicReference}</strong>
          </p>
        </div>
      </section>
    );
  }

  return (
    <form action={formAction} className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <input type="hidden" name="submissionToken" value={submissionToken} />
      <div
        aria-hidden="true"
        className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
      >
        <label>
          Company website
          <input name="companyWebsite" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" && (
        <p className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-900" role="alert">
          {state.message}
        </p>
      )}

      {!reviewing ? (
        <div className="space-y-9">
          <fieldset>
            <legend className="mb-5 text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
              Stay details
            </legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelClass}>
                Check-in date
                <input className={fieldClass} name="checkInDate" type="date" required value={checkInDate} onChange={(event) => setCheckInDate(event.target.value)} />
              </label>
              <label className={labelClass}>
                Check-out date
                <input className={fieldClass} name="checkOutDate" type="date" required value={checkOutDate} onChange={(event) => setCheckOutDate(event.target.value)} />
              </label>
              <label className={labelClass}>
                Room category
                <select
                  className={fieldClass}
                  name="categorySlug"
                  value={categorySlug}
                  onChange={(event) => {
                    setCategorySlug(event.target.value);
                    setRoomCount("1");
                  }}
                >
                  {categories.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Rooms requested
                <select
                  className={fieldClass}
                  name="roomCount"
                  value={roomCount}
                  onChange={(event) => {
                    setRoomCount(event.target.value);
                    if (Number(adultCount) < Number(event.target.value)) {
                      setAdultCount(event.target.value);
                    }
                  }}
                >
                  {Array.from({ length: category.maximumRooms }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>{count}</option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Adults
                <input
                  className={fieldClass}
                  name="adultCount"
                  type="number"
                  min={roomCount}
                  max={Number(roomCount) * 2}
                  step="1"
                  required
                  value={adultCount}
                  onChange={(event) => setAdultCount(event.target.value)}
                />
              </label>
              <label className={labelClass}>
                Children
                <input
                  className={fieldClass}
                  name="childCount"
                  type="number"
                  min="0"
                  max={Number(roomCount) * 2}
                  step="1"
                  required
                  value={childCount}
                  onChange={(event) => setChildCount(event.target.value)}
                />
              </label>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#5B554B]">
              Maximum occupancy is 2 guests per room. This request does not
              check or reserve availability.
            </p>
          </fieldset>

          <fieldset>
            <legend className="mb-5 text-xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
              Your contact details
            </legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={labelClass}>
                First name
                <input className={fieldClass} name="primaryGuestFirstName" autoComplete="given-name" maxLength={100} required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
              </label>
              <label className={labelClass}>
                Last name
                <input className={fieldClass} name="primaryGuestLastName" autoComplete="family-name" maxLength={100} required value={lastName} onChange={(event) => setLastName(event.target.value)} />
              </label>
              <label className={labelClass}>
                Email
                <input className={fieldClass} name="primaryGuestEmail" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label className={labelClass}>
                Phone number
                <input className={fieldClass} name="primaryGuestPhone" type="tel" autoComplete="tel" minLength={5} maxLength={40} required value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
            </div>
          </fieldset>

          <p className="max-w-2xl text-sm leading-relaxed text-[#5B554B]">
            We collect your information to process and manage booking requests and communicate with guests. Access is limited to authorized administrators and relevant hotel staff. For privacy-related enquiries, email{" "}
            <a className="underline underline-offset-2" href={`mailto:${hotelContact.email}`}>{hotelContact.email}</a>.
          </p>

          <button
            type="button"
            onClick={(event) => {
              const form = event.currentTarget.form;
              if (form && !form.reportValidity()) {
                return;
              }
              setReviewing(true);
            }}
            className="min-h-12 border border-[#1A1A1A] px-7 text-xs uppercase tracking-[0.16em] transition-colors hover:bg-[#1A1A1A] hover:text-[#FBF9F4]"
          >
            Review request
          </button>
        </div>
      ) : (
        <section className="border border-[#E7E1D6] bg-white p-6 md:p-9" aria-labelledby="review-title">
          <input type="hidden" name="checkInDate" value={checkInDate} />
          <input type="hidden" name="checkOutDate" value={checkOutDate} />
          <input type="hidden" name="categorySlug" value={categorySlug} />
          <input type="hidden" name="roomCount" value={roomCount} />
          <input type="hidden" name="adultCount" value={adultCount} />
          <input type="hidden" name="childCount" value={childCount} />
          <input type="hidden" name="primaryGuestFirstName" value={firstName} />
          <input type="hidden" name="primaryGuestLastName" value={lastName} />
          <input type="hidden" name="primaryGuestEmail" value={email} />
          <input type="hidden" name="primaryGuestPhone" value={phone} />
          <h2 id="review-title" className="text-2xl font-light" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
            Review your request
          </h2>
          <div className="mt-5 grid gap-2 text-sm text-[#4E4A43] sm:grid-cols-2">
            <p>Category: <strong>{category.name}</strong></p>
            <p>Rooms requested: <strong>{roomCount}</strong></p>
            <p>Adults: <strong>{adultCount}</strong></p>
            <p>Children: <strong>{childCount}</strong></p>
            <p>Check-in: <strong>{checkInDate || "Not selected"}</strong></p>
            <p>Check-out: <strong>{checkOutDate || "Not selected"}</strong></p>
            <p>Guest: <strong>{firstName} {lastName}</strong></p>
            <p>Email: <strong>{email}</strong></p>
            <p>Phone: <strong>{phone}</strong></p>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[#5B554B]">
            Submitting sends a request for administrator review. No room is
            reserved, availability is not confirmed and no price is accepted.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setReviewing(false)}
              className="min-h-12 border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]"
            >
              Edit details
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-12 bg-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em] text-[#FBF9F4] disabled:opacity-60"
            >
              {isPending ? "Sending request…" : "Submit booking request"}
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
