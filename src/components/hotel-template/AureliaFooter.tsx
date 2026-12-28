import Link from "next/link";
import { hotelContact } from "@/lib/hotel-contact";

const explore = [
  { label: "Rooms", href: "/rooms" },
  { label: "Services", href: "/amenities" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
];

export default function AureliaFooter() {
  return (
    <footer className="bg-[#1A1A1A] text-[#FBF9F4]">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 py-16 md:px-10 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="mb-5 text-2xl tracking-[0.16em]" style={{ fontFamily: "var(--font-aurelia-serif)" }}>KEVA HOTEL</p>
          <p className="max-w-sm leading-relaxed text-[#FBF9F4]/70">Accommodation in Uganda. Standard and Deluxe rooms are available for overnight and longer stays.</p>
          <Link href="/book" className="mt-6 inline-flex border border-[#FBF9F4]/70 px-5 py-3 text-xs uppercase tracking-[0.15em] hover:bg-[#FBF9F4] hover:text-[#1A1A1A]">Request dates</Link>
        </div>
        <div>
          <p className="mb-5 text-[11px] uppercase tracking-[0.2em] text-[#D5BC8A]">Explore</p>
          <ul className="space-y-3">{explore.map((item) => <li key={item.href}><Link href={item.href} className="text-sm text-[#FBF9F4]/75 hover:text-white">{item.label}</Link></li>)}</ul>
        </div>
        <address className="not-italic text-sm leading-relaxed text-[#FBF9F4]/75">
          <p className="mb-5 text-[11px] uppercase tracking-[0.2em] text-[#D5BC8A]">Contact</p>
          {hotelContact.physicalAddress && <p>{hotelContact.physicalAddress}</p>}
          {hotelContact.phoneDisplay && hotelContact.phoneE164 && <p><a href={`tel:${hotelContact.phoneE164}`}>{hotelContact.phoneDisplay}</a></p>}
          {hotelContact.email && <p><a href={`mailto:${hotelContact.email}`}>{hotelContact.email}</a></p>}
        </address>
      </div>
      <div className="border-t border-white/15 px-6 py-5 text-center text-xs text-white/55">© {new Date().getFullYear()} Keva Hotel · Uganda</div>
    </footer>
  );
}
