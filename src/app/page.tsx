import Image from "next/image";
import Link from "next/link";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;

export default function HomePage() {
  return (
    <>
      <section className="bg-[#F2ECE1] px-6 pb-14 pt-24 md:px-10 md:pb-20 md:pt-28">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-[1fr_0.8fr] lg:gap-16">
          <div className="py-6 md:py-12">
            <p className="mb-5 text-xs uppercase tracking-[0.28em] text-[#6E572E]">Uganda · Keva Hotel</p>
            <h1 className="max-w-3xl text-5xl font-light leading-[1.05] md:text-7xl" style={serif}>A place to settle in.</h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-[#1A1A1A]/75">Choose from Standard and Deluxe rooms, with space for up to two guests per room.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/rooms" className="inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em] hover:bg-[#1A1A1A] hover:text-[#FBF9F4]">Explore the rooms</Link>
              <Link href="/book" className="inline-flex min-h-12 items-center bg-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em] text-[#FBF9F4] hover:bg-[#6E572E]">Request a booking</Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[520px] overflow-hidden bg-[#E7E1D6] lg:aspect-[3/4]">
            <Image src="/images/keva-bed.webp" alt="Guest room with a made bed, wooden headboard, curtains and timber ceiling" fill priority sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
          </div>
        </div>
      </section>

      <section className="px-6 py-16 md:px-10 md:py-24">
        <div className="mx-auto grid max-w-[1100px] gap-8 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="mb-4 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Accommodation</p>
            <h2 className="text-4xl font-light md:text-5xl" style={serif}>Two room categories</h2>
            <p className="mt-5 max-w-2xl leading-relaxed text-[#1A1A1A]/75">Keva Hotel has 8 Standard rooms and 4 Deluxe rooms. Each category accommodates up to two guests per room. The room page lists indicative nightly price ranges.</p>
          </div>
          <Link href="/rooms" className="inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]">View room details</Link>
        </div>
      </section>

      <section id="services" className="scroll-mt-24 bg-[#F2ECE1] px-6 py-16 md:px-10 md:py-24">
        <div className="mx-auto grid max-w-[1100px] items-center gap-9 md:grid-cols-[0.9fr_1.1fr] md:gap-14">
          <div className="relative mx-auto aspect-[3/4] w-full max-w-[520px] overflow-hidden bg-[#E7E1D6]">
            <Image src="/images/keva-coffee-table-1.webp" alt="Guest room seating with two chairs and a round table beside a curtained window" fill sizes="(max-width: 768px) 100vw, 45vw" className="object-cover" />
          </div>
          <div>
            <p className="mb-4 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Services</p>
            <h2 className="text-4xl font-light md:text-5xl" style={serif}>Choose a room for your stay.</h2>
            <p className="mt-5 max-w-xl leading-relaxed text-[#1A1A1A]/75">Wi-Fi is available to all guests. Please request access at reception. Breakfast is available for purchase separately and is not included in room rates.</p>
            <p className="mt-4 max-w-xl leading-relaxed text-[#1A1A1A]/75">Keva Hotel welcomes guests staying for longer periods. Special rates may be available for extended stays. Contact us directly to discuss your requirements and rates.</p>
            <p className="mt-4 max-w-xl leading-relaxed text-[#1A1A1A]/75">Send your preferred dates and room category; the hotel reviews each request and confirms availability and the final price.</p>
            <Link href="/rooms" className="mt-7 inline-flex min-h-11 items-center border border-[#1A1A1A] px-5 text-xs uppercase tracking-[0.14em] hover:bg-[#1A1A1A] hover:text-white">Compare room categories</Link>
          </div>
        </div>
      </section>

      <section className="px-6 py-20 text-center md:px-10 md:py-28">
        <h2 className="text-3xl font-light md:text-5xl" style={serif}>Plan a stay at Keva Hotel</h2>
        <p className="mx-auto mt-5 max-w-xl text-[#1A1A1A]/70">Send your preferred dates and room category for review. A request does not reserve a room or confirm availability.</p>
        <Link href="/book" className="mt-8 inline-flex min-h-12 items-center bg-[#1A1A1A] px-8 text-xs uppercase tracking-[0.16em] text-white">Request dates</Link>
      </section>
    </>
  );
}
