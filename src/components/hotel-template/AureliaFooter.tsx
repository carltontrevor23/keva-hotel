import Image from "next/image";
import Link from "next/link";
import { hotelContact } from "@/lib/hotel-contact";

const explore = [
  { label: "Rooms", href: "/rooms" },
  { label: "Services", href: "/#services" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
];

function InstagramIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.7" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>;
}

function TikTokIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M16.7 3c.3 2.3 1.6 3.7 4 3.9v3.2a8.1 8.1 0 0 1-4-1.2v6.7a6 6 0 1 1-6-6c.5 0 1 .1 1.5.2v3.4a2.8 2.8 0 1 0 1.2 2.3V3h3.3Z" /></svg>;
}

export default function AureliaFooter() {
  return (
    <footer className="bg-[#1A1A1A] text-[#FBF9F4]">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 py-14 md:px-10 lg:grid-cols-[1.3fr_0.8fr_1.2fr]">
        <div>
          <Image src="/images/keva-logo.jpeg" alt="Keva Hotel" width={112} height={112} className="h-24 w-24 object-contain" />
          <p className="mt-4 max-w-sm leading-relaxed text-[#FBF9F4]/75">Accommodation in Uganda, with Standard and Deluxe room categories.</p>
          <Link href="/book" className="mt-6 inline-flex min-h-11 items-center border border-[#FBF9F4]/70 px-5 text-xs uppercase tracking-[0.15em] hover:bg-[#FBF9F4] hover:text-[#1A1A1A]">Request dates</Link>
        </div>
        <div>
          <p className="mb-5 text-[11px] uppercase tracking-[0.2em] text-[#D5BC8A]">Explore</p>
          <ul className="space-y-3">{explore.map((item) => <li key={item.href}><Link href={item.href} className="text-sm text-[#FBF9F4]/75 hover:text-white">{item.label}</Link></li>)}</ul>
        </div>
        <div className="text-sm leading-relaxed text-[#FBF9F4]/75">
          <p className="mb-5 text-[11px] uppercase tracking-[0.2em] text-[#D5BC8A]">Contact</p>
          <address className="space-y-2 not-italic">
            <p><a href={`tel:${hotelContact.phoneE164}`} className="hover:text-white">{hotelContact.phoneDisplay}</a></p>
            <p><a href={`mailto:${hotelContact.email}`} className="break-all hover:text-white">{hotelContact.email}</a></p>
          </address>
          <div className="mt-5 flex items-center gap-4">
            <a href={hotelContact.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Keva Hotel on Instagram" className="inline-flex min-h-11 min-w-11 items-center justify-center border border-white/25 hover:border-white hover:text-white"><InstagramIcon /></a>
            <a href={hotelContact.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="Keva Hotel on TikTok" className="inline-flex min-h-11 min-w-11 items-center justify-center border border-white/25 hover:border-white hover:text-white"><TikTokIcon /></a>
          </div>
        </div>
      </div>
      <div className="border-t border-white/15 px-6 py-5 text-center text-xs text-white/55">© {new Date().getFullYear()} Keva Hotel · Uganda</div>
    </footer>
  );
}
