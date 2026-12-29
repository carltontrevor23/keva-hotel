-- Preserve existing catalog rows while allowing categories without a single
-- selectable base rate. Public rate bands are display-only metadata.
ALTER TABLE "RoomCategory"
  ALTER COLUMN "baseRateUgx" DROP NOT NULL,
  ADD COLUMN "reportedRoomCount" INTEGER,
  ADD COLUMN "displayRateMinUgx" INTEGER,
  ADD COLUMN "displayRateMaxUgx" INTEGER;

ALTER TABLE "RoomCategory"
  ADD CONSTRAINT "RoomCategory_reportedRoomCount_positive_check"
    CHECK ("reportedRoomCount" IS NULL OR "reportedRoomCount" > 0),
  ADD CONSTRAINT "RoomCategory_displayRateRange_check"
    CHECK (
      ("displayRateMinUgx" IS NULL AND "displayRateMaxUgx" IS NULL)
      OR (
        "displayRateMinUgx" > 0
        AND "displayRateMaxUgx" >= "displayRateMinUgx"
      )
    );

ALTER TABLE "Booking"
  ADD COLUMN "publicRequestToken" TEXT;

CREATE UNIQUE INDEX "Booking_publicRequestToken_key"
  ON "Booking"("publicRequestToken");

-- These rows contain confirmed category-level facts only. Physical Room rows
-- are intentionally not created because actual room identifiers are unknown.
INSERT INTO "RoomCategory" (
  "id", "slug", "name", "shortDescription", "description",
  "baseRateUgx", "maxAdults", "maxChildren", "maxOccupancy",
  "reportedRoomCount", "displayRateMinUgx", "displayRateMaxUgx",
  "bedConfiguration", "isActive", "sortOrder", "createdAt", "updatedAt"
) VALUES
  (
    'keva-category-standard', 'standard', 'Standard',
    'Fully self-contained accommodation.',
    'Smaller fully self-contained room with a 5x6 bed. Maximum occupancy: 2 guests.',
    NULL, 2, 2, 2, 8, 100000, 120000, '5x6', TRUE, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'keva-category-deluxe', 'deluxe', 'Deluxe',
    'Larger, fully self-contained accommodation.',
    'Larger fully self-contained room with a 6x6 bed. Maximum occupancy: 2 guests.',
    NULL, 2, 2, 2, 4, 120000, 150000, '6x6', TRUE, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  )
ON CONFLICT ("slug") DO NOTHING;
