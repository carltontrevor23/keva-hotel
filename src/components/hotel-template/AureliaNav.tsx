"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { hotelContact } from "@/lib/hotel-contact";

const links = [
  { label: "Rooms", href: "/rooms" },
  { label: "Services", href: "/#services" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
];

export default function AureliaNav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#E7E1D6] bg-[#FBF9F4]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between px-6 md:px-10">
        <Link href="/" aria-label="Keva Hotel home" className="flex h-20 w-[5.5rem] items-center">
          <Image src="/images/keva-logo.jpeg" alt="Keva Hotel" width={104} height={104} priority className="h-[4.5rem] w-[4.5rem] object-contain" />
        </Link>
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Main navigation">
          {links.map((item) => <Link key={item.href} href={item.href} className="text-xs uppercase tracking-[0.16em] text-[#1A1A1A] hover:text-[#6E572E]">{item.label}</Link>)}
        </nav>
        <div className="flex items-center gap-4">
          <a href={`tel:${hotelContact.phoneE164}`} className="hidden min-h-11 items-center text-xs tracking-wide text-[#1A1A1A] hover:text-[#6E572E] md:inline-flex">{hotelContact.phoneDisplay}</a>
          <Link href="/book" className="hidden border border-[#1A1A1A] px-5 py-3 text-xs uppercase tracking-[0.16em] text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white sm:inline-flex">Request dates</Link>
          <button type="button" onClick={() => setMobileOpen((open) => !open)} className="inline-flex h-11 w-11 items-center justify-center text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] lg:hidden" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen}>
            <span className="block space-y-1.5"><span className="block h-px w-6 bg-current" /><span className="block h-px w-6 bg-current" /><span className="block h-px w-6 bg-current" /></span>
          </button>
        </div>
      </div>
      {mobileOpen && <nav className="border-t border-[#E7E1D6] bg-[#FBF9F4] px-6 py-5 lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto flex max-w-[1280px] flex-col">
          {links.map((item) => <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className="border-b border-[#E7E1D6] py-3 text-sm uppercase tracking-[0.14em]">{item.label}</Link>)}
          <a href={`tel:${hotelContact.phoneE164}`} onClick={() => setMobileOpen(false)} className="mt-4 border border-[#1A1A1A] px-6 py-4 text-center text-xs uppercase tracking-[0.16em]">Call {hotelContact.phoneDisplay}</a>
          <a href={`mailto:${hotelContact.email}`} onClick={() => setMobileOpen(false)} className="mt-2 border border-[#E7E1D6] px-6 py-4 text-center text-xs uppercase tracking-[0.16em]">Email Keva Hotel</a>
          <Link href="/book" onClick={() => setMobileOpen(false)} className="mt-2 bg-[#1A1A1A] px-6 py-4 text-center text-xs uppercase tracking-[0.16em] text-white">Request dates</Link>
        </div>
      </nav>}
    </header>
  );
}
