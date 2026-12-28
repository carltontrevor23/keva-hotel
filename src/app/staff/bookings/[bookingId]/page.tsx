import { notFound } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { addOperationalNoteAction, checkInAction, checkOutAction } from "@/app/staff/actions";
import { prisma } from "@/lib/prisma";
import { getStaffBookingDetails } from "@/lib/staff-operations";
import { requireStaffWorkspaceUser } from "@/app/staff/staff-page";

export const metadata = { title: "Guest booking details | Keva Hotel", robots: { index: false, follow: false } };

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeZone: "Africa/Kampala" }).format(value);
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kampala" }).format(value);
}

export default async function StaffBookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ message?: string }>;
}) {
  const user = await requireStaffWorkspaceUser();
  const { bookingId } = await params;
  const { message } = await searchParams;
  const booking = await getStaffBookingDetails(prisma, user.id, bookingId);
  if (!booking) notFound();

  return (
    <DashboardShell
      role={user.role}
      user={{ name: user.name, email: user.email }}
      title="Guest booking"
      description={`${booking.publicReference} · ${booking.status.replaceAll("_", " ")}`}
    >
      {message && <p role="status" className="mb-5 border border-[#D6CDBD] bg-white px-4 py-3 text-sm">{message}</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <section className="border border-[#E7E1D6] bg-white/70 p-5 sm:p-6">
          <h2 className="text-xl">Guest and stay</h2>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-[#5B554B]">Guest</dt><dd className="mt-1 font-medium">{booking.primaryGuestFirstName} {booking.primaryGuestLastName}</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Phone</dt><dd className="mt-1"><a className="underline underline-offset-2" href={`tel:${booking.primaryGuestPhone}`}>{booking.primaryGuestPhone}</a></dd></div>
            <div><dt className="text-xs text-[#5B554B]">Email</dt><dd className="mt-1 break-all"><a className="underline underline-offset-2" href={`mailto:${booking.primaryGuestEmail}`}>{booking.primaryGuestEmail}</a></dd></div>
            <div><dt className="text-xs text-[#5B554B]">Stay dates</dt><dd className="mt-1">{formatDate(booking.checkInDate)} – {formatDate(booking.checkOutDate)}</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Accommodation</dt><dd className="mt-1">{booking.requestedRoomCategory?.name ?? booking.allocations[0]?.roomCategory.name ?? "Not recorded"} · {booking.roomCount} {booking.roomCount === 1 ? "room" : "rooms"}</dd></div>
            <div><dt className="text-xs text-[#5B554B]">Guests</dt><dd className="mt-1">{booking.adultCount} adults · {booking.childCount} children</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-[#5B554B]">Assigned room numbers</dt><dd className="mt-1">{booking.allocations.length ? booking.allocations.map(({ room }) => room.code).join(", ") : "No active allocation"}</dd></div>
            {booking.specialRequests && <div className="sm:col-span-2"><dt className="text-xs text-[#5B554B]">Guest requests</dt><dd className="mt-1 whitespace-pre-wrap">{booking.specialRequests}</dd></div>}
            {booking.checkedInAt && <div><dt className="text-xs text-[#5B554B]">Checked in</dt><dd className="mt-1">{formatDateTime(booking.checkedInAt)}</dd></div>}
            {booking.checkedOutAt && <div><dt className="text-xs text-[#5B554B]">Checked out</dt><dd className="mt-1">{formatDateTime(booking.checkedOutAt)}</dd></div>}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3 border-t border-[#E7E1D6] pt-5">
            {booking.status === "CONFIRMED" && (
              <form action={checkInAction}>
                <input type="hidden" name="bookingId" value={booking.id} />
                <button className="min-h-11 bg-[#1A1A1A] px-5 text-sm font-medium text-[#FBF9F4] hover:bg-[#34312C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">Record check-in</button>
              </form>
            )}
            {booking.status === "CHECKED_IN" && (
              <form action={checkOutAction}>
                <input type="hidden" name="bookingId" value={booking.id} />
                <button className="min-h-11 bg-[#1A1A1A] px-5 text-sm font-medium text-[#FBF9F4] hover:bg-[#34312C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">Record check-out</button>
              </form>
            )}
          </div>
        </section>

        <section className="border border-[#E7E1D6] bg-white/70 p-5 sm:p-6">
          <h2 className="text-xl">Operational notes</h2>
          <form action={addOperationalNoteAction} className="mt-4">
            <input type="hidden" name="bookingId" value={booking.id} />
            <label htmlFor="operational-note" className="text-sm font-medium">Add a note</label>
            <textarea id="operational-note" name="note" required maxLength={2000} rows={4} className="mt-2 block w-full resize-y border border-[#D6CDBD] bg-white p-3 text-sm outline-none focus:border-[#6E572E] focus:ring-2 focus:ring-[#6E572E]/20" placeholder="Record an operational detail for the team." />
            <button className="mt-3 min-h-10 border border-[#6E572E] px-4 text-sm font-medium text-[#4D3D20] hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E]">Save note</button>
          </form>
          <ol className="mt-5 divide-y divide-[#E7E1D6] border-t border-[#E7E1D6]">
            {booking.operationalNotes.map((note) => (
              <li key={note.id} className="py-4">
                <p className="whitespace-pre-wrap text-sm leading-6">{note.note}</p>
                <p className="mt-2 text-xs text-[#5B554B]">{note.createdBy.name} · {formatDateTime(note.createdAt)}</p>
              </li>
            ))}
            {booking.operationalNotes.length === 0 && <li className="py-4 text-sm text-[#5B554B]">No operational notes have been recorded.</li>}
          </ol>
        </section>
      </div>

      <section className="mt-5 border border-[#E7E1D6] bg-white/70 p-5 sm:p-6">
        <h2 className="text-xl">Booking history</h2>
        <ol className="mt-4 divide-y divide-[#E7E1D6] border-t border-[#E7E1D6]">
          {booking.statusHistory.map((event, index) => (
            <li key={`${event.toStatus}-${index}`} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(150px,0.7fr)_minmax(0,1fr)]">
              <p>{event.fromStatus ? `${event.fromStatus.replaceAll("_", " ")} → ` : ""}{event.toStatus.replaceAll("_", " ")}</p>
              <p className="text-[#5B554B]">{event.reason ?? "Status updated"} · {event.actor?.name ?? "System"} · {formatDateTime(event.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </DashboardShell>
  );
}
