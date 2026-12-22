import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/hotel-template/PageHero";
import ParallaxImage from "@/components/hotel-template/ParallaxImage";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;
const IMG = "/images";

export const metadata: Metadata = {
  title: "Rooms & Suites — Aurelia",
  description:
    "Twenty-two rooms, suites and villas carved into the cliffside, each opening to the sea.",
};

const rooms = [
  {
    name: "Garden Room",
    img: "room-garden",
    rate: "from €420",
    size: "32 m²",
    sleeps: "2 guests",
    desc: "A serene retreat opening onto a private patio and the scent of the gardens. Cool stone, natural linen, and quiet mornings.",
    features: ["Private patio", "Garden view", "King bed", "Rain shower"],
  },
  {
    name: "Sea View Suite",
    img: "room-seaview",
    rate: "from €680",
    size: "48 m²",
    sleeps: "2–3 guests",
    desc: "A canopy bed, a wall of glass, and a balcony that hangs over the blue. The horizon is the only thing on the agenda.",
    features: ["Furnished balcony", "Full sea view", "Soaking tub", "Lounge area"],
  },
  {
    name: "Cliffside Villa",
    img: "room-villa",
    rate: "from €1,200",
    size: "85 m²",
    sleeps: "2–4 guests",
    desc: "Your own stretch of cliff: a private plunge pool, a sun terrace, and total seclusion above the water.",
    features: ["Private plunge pool", "Sun terrace", "Two rooms", "Butler service"],
  },
  {
    name: "The Penthouse",
    img: "room-penthouse",
    rate: "from €2,400",
    size: "140 m²",
    sleeps: "2–4 guests",
    desc: "The top of Aurelia. Panoramic glass on every side, a freestanding stone tub at the window, and the whole coast at your feet.",
    features: ["360° sea views", "Stone soaking tub", "Private terrace", "Full butler service"],
  },
];

export default function RoomsPage() {
  return (
    <>
      <PageHero img={`${IMG}/room-seaview.jpg`} eyebrow="Stay" title="Rooms & Suites" />

      <section className="max-w-[1280px] mx-auto px-6 md:px-10 py-20 md:py-28 text-center">
        <p className="text-[#1A1A1A]/70 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto" style={serif}>
          Twenty-two rooms, suites, and villas carved into the cliffside — each one
          opening to the sea, each one its own kind of quiet.
        </p>
      </section>

      <div className="space-y-24 md:space-y-32 pb-28">
        {rooms.map((r, i) => (
          <section key={r.name} className="max-w-[1280px] mx-auto px-6 md:px-10">
            <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
              <ParallaxImage
                src={`${IMG}/${r.img}.jpg`}
                alt={r.name}
                className={`aspect-[3/2] ${i % 2 === 1 ? "lg:order-2" : ""}`}
                range={50}
              />
              <div>
                <div className="flex items-baseline justify-between mb-5">
                  <h2 className="text-3xl md:text-4xl font-light" style={serif}>
                    {r.name}
                  </h2>
                  <span className="text-[#A8884F] text-sm uppercase tracking-[0.14em]">
                    {r.rate}
                  </span>
                </div>
                <p className="text-[#1A1A1A]/70 text-lg leading-relaxed mb-6 max-w-xl">
                  {r.desc}
                </p>
                <div className="flex gap-8 text-sm text-[#1A1A1A]/55 mb-8">
                  <span>{r.size}</span>
                  <span>{r.sleeps}</span>
                </div>
                <ul className="grid grid-cols-2 gap-y-2 gap-x-4 mb-8 max-w-md">
                  {r.features.map((f) => (
                    <li key={f} className="text-sm flex items-center gap-2">
                      <span className="text-[#A8884F]">&#10003;</span> {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/#book"
                  className="inline-block text-xs uppercase tracking-[0.2em] border border-[#1A1A1A] px-7 py-4 hover:bg-[#1A1A1A] hover:text-[#FBF9F4] transition-colors"
                >
                  Reserve this room
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
