import type { Metadata } from "next";
import PageHero from "@/components/hotel-template/PageHero";
import ParallaxImage from "@/components/hotel-template/ParallaxImage";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;
const IMG = "/images";

export const metadata: Metadata = {
  title: "Weddings — Aurelia",
  description:
    "Cliffside ceremonies and candlelit receptions above the Mediterranean.",
};

export default function WeddingsPage() {
  return (
    <>
      <PageHero img={`${IMG}/wedding-ceremony.jpg`} eyebrow="Celebrate" title="Weddings" />

      <section className="max-w-[760px] mx-auto px-6 md:px-10 py-20 md:py-28 text-center">
        <p className="font-light text-2xl md:text-4xl leading-[1.3]" style={serif}>
          A vow exchanged on the edge of the cliff, the sea behind you, and a dinner
          that drifts long into the night.
        </p>
      </section>

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 pb-8">
        <div className="grid md:grid-cols-2 gap-4 md:gap-6">
          <ParallaxImage src={`${IMG}/wedding-ceremony.jpg`} alt="Cliffside ceremony" className="aspect-[3/2]" range={45} />
          <ParallaxImage src={`${IMG}/wedding-reception.jpg`} alt="Candlelit reception" className="aspect-[3/2]" range={45} />
        </div>
      </section>

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 py-16 md:py-24">
        <div className="grid md:grid-cols-3 gap-10">
          {[
            { t: "The ceremony", d: "A cliffside terrace dressed in white and ivory, for up to 120 guests at golden hour." },
            { t: "The celebration", d: "A seated dinner under the stars, our seasonal menu, and a cellar to match the occasion." },
            { t: "The stay", d: "A full buyout of all 44 rooms, so the people you love wake up where you married." },
          ].map((b) => (
            <div key={b.t} className="border-t border-[#1A1A1A]/15 pt-6">
              <h3 className="text-2xl font-light mb-3" style={serif}>{b.t}</h3>
              <p className="text-[#1A1A1A]/70 leading-relaxed">{b.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-[#E7E1D6] py-20 md:py-28 text-center px-6">
        <p className="font-light text-2xl md:text-3xl mb-10 max-w-2xl mx-auto" style={serif}>
          Let&apos;s plan your day.
        </p>
        <a
          href="/contact"
          className="inline-block text-xs uppercase tracking-[0.2em] border border-[#1A1A1A] px-8 py-4 hover:bg-[#1A1A1A] hover:text-[#FBF9F4] transition-colors"
        >
          Enquire about weddings
        </a>
      </section>
    </>
  );
}
