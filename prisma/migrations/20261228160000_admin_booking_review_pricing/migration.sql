ALTER TYPE "BookingStatus" ADD VALUE 'REJECTED';

ALTER TABLE "BookingPriceSnapshot"
  ADD COLUMN "createdById" TEXT;

ALTER TABLE "BookingPriceSnapshot"
  ADD CONSTRAINT "BookingPriceSnapshot_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "user"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "BookingRoomAgreedPriceLine" (
  "id" TEXT NOT NULL,
  "priceSnapshotId" TEXT NOT NULL,
  "requestSequence" INTEGER NOT NULL,
  "roomCategoryName" TEXT NOT NULL,
  "nightlyRateUgx" INTEGER NOT NULL,
  "numberOfNights" INTEGER NOT NULL,
  "lineTotalUgx" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingRoomAgreedPriceLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BookingRoomAgreedPriceLine_positive_values_check"
    CHECK (
      "requestSequence" > 0
      AND "nightlyRateUgx" > 0
      AND "numberOfNights" > 0
      AND "lineTotalUgx" = "nightlyRateUgx"::BIGINT * "numberOfNights"::BIGINT
    )
);

CREATE UNIQUE INDEX "BookingRoomAgreedPriceLine_priceSnapshotId_requestSequence_key"
  ON "BookingRoomAgreedPriceLine"("priceSnapshotId", "requestSequence");
CREATE INDEX "BookingRoomAgreedPriceLine_priceSnapshotId_idx"
  ON "BookingRoomAgreedPriceLine"("priceSnapshotId");

ALTER TABLE "BookingRoomAgreedPriceLine"
  ADD CONSTRAINT "BookingRoomAgreedPriceLine_priceSnapshotId_fkey"
    FOREIGN KEY ("priceSnapshotId") REFERENCES "BookingPriceSnapshot"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
