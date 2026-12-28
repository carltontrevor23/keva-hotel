import Link from "next/link";
import type { listStaffBookings } from "@/lib/staff-operations";

type StaffBooking = Awaited<ReturnType<typeof listStaffBookings>>[number];

function date(value: Date) {
  return new Intl.DateTimeFormat("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Kampala",
  }).format(value);
}

export default function StaffBookingList({
  bookings,
  showContact = true,
}: {
  bookings: StaffBooking[];
  showContact?: boolean;
}) {
  if (!bookings.length) {
    return (
      <div className="border border-[#E7E1D6] bg-white/70 px-5 py-12 text-center">
        <p className="text-sm font-medium">No matching operational bookings</p>
        <p className="mt-2 text-sm text-[#5B554B]">Try another search or check back later.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {bookings.map((booking) => (
        <article key={booking.id} className="border border-[#E7E1D6] bg-white/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E572E]">
                {booking.publicReference} · {booking.status.replaceAll("_", " ")}
              </p>
              <h2 className="mt-2 text-xl">{booking.primaryGuestFirstName} {booking.primaryGuestLastName}</h2>
            </div>
            <Link
              href={`/staff/bookings/${encodeURIComponent(booking.id)}`}
              className="inline-flex min-h-10 items-center border border-[#6E572E] px-3 text-sm font-medium text-[#4D3D20] hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]"
            >
              Guest details
            </Link>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div><dt className="text-xs text-[#5B554B]">Stay</dt><dd className="mt-1">{date(booking.checkInDate)} – {date(booking.checkOutDate)}</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Category / rooms</dt><dd className="mt-1">{booking.requestedRoomCategory?.name ?? booking.allocations[0]?.roomCategory.name ?? "Not recorded"} · {booking.roomCount}</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Guests</dt><dd className="mt-1">{booking.adultCount} adults · {booking.childCount} children</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Assigned rooms</dt><dd className="mt-1">{booking.allocations.length ? booking.allocations.map(({ room }) => room.code).join(", ") : "Not assigned"}</dd></div>
          </dl>
          {showContact && (
            <div className="mt-4 grid gap-2 border-t border-[#E7E1D6] pt-4 text-sm sm:grid-cols-2">
              <p><span className="text-[#5B554B]">Phone: </span><a className="underline underline-offset-2" href={`tel:${booking.primaryGuestPhone}`}>{booking.primaryGuestPhone}</a></p>
              <p><span className="text-[#5B554B]">Email: </span><a className="break-all underline underline-offset-2" href={`mailto:${booking.primaryGuestEmail}`}>{booking.primaryGuestEmail}</a></p>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
