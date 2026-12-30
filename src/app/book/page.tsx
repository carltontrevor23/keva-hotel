import { randomBytes } from "node:crypto";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import BookRequestForm from "@/components/booking/BookRequestForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Request a booking | Keva Hotel",
  description: "Send Keva Hotel a guest booking request for administrator review.",
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const categories = await prisma.roomCategory.findMany({
    where: { isActive: true, reportedRoomCount: { gt: 0 } },
    select: { slug: true, name: true, reportedRoomCount: true },
    orderBy: { sortOrder: "asc" },
  });
  const initialCategory = categories.some(
    ({ slug }) => slug === params.category
  )
    ? params.category!
    : categories[0]?.slug;

  return (
    <main className="min-h-[70vh] bg-[#FBF9F4]">
      <section className="bg-[#F2ECE1] px-6 pt-28 pb-16 text-center md:px-10 md:pt-32 md:pb-20">
        <p className="mb-4 text-xs uppercase tracking-[0.24em] text-[#6E572E]">
          Stay at Keva
        </p>
        <h1 className="text-4xl font-light md:text-5xl" style={{ fontFamily: "var(--font-aurelia-serif)" }}>
          Request a booking
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[#1A1A1A]/75">
          Send your preferred stay details for administrator review. This request
          does not reserve a room or confirm availability.
        </p>
      </section>

      {categories.length > 0 && initialCategory ? (
        <BookRequestForm
          categories={categories.map((category) => ({
            slug: category.slug,
            name: category.name,
            maximumRooms: category.reportedRoomCount ?? 1,
          }))}
          initialCategory={initialCategory}
          submissionToken={randomBytes(24).toString("hex")}
        />
      ) : (
        <section className="mx-auto max-w-2xl px-6 py-16 text-center">
          <h2 className="text-2xl font-light">Requests are temporarily unavailable</h2>
          <p className="mt-4 text-sm leading-relaxed text-[#5B554B]">
            Room categories are not configured for booking requests yet. Please
            contact the hotel for assistance.
          </p>
          <Link
            href="/contact"
            className="mt-7 inline-flex min-h-12 items-center border border-[#1A1A1A] px-6 text-xs uppercase tracking-[0.16em]"
          >
            Contact Keva Hotel
          </Link>
        </section>
      )}
    </main>
  );
}
