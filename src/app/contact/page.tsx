import type { Metadata } from "next";
import Link from "next/link";
import { hotelContact } from "@/lib/hotel-contact";

export const metadata: Metadata = {
  title: "Contact | Keva Hotel",
  description: "Contact Keva Hotel in Uganda.",
};

export default function ContactPage() {
  const hasContact = Boolean(hotelContact.phoneDisplay || hotelContact.email || hotelContact.physicalAddress || hotelContact.whatsappDisplay);
  return (
    <main className="min-h-[65vh] bg-[#F2ECE1] px-6 py-28 md:px-10">
      <section className="mx-auto max-w-3xl text-center">
        <p className="mb-5 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Keva Hotel · Uganda</p>
        <h1 className="text-4xl font-light md:text-6xl" style={{ fontFamily: "var(--font-aurelia-serif)" }}>Contact</h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[#1A1A1A]/75">{hasContact ? "Use the confirmed contact details below to reach the hotel." : "Hotel contact details will be published here when confirmed."}</p>
        {hasContact && <address className="mt-10 space-y-3 not-italic text-[#1A1A1A]/80">
          {hotelContact.physicalAddress && <p>{hotelContact.physicalAddress}</p>}
          {hotelContact.phoneDisplay && hotelContact.phoneE164 && <p><a className="underline" href={`tel:${hotelContact.phoneE164}`}>{hotelContact.phoneDisplay}</a></p>}
          {hotelContact.whatsappDisplay && hotelContact.whatsappE164Digits && <p><a className="underline" href={`https://wa.me/${hotelContact.whatsappE164Digits}`}>WhatsApp: {hotelContact.whatsappDisplay}</a></p>}
          {hotelContact.email && <p><a className="underline" href={`mailto:${hotelContact.email}`}>{hotelContact.email}</a></p>}
          {hotelContact.googleMapsUrl && <p><a className="underline" href={hotelContact.googleMapsUrl} target="_blank" rel="noreferrer">Open map</a></p>}
          {hotelContact.instagramUrl && <p><a className="underline" href={hotelContact.instagramUrl} target="_blank" rel="noreferrer">Instagram</a></p>}
          {hotelContact.tiktokUrl && <p><a className="underline" href={hotelContact.tiktokUrl} target="_blank" rel="noreferrer">TikTok</a></p>}
        </address>}
        <Link href="/book" className="mt-10 inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]">Request a booking</Link>
      </section>
    </main>
  );
}
