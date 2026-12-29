ALTER TYPE "RoomNightReleaseReason" ADD VALUE 'CHECKOUT';

CREATE TABLE "BookingOperationalNote" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingOperationalNote_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BookingOperationalNote_note_length_check"
    CHECK (char_length(btrim("note")) BETWEEN 1 AND 2000)
);

CREATE INDEX "BookingOperationalNote_bookingId_createdAt_idx"
  ON "BookingOperationalNote"("bookingId", "createdAt");
CREATE INDEX "BookingOperationalNote_createdById_createdAt_idx"
  ON "BookingOperationalNote"("createdById", "createdAt");

ALTER TABLE "BookingOperationalNote"
  ADD CONSTRAINT "BookingOperationalNote_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingOperationalNote"
  ADD CONSTRAINT "BookingOperationalNote_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "BookingOperationalNote_append_only"
  BEFORE UPDATE OR DELETE ON "BookingOperationalNote"
  FOR EACH ROW EXECUTE FUNCTION "keva_reject_price_fact_mutation"();
