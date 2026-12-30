import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getPublicRoomCatalogue } from "@/lib/public-room-catalogue";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;

export const metadata: Metadata = {
  title: "Rooms | Keva Hotel",
  description:
    "Explore Standard and Deluxe room categories at Keva Hotel in Uganda.",
};

export const dynamic = "force-dynamic";

const ugx = new Intl.NumberFormat("en-UG", {
  style: "currency",
  currency: "UGX",
  maximumFractionDigits: 0,
});

export default async function RoomsPage() {
  const catalogue = await getPublicRoomCatalogue();

  return (
    <main>
      <section className="bg-[#F2ECE1] px-6 pt-28 pb-20 text-center md:px-10 md:py-28">
        <p className="mb-5 text-xs uppercase tracking-[0.24em] text-[#6E572E]">
          Stay at Keva
        </p>
        <h1 className="text-4xl font-light md:text-6xl" style={serif}>
          Rooms
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#1A1A1A]/75 md:text-lg">
          Choose from two room categories. Contact the hotel to
          confirm dates and the applicable rate.
        </p>
      </section>

      <section
        aria-label="Room categories"
        className="mx-auto max-w-[1280px] px-6 py-14 md:px-10 md:py-20"
      >
        <div className="mb-12 grid gap-4 sm:grid-cols-2">
          <figure className="relative aspect-[3/4] overflow-hidden bg-[#F2ECE1]">
            <Image src="/images/keva-bedside-1.webp" alt="Guest room with a made bed, wooden headboard, bedside table and round table" fill sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" />
          </figure>
          <figure className="relative aspect-[3/4] overflow-hidden bg-[#F2ECE1]">
            <Image src="/images/keva-coffee-table.webp" alt="Round table and chairs in a guest room, with a water bottle and small plant on the table" fill sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" />
          </figure>
        </div>
        <div className="mb-5 flex items-end justify-between gap-5">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-[#6E572E]">Room categories</p>
            <h2 className="text-3xl font-light md:text-4xl" style={serif}>Find the right room</h2>
          </div>
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
        {catalogue.categories.map((category) => (
          <article
            key={category.slug}
            className="overflow-hidden border border-[#E7E1D6] bg-[#FBF9F4]"
          >
            <div className="p-6 md:p-9">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[#6E572E]">
                    {category.reportedRoomCount} rooms
                  </p>
                  <h2 className="mt-2 text-3xl font-light md:text-4xl" style={serif}>
                    {category.name}
                  </h2>
                </div>
                <p className="text-right text-sm leading-6 text-[#4E4A43]">
                  Indicative nightly range
                  <br />
                  <span className="font-medium text-[#1A1A1A]">
                    {ugx.format(category.minimumNightlyRateUgx)}–
                    {ugx.format(category.maximumNightlyRateUgx)}
                  </span>
                </p>
              </div>

              <p className="mt-5 leading-relaxed text-[#1A1A1A]/75">
                {category.slug === "standard"
                  ? "Self-contained, with a television, air conditioning, shower, toilet and wardrobe."
                  : "More spacious than Standard, self-contained, with a television, air conditioning, shower, toilet and wardrobe."}
              </p>
              <p className="mt-3 leading-relaxed text-[#1A1A1A]/75">
                Accommodates up to two guests per room.
              </p>

              <p className="mt-5 text-xs leading-relaxed text-[#5B554B]">
                The range is indicative; it is not a selectable rate. Confirm the
                final price and availability with the hotel.
              </p>
              <Link
                href={`/book?category=${encodeURIComponent(category.slug)}`}
                className="mt-7 inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em] transition-colors hover:bg-[#1A1A1A] hover:text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6E572E]"
              >
                Request {category.name}
              </Link>
            </div>
          </article>
        ))}
        </div>
      </section>

      {!catalogue.databaseCatalogueAvailable && (
        <p className="mx-auto mb-12 max-w-3xl px-6 text-center text-sm text-[#5B554B]" role="status">
          Catalogue descriptions, images and category facilities are temporarily
          unavailable. The confirmed room facts above are shown while the hotel
          catalogue connection is restored.
        </p>
      )}

    </main>
  );
}
