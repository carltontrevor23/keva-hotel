CREATE TYPE "PaymentMethod" AS ENUM ('MOBILE_MONEY', 'VISA_MASTERCARD', 'CASH');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

CREATE TABLE "PaymentRecord" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "priceSnapshotId" TEXT NOT NULL,
  "amountUgx" INTEGER NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "reference" TEXT,
  "receivedAt" DATE NOT NULL,
  "internalNote" TEXT,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "recordedById" TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewReason" TEXT,
  CONSTRAINT "PaymentRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentRecord_amount_positive" CHECK ("amountUgx" > 0),
  CONSTRAINT "PaymentRecord_reference_nonblank" CHECK ("reference" IS NULL OR length(btrim("reference")) > 0),
  CONSTRAINT "PaymentRecord_method_reference_check" CHECK (
    "method" = 'CASH' OR ("reference" IS NOT NULL AND length(btrim("reference")) > 0)
  ),
  CONSTRAINT "PaymentRecord_cash_note_check" CHECK (
    "method" <> 'CASH' OR ("internalNote" IS NOT NULL AND length(btrim("internalNote")) > 0)
  ),
  CONSTRAINT "PaymentRecord_review_state_check" CHECK (
    ("status" = 'PENDING' AND "reviewedById" IS NULL AND "reviewedAt" IS NULL)
    OR ("status" IN ('VERIFIED', 'REJECTED') AND "reviewedById" IS NOT NULL AND "reviewedAt" IS NOT NULL)
  )
);

CREATE TABLE "PaymentStatusHistory" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "fromStatus" "PaymentStatus",
  "toStatus" "PaymentStatus" NOT NULL,
  "actorId" TEXT NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentStatusHistory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentStatusHistory_creation_transition_check" CHECK (
    ("fromStatus" IS NULL AND "toStatus" = 'PENDING')
    OR ("fromStatus" IS NOT NULL AND "fromStatus" = 'PENDING' AND "toStatus" IN ('VERIFIED', 'REJECTED'))
  )
);

CREATE INDEX "PaymentRecord_bookingId_receivedAt_idx" ON "PaymentRecord"("bookingId", "receivedAt");
CREATE INDEX "PaymentRecord_priceSnapshotId_idx" ON "PaymentRecord"("priceSnapshotId");
CREATE INDEX "PaymentRecord_status_receivedAt_idx" ON "PaymentRecord"("status", "receivedAt");
CREATE INDEX "PaymentRecord_recordedById_recordedAt_idx" ON "PaymentRecord"("recordedById", "recordedAt");
CREATE INDEX "PaymentRecord_reviewedById_reviewedAt_idx" ON "PaymentRecord"("reviewedById", "reviewedAt");
CREATE UNIQUE INDEX "PaymentStatusHistory_paymentId_toStatus_key" ON "PaymentStatusHistory"("paymentId", "toStatus");
CREATE INDEX "PaymentStatusHistory_paymentId_createdAt_idx" ON "PaymentStatusHistory"("paymentId", "createdAt");
CREATE INDEX "PaymentStatusHistory_actorId_createdAt_idx" ON "PaymentStatusHistory"("actorId", "createdAt");

ALTER TABLE "PaymentRecord"
  ADD CONSTRAINT "PaymentRecord_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "PaymentRecord_priceSnapshotId_bookingId_fkey"
    FOREIGN KEY ("priceSnapshotId", "bookingId") REFERENCES "BookingPriceSnapshot"("id", "bookingId") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "PaymentRecord_recordedById_fkey"
    FOREIGN KEY ("recordedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "PaymentRecord_reviewedById_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PaymentStatusHistory"
  ADD CONSTRAINT "PaymentStatusHistory_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "PaymentRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "PaymentStatusHistory_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "keva_guard_payment_record_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Payment records are append-only and cannot be deleted';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW."status" <> 'PENDING'
       OR NEW."reviewedById" IS NOT NULL
       OR NEW."reviewedAt" IS NOT NULL
       OR NEW."reviewReason" IS NOT NULL THEN
      RAISE EXCEPTION 'New payment records must begin pending and unreviewed';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "Booking"
      WHERE "id" = NEW."bookingId" AND "status" = 'CONFIRMED'
    ) THEN
      RAISE EXCEPTION 'Payments can only be recorded for confirmed bookings';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "user"
      WHERE "id" = NEW."recordedById" AND "role"::text = 'ADMIN' AND "isActive" = true
    ) THEN
      RAISE EXCEPTION 'An active administrator must record a payment';
    END IF;
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - 'status' - 'reviewedById' - 'reviewedAt' - 'reviewReason')
     <> (to_jsonb(OLD) - 'status' - 'reviewedById' - 'reviewedAt' - 'reviewReason') THEN
    RAISE EXCEPTION 'Payment facts are immutable';
  END IF;
  IF OLD."status" <> 'PENDING'
     OR NEW."status" NOT IN ('VERIFIED', 'REJECTED')
     OR NEW."status" = OLD."status"
     OR NEW."reviewedById" IS NULL
     OR NEW."reviewedAt" IS NULL THEN
    RAISE EXCEPTION 'Only a pending payment can receive one attributed review';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM "user"
    WHERE "id" = NEW."reviewedById" AND "role"::text = 'ADMIN' AND "isActive" = true
  ) THEN
    RAISE EXCEPTION 'An active administrator must review a payment';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION "keva_write_payment_status_history"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO "PaymentStatusHistory" ("id", "paymentId", "fromStatus", "toStatus", "actorId", "createdAt")
    VALUES (gen_random_uuid()::text, NEW."id", NULL, 'PENDING', NEW."recordedById", NEW."recordedAt");
  ELSE
    INSERT INTO "PaymentStatusHistory" ("id", "paymentId", "fromStatus", "toStatus", "actorId", "reason", "createdAt")
    VALUES (gen_random_uuid()::text, NEW."id", OLD."status", NEW."status", NEW."reviewedById", NEW."reviewReason", NEW."reviewedAt");
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION "keva_guard_payment_status_history_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Payment status history is append-only';
  END IF;
  IF pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'Payment status history is written by payment state transitions';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "PaymentRecord_guard_mutation"
  BEFORE INSERT OR UPDATE OR DELETE ON "PaymentRecord"
  FOR EACH ROW EXECUTE FUNCTION "keva_guard_payment_record_mutation"();
CREATE TRIGGER "PaymentRecord_write_creation_history"
  AFTER INSERT ON "PaymentRecord"
  FOR EACH ROW EXECUTE FUNCTION "keva_write_payment_status_history"();
CREATE TRIGGER "PaymentRecord_write_review_history"
  AFTER UPDATE OF "status" ON "PaymentRecord"
  FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status")
  EXECUTE FUNCTION "keva_write_payment_status_history"();
CREATE TRIGGER "PaymentStatusHistory_append_only"
  BEFORE INSERT OR UPDATE OR DELETE ON "PaymentStatusHistory"
  FOR EACH ROW EXECUTE FUNCTION "keva_guard_payment_status_history_mutation"();
