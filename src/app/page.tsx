import Link from "next/link";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;

export default function HomePage() {
  return (
    <>
      <section className="flex min-h-[70vh] items-center bg-[#1A1A1A] px-6 py-32 text-[#FBF9F4] md:px-10">
        <div className="mx-auto w-full max-w-[1100px]">
          <p className="mb-6 text-xs uppercase tracking-[0.28em] text-[#D5BC8A]">Uganda</p>
          <h1 className="max-w-3xl text-5xl font-light leading-tight md:text-7xl" style={serif}>Welcome to Keva Hotel</h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-[#FBF9F4]/75">Overnight and longer stays, with breakfast and Wi-Fi reported among the hotel’s services.</p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link href="/rooms" className="border border-[#FBF9F4] px-7 py-4 text-xs uppercase tracking-[0.16em] hover:bg-[#FBF9F4] hover:text-[#1A1A1A]">Explore rooms</Link>
            <Link href="/book" className="bg-[#A8884F] px-7 py-4 text-xs uppercase tracking-[0.16em] text-white hover:bg-[#8F713D]">Request a booking</Link>
          </div>
        </div>
      </section>
      <section className="bg-[#F2ECE1] px-6 py-20 md:px-10 md:py-28">
        <div className="mx-auto grid max-w-[1100px] gap-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="mb-4 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Accommodation</p>
            <h2 className="text-4xl font-light md:text-5xl" style={serif}>Two room categories</h2>
            <p className="mt-5 max-w-2xl leading-relaxed text-[#1A1A1A]/75">Keva Hotel has 8 Standard rooms and 4 Deluxe rooms. Both categories are self-contained and accommodate up to two guests. Indicative nightly ranges are listed in the room catalogue.</p>
          </div>
          <Link href="/rooms" className="inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]">View room details</Link>
        </div>
      </section>
      <section className="px-6 py-20 text-center md:px-10 md:py-28">
        <h2 className="text-3xl font-light md:text-5xl" style={serif}>Plan a stay at Keva Hotel</h2>
        <p className="mx-auto mt-5 max-w-xl text-[#1A1A1A]/70">Send your preferred dates and room category for review. A request does not confirm availability or reserve a room.</p>
        <Link href="/book" className="mt-8 inline-flex min-h-12 items-center bg-[#1A1A1A] px-8 text-xs uppercase tracking-[0.16em] text-white">Request dates</Link>
      </section>
    </>
  );
}
