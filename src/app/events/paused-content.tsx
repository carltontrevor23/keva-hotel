import type { Metadata } from "next";
import PageHero from "@/components/hotel-template/PageHero";
import ParallaxImage from "@/components/hotel-template/ParallaxImage";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;
const IMG = "/images";

export const metadata: Metadata = {
  title: "Events — Aurelia",
  description:
    "Private dinners, retreats, and celebrations on a cliffside terrace above the sea.",
};

const spaces = [
  { name: "The Terrace", capacity: "Up to 80 guests", note: "Open-air dining under string lights, the sea as backdrop." },
  { name: "The Cellar", capacity: "Up to 24 guests", note: "An intimate rock-cut room for private dinners and tastings." },
  { name: "Full Buyout", capacity: "Up to 44 rooms", note: "The whole property, yours — for retreats and milestone weekends." },
];

export default function EventsPage() {
  return (
    <>
      <PageHero img={`${IMG}/events-terrace.jpg`} eyebrow="Gather" title="Events" />

      <section className="max-w-[900px] mx-auto px-6 md:px-10 py-20 md:py-28 text-center">
        <h2 className="text-3xl md:text-5xl font-light leading-[1.1] mb-8" style={serif}>
          A setting that does the work for you
        </h2>
        <p className="text-[#1A1A1A]/70 text-lg leading-relaxed">
          Board offsites, milestone birthdays, intimate dinners. We host a handful of
          events a season so each one gets the whole team&apos;s attention — one menu,
          one coordinator, one unforgettable backdrop.
        </p>
      </section>

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 pb-8">
        <ParallaxImage src={`${IMG}/events-terrace.jpg`} alt="The terrace set for an evening gathering" className="aspect-[16/9]" range={60} />
      </section>

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 py-16 md:py-24">
        <div className="grid md:grid-cols-3 gap-10">
          {spaces.map((s) => (
            <div key={s.name} className="border-t border-[#1A1A1A]/15 pt-6">
              <h3 className="text-2xl font-light mb-2" style={serif}>{s.name}</h3>
              <p className="text-[#A8884F] text-sm uppercase tracking-[0.14em] mb-4">{s.capacity}</p>
              <p className="text-[#1A1A1A]/70 leading-relaxed">{s.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-[#E7E1D6] py-20 md:py-28 text-center px-6">
        <p className="font-light text-2xl md:text-3xl mb-10 max-w-2xl mx-auto" style={serif}>
          Tell us what you&apos;re planning.
        </p>
        <a
          href="/contact"
          className="inline-block text-xs uppercase tracking-[0.2em] border border-[#1A1A1A] px-8 py-4 hover:bg-[#1A1A1A] hover:text-[#FBF9F4] transition-colors"
        >
          Enquire about events
        </a>
      </section>
    </>
  );
}
