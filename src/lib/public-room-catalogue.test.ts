import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { getPublicRoomCatalogue } from "@/lib/public-room-catalogue";

describe("getPublicRoomCatalogue", () => {
  it("returns confirmed public categories when the database catalogue is empty", async () => {
    const reader = {
      roomCategory: { findMany: vi.fn().mockResolvedValue([]) },
    };

    const result = await getPublicRoomCatalogue(reader as never);

    expect(result.databaseCatalogueAvailable).toBe(true);
    expect(
      result.categories.map(({ slug, reportedRoomCount }) => [slug, reportedRoomCount])
    ).toEqual([
      ["standard", 8],
      ["deluxe", 4],
    ]);
    expect(result.categories[0]?.minimumNightlyRateUgx).toBe(100_000);
    expect(result.categories[0]?.maximumNightlyRateUgx).toBe(120_000);
    expect(result.categories[1]?.minimumNightlyRateUgx).toBe(120_000);
    expect(result.categories[1]?.maximumNightlyRateUgx).toBe(150_000);
    expect(
      result.categories.every(
        ({ description, imageUrl, amenities }) =>
          description === null && imageUrl === null && amenities.length === 0
      )
    ).toBe(true);
  });

  it("uses database descriptions, images and category-linked amenities when present", async () => {
    const reader = {
      roomCategory: {
        findMany: vi.fn().mockResolvedValue([
          {
            slug: "standard",
            name: "Standard Room",
            shortDescription: "Self-contained Standard room.",
            description: "Long description.",
            imageUrl: "/rooms/standard.jpg",
            bedConfiguration: null,
            amenities: [{ amenity: { name: "Air conditioning" } }],
          },
        ]),
      },
    };

    const result = await getPublicRoomCatalogue(reader as never);

    expect(result.categories[0]).toMatchObject({
      name: "Standard",
      description: "Self-contained Standard room.",
      imageUrl: "/rooms/standard.jpg",
      amenities: ["Air conditioning"],
    });
  });

  it("falls back to confirmed facts when PostgreSQL is unavailable", async () => {
    const reader = {
      roomCategory: { findMany: vi.fn().mockRejectedValue(new Error("offline")) },
    };

    const result = await getPublicRoomCatalogue(reader as never);

    expect(result.databaseCatalogueAvailable).toBe(false);
    expect(result.categories).toHaveLength(2);
    expect(result.categories[1]).toMatchObject({
      name: "Deluxe",
      bedConfiguration: "6x6",
      isLarger: true,
    });
  });
});
