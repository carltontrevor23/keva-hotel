import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Gallery | Keva Hotel",
  description: "Guest room and interior photographs from Keva Hotel.",
};

const collections = [
  {
    title: "Guest rooms",
    description: "Room views and details.",
    photos: [
      { src: "/images/keva-bed.webp", alt: "Made bed with a wooden headboard, framed artwork and curtains beside the window" },
      { src: "/images/keva-bed-1.webp", alt: "Front view of a made bed with wooden headboard, framed artwork and wall lights" },
      { src: "/images/keva-bedside-1.webp", alt: "Guest room with a made bed, wooden headboard, bedside table and round table" },
    ],
  },
  {
    title: "Room seating",
    description: "Tables and chairs inside the rooms.",
    photos: [
      { src: "/images/keva-coffee-table.webp", alt: "Round table and chairs in a guest room, with a water bottle and small plant on the table" },
      { src: "/images/keva-coffee-table-1.webp", alt: "Two chairs and a round table beside a guest room window with sheer curtains" },
    ],
  },
  {
    title: "Interior detail",
    description: "A stair landing with a potted plant, framed artwork and metal railing.",
    photos: [
      { src: "/images/keva-corridor.webp", alt: "Stair landing with a potted plant, framed wall art, tiled floor and metal railing" },
    ],
  },
];

export default function GalleryPage() {
  return (
    <main className="bg-[#FBF9F4]">
      <section className="bg-[#F2ECE1] px-6 pb-14 pt-32 text-center md:px-10 md:pb-20">
        <p className="mb-4 text-xs uppercase tracking-[0.22em] text-[#6E572E]">Keva Hotel · Uganda</p>
        <h1 className="text-4xl font-light md:text-6xl" style={{ fontFamily: "var(--font-aurelia-serif)" }}>Gallery</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#1A1A1A]/75">A selection of guest room and interior photographs.</p>
      </section>
      <div className="mx-auto max-w-[1280px] space-y-16 px-6 py-14 md:px-10 md:py-20">
        {collections.map((collection) => (
          <section key={collection.title} aria-labelledby={`gallery-${collection.title.toLowerCase().replaceAll(" ", "-")}`}>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[#E7E1D6] pb-4">
              <h2 id={`gallery-${collection.title.toLowerCase().replaceAll(" ", "-")}`} className="text-2xl font-light md:text-3xl" style={{ fontFamily: "var(--font-aurelia-serif)" }}>{collection.title}</h2>
              <p className="text-sm text-[#5B554B]">{collection.description}</p>
            </div>
            <div className={`grid gap-4 ${collection.photos.length === 1 ? "max-w-md" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
              {collection.photos.map((photo) => (
                <figure key={photo.src} className="relative aspect-[3/4] overflow-hidden bg-[#F2ECE1]">
                  <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                </figure>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
