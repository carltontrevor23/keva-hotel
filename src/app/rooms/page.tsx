import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getPublicRoomCatalogue } from "@/lib/public-room-catalogue";

const serif = { fontFamily: "var(--font-aurelia-serif)" } as const;

export const metadata: Metadata = {
  title: "Rooms | Keva Hotel",
  description:
    "Explore Keva Hotel's Standard and Deluxe self-contained rooms in Uganda.",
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
      <section className="bg-[#F2ECE1] px-6 py-20 text-center md:px-10 md:py-28">
        <p className="mb-5 text-xs uppercase tracking-[0.24em] text-[#6E572E]">
          Stay at Keva
        </p>
        <h1 className="text-4xl font-light md:text-6xl" style={serif}>
          Rooms
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#1A1A1A]/75 md:text-lg">
          Choose from two self-contained room categories. Contact the hotel to
          confirm dates and the applicable rate.
        </p>
      </section>

      <section
        aria-label="Room categories"
        className="mx-auto grid max-w-[1280px] gap-8 px-6 py-16 md:px-10 md:py-24 lg:grid-cols-2"
      >
        {catalogue.categories.map((category) => (
          <article
            key={category.slug}
            className="overflow-hidden border border-[#E7E1D6] bg-[#FBF9F4]"
          >
            {category.imageUrl ? (
              <div className="relative aspect-[3/2]">
                <Image
                  src={category.imageUrl}
                  alt={`${category.name} room at Keva Hotel`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="flex aspect-[3/2] items-center justify-center bg-[#F2ECE1] text-sm uppercase tracking-[0.18em] text-[#5B554B]"
              >
                Keva Hotel · {category.name}
              </div>
            )}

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
                  Reported nightly range
                  <br />
                  <span className="font-medium text-[#1A1A1A]">
                    {ugx.format(category.minimumNightlyRateUgx)}–
                    {ugx.format(category.maximumNightlyRateUgx)}
                  </span>
                </p>
              </div>

              <p className="mt-5 leading-relaxed text-[#1A1A1A]/75">
                {category.description ||
                  "Fully self-contained accommodation. Contact the hotel for room details."}
              </p>

              <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-[#E7E1D6] py-5 text-sm">
                <div>
                  <dt className="text-[#5B554B]">Bed size</dt>
                  <dd className="mt-1 font-medium">{category.bedConfiguration}</dd>
                </div>
                <div>
                  <dt className="text-[#5B554B]">Room size</dt>
                  <dd className="mt-1 font-medium">
                    {category.isLarger ? "Larger room" : "Standard room"}
                  </dd>
                </div>
              </dl>

              {category.amenities.length > 0 ? (
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Configured facilities">
                  {category.amenities.map((amenity) => (
                    <li
                      key={amenity}
                      className="border border-[#E7E1D6] px-3 py-2 text-xs text-[#4E4A43]"
                    >
                      {amenity}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 text-sm leading-relaxed text-[#5B554B]">
                  TV, air conditioning, shower, toilet and wardrobe are reported
                  at the hotel. Availability by room category is not confirmed.
                </p>
              )}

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
      </section>

      {!catalogue.databaseCatalogueAvailable && (
        <p className="mx-auto mb-12 max-w-3xl px-6 text-center text-sm text-[#5B554B]" role="status">
          Catalogue descriptions, images and category facilities are temporarily
          unavailable. The confirmed room facts above are shown while the hotel
          catalogue connection is restored.
        </p>
      )}

      <section className="bg-[#F2ECE1] px-6 py-12 text-center md:px-10">
        <p className="mx-auto max-w-3xl text-sm leading-relaxed text-[#4E4A43]">
          Reported facilities include television, air conditioning, shower,
          toilet and wardrobe. Keva has not confirmed which facilities are
          available in each category.
        </p>
      </section>
    </main>
  );
}
