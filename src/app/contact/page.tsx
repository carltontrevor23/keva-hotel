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
        {hasContact && <address className="mt-10 space-y-4 not-italic text-[#1A1A1A]/80">
          {hotelContact.physicalAddress && <p>{hotelContact.physicalAddress}</p>}
          {hotelContact.phoneDisplay && hotelContact.phoneE164 && <p><a className="underline" href={`tel:${hotelContact.phoneE164}`}>{hotelContact.phoneDisplay}</a></p>}
          {hotelContact.whatsappDisplay && hotelContact.whatsappE164Digits && <p><a className="underline" href={`https://wa.me/${hotelContact.whatsappE164Digits}`}>WhatsApp: {hotelContact.whatsappDisplay}</a></p>}
          {hotelContact.email && <p><a className="underline" href={`mailto:${hotelContact.email}`}>{hotelContact.email}</a></p>}
          {hotelContact.googleMapsUrl && <p><a className="underline" href={hotelContact.googleMapsUrl} target="_blank" rel="noreferrer">Open map</a></p>}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {hotelContact.instagramUrl && <a className="inline-flex min-h-11 items-center gap-2 border border-[#CFC6B7] px-4 text-xs uppercase tracking-[0.12em] hover:bg-[#FBF9F4]" href={hotelContact.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Visit Keva Hotel on Instagram"><InstagramIcon />Instagram</a>}
            {hotelContact.tiktokUrl && <a className="inline-flex min-h-11 items-center gap-2 border border-[#CFC6B7] px-4 text-xs uppercase tracking-[0.12em] hover:bg-[#FBF9F4]" href={hotelContact.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="Visit Keva Hotel on TikTok"><TikTokIcon />TikTok</a>}
          </div>
        </address>}
        <Link href="/book" className="mt-10 inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]">Request a booking</Link>
      </section>
    </main>
  );
}

function InstagramIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.7" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>;
}

function TikTokIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M16.7 3c.3 2.3 1.6 3.7 4 3.9v3.2a8.1 8.1 0 0 1-4-1.2v6.7a6 6 0 1 1-6-6c.5 0 1 .1 1.5.2v3.4a2.8 2.8 0 1 0 1.2 2.3V3h3.3Z" /></svg>;
}
