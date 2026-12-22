import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/hotel-template/PageHero";
import ParallaxImage from "@/components/hotel-template/ParallaxImage";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;
const IMG = "/images";

export const metadata: Metadata = {
  title: "Offers — Aurelia",
  description: "Curated stays — romance, the long escape, and a spa retreat.",
};

const offers = [
  {
    name: "The Romance",
    img: "offer-romance",
    nights: "2 nights",
    desc: "A sea-view suite, a private candlelit dinner on the terrace, and a sunset bottle waiting on arrival.",
    includes: ["Sea View Suite", "Private terrace dinner", "Champagne on arrival", "Late checkout"],
    rate: "from €1,490",
  },
  {
    name: "The Long Escape",
    img: "offer-longstay",
    nights: "7 nights",
    desc: "Stay a week, pay for five. The coast unhurried — daily breakfast, one spa ritual, and a day at sea.",
    includes: ["7 nights for the price of 5", "Daily breakfast", "One spa treatment", "A half-day on the water"],
    rate: "from €2,950",
  },
  {
    name: "The Spa Retreat",
    img: "offer-spa",
    nights: "3 nights",
    desc: "Three nights of stillness — a treatment a day, garden breakfasts, and nowhere you need to be.",
    includes: ["Garden Room", "Daily spa treatment", "Garden breakfast", "Pool & sea access"],
    rate: "from €1,180",
  },
];

export default function OffersPage() {
  return (
    <>
      <PageHero img={`${IMG}/offer-romance.jpg`} eyebrow="Stay longer" title="Offers" />

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 py-20 md:py-28">
        <div className="grid lg:grid-cols-3 gap-8">
          {offers.map((o) => (
            <div key={o.name} className="flex flex-col border border-[#E7E1D6] bg-white">
              <ParallaxImage src={`${IMG}/${o.img}.jpg`} alt={o.name} className="aspect-[3/2]" range={40} />
              <div className="p-8 flex flex-col flex-1">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#A8884F] mb-3">
                  {o.nights}
                </p>
                <h2 className="text-2xl font-light mb-4" style={serif}>
                  {o.name}
                </h2>
                <p className="text-[#1A1A1A]/70 leading-relaxed mb-6">{o.desc}</p>
                <ul className="space-y-2 mb-8">
                  {o.includes.map((f) => (
                    <li key={f} className="text-sm flex items-start gap-2">
                      <span className="text-[#A8884F] mt-0.5">&#10003;</span> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-between">
                  <span className="text-[#A8884F] text-sm uppercase tracking-[0.14em]">
                    {o.rate}
                  </span>
                  <Link
                    href="/#book"
                    className="text-xs uppercase tracking-[0.18em] border border-[#1A1A1A] px-6 py-3 hover:bg-[#1A1A1A] hover:text-[#FBF9F4] transition-colors"
                  >
                    Book
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
