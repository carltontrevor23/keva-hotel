import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

const publicRoomCategorySelect = {
  slug: true,
  name: true,
  shortDescription: true,
  description: true,
  imageUrl: true,
  bedConfiguration: true,
  reportedRoomCount: true,
  displayRateMinUgx: true,
  displayRateMaxUgx: true,
  amenities: {
    where: { amenity: { isActive: true } },
    orderBy: { sortOrder: "asc" },
    select: { amenity: { select: { name: true } } },
  },
} satisfies Prisma.RoomCategorySelect;

/** Confirmed public facts used only where the existing catalogue has no row. */
const confirmedRoomFacts = [
  {
    slug: "standard",
    name: "Standard",
    reportedRoomCount: 8,
    minimumNightlyRateUgx: 100_000,
    maximumNightlyRateUgx: 120_000,
    bedConfiguration: "5x6",
    isLarger: false,
  },
  {
    slug: "deluxe",
    name: "Deluxe",
    reportedRoomCount: 4,
    minimumNightlyRateUgx: 120_000,
    maximumNightlyRateUgx: 150_000,
    bedConfiguration: "6x6",
    isLarger: true,
  },
] as const;

export type PublicRoomCategory = {
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  bedConfiguration: string;
  isLarger: boolean;
  reportedRoomCount: number;
  minimumNightlyRateUgx: number;
  maximumNightlyRateUgx: number;
  amenities: string[];
};

export type PublicRoomCatalogue = {
  categories: PublicRoomCategory[];
  databaseCatalogueAvailable: boolean;
};

type CatalogueReader = Pick<typeof prisma, "roomCategory">;
type CatalogueRow = Prisma.RoomCategoryGetPayload<{
  select: typeof publicRoomCategorySelect;
}>;

/**
 * Reads descriptive catalogue data from PostgreSQL. The project has no seed
 * rows yet, so confirmed display facts remain available as a fallback. This
 * does not imply that physical inventory, rates or occupancy are configured.
 */
export async function getPublicRoomCatalogue(
  reader: CatalogueReader = prisma
): Promise<PublicRoomCatalogue> {
  let rows: CatalogueRow[] = [];
  let databaseCatalogueAvailable = true;

  try {
    rows = await reader.roomCategory.findMany({
      where: { isActive: true, slug: { in: ["standard", "deluxe"] } },
      select: publicRoomCategorySelect,
      orderBy: { sortOrder: "asc" },
    });
  } catch {
    databaseCatalogueAvailable = false;
  }

  const categories = confirmedRoomFacts.map((facts) => {
    const row = rows.find((candidate) => candidate.slug === facts.slug);
    const description = row?.shortDescription?.trim() || row?.description?.trim();

    return {
      ...facts,
      reportedRoomCount: row?.reportedRoomCount ?? facts.reportedRoomCount,
      minimumNightlyRateUgx:
        row?.displayRateMinUgx ?? facts.minimumNightlyRateUgx,
      maximumNightlyRateUgx:
        row?.displayRateMaxUgx ?? facts.maximumNightlyRateUgx,
      bedConfiguration: row?.bedConfiguration?.trim() || facts.bedConfiguration,
      description: description || null,
      imageUrl: row?.imageUrl?.trim() || null,
      amenities: row?.amenities.map(({ amenity }) => amenity.name) ?? [],
    };
  });

  return { categories, databaseCatalogueAvailable };
}
