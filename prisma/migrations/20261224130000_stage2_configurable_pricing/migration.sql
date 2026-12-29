-- AlterTable
ALTER TABLE "BookingRoomAllocation" ADD COLUMN     "bookingRoomRequestId" TEXT;

-- CreateTable
CREATE TABLE "BookingRoomRequest" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "requestNumber" INTEGER NOT NULL,
    "roomCategoryId" TEXT NOT NULL,
    "adultCount" INTEGER NOT NULL,
    "childCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingRoomRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomRate" (
    "id" TEXT NOT NULL,
    "roomCategoryId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "nightlyRateUgx" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Service" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "unitPriceUgx" INTEGER,
    "billingBasis" TEXT,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateService" (
    "roomRateId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateService_pkey" PRIMARY KEY ("roomRateId","serviceId")
);

-- CreateTable
CREATE TABLE "DiscountRule" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "ruleKind" TEXT,
    "minimumNights" INTEGER,
    "discountValue" INTEGER,
    "eligibilityData" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscountRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingPriceSnapshot" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'UGX',
    "numberOfNights" INTEGER NOT NULL,
    "roomSubtotalUgx" INTEGER NOT NULL,
    "serviceTotalUgx" INTEGER NOT NULL,
    "discountUgx" INTEGER NOT NULL DEFAULT 0,
    "grandTotalUgx" INTEGER NOT NULL,
    "calculationCode" TEXT NOT NULL,
    "calculationVersion" INTEGER NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingPriceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingRoomPriceLine" (
    "id" TEXT NOT NULL,
    "priceSnapshotId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "bookingRoomRequestId" TEXT NOT NULL,
    "allocationId" TEXT,
    "requestNumber" INTEGER NOT NULL,
    "roomCategoryId" TEXT NOT NULL,
    "roomCategoryName" TEXT NOT NULL,
    "roomCategorySlug" TEXT NOT NULL,
    "roomRateId" TEXT NOT NULL,
    "roomRateName" TEXT NOT NULL,
    "stayDate" DATE NOT NULL,
    "nightlyRateUgx" INTEGER NOT NULL,
    "lineTotalUgx" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingRoomPriceLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingPriceServiceLine" (
    "id" TEXT NOT NULL,
    "priceSnapshotId" TEXT NOT NULL,
    "serviceId" TEXT,
    "bookingRoomRequestId" TEXT,
    "serviceCode" TEXT NOT NULL,
    "serviceName" TEXT NOT NULL,
    "isIncluded" BOOLEAN NOT NULL DEFAULT false,
    "inclusionSource" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPriceUgx" INTEGER NOT NULL DEFAULT 0,
    "billingBasis" TEXT,
    "lineTotalUgx" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingPriceServiceLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingDiscountLine" (
    "id" TEXT NOT NULL,
    "priceSnapshotId" TEXT NOT NULL,
    "discountRuleId" TEXT,
    "ruleCode" TEXT NOT NULL,
    "ruleName" TEXT NOT NULL,
    "calculationDescription" TEXT NOT NULL,
    "discountAmountUgx" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingDiscountLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingRoomRequest_roomCategoryId_bookingId_idx" ON "BookingRoomRequest"("roomCategoryId", "bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomRequest_bookingId_requestNumber_key" ON "BookingRoomRequest"("bookingId", "requestNumber");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomRequest_id_bookingId_roomCategoryId_key" ON "BookingRoomRequest"("id", "bookingId", "roomCategoryId");

-- CreateIndex
CREATE INDEX "RoomRate_roomCategoryId_isActive_idx" ON "RoomRate"("roomCategoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "RoomRate_roomCategoryId_code_key" ON "RoomRate"("roomCategoryId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "RoomRate_id_roomCategoryId_key" ON "RoomRate"("id", "roomCategoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Service_code_key" ON "Service"("code");

-- CreateIndex
CREATE INDEX "Service_isActive_isOptional_idx" ON "Service"("isActive", "isOptional");

-- CreateIndex
CREATE INDEX "RateService_serviceId_idx" ON "RateService"("serviceId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscountRule_code_key" ON "DiscountRule"("code");

-- CreateIndex
CREATE INDEX "DiscountRule_isActive_idx" ON "DiscountRule"("isActive");

-- CreateIndex
CREATE INDEX "BookingPriceSnapshot_bookingId_acceptedAt_idx" ON "BookingPriceSnapshot"("bookingId", "acceptedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BookingPriceSnapshot_bookingId_version_key" ON "BookingPriceSnapshot"("bookingId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "BookingPriceSnapshot_id_bookingId_key" ON "BookingPriceSnapshot"("id", "bookingId");

-- CreateIndex
CREATE INDEX "BookingRoomPriceLine_priceSnapshotId_stayDate_idx" ON "BookingRoomPriceLine"("priceSnapshotId", "stayDate");

-- CreateIndex
CREATE INDEX "BookingRoomPriceLine_roomRateId_idx" ON "BookingRoomPriceLine"("roomRateId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomPriceLine_priceSnapshotId_bookingRoomRequestId_s_key" ON "BookingRoomPriceLine"("priceSnapshotId", "bookingRoomRequestId", "stayDate");

-- CreateIndex
CREATE INDEX "BookingPriceServiceLine_priceSnapshotId_idx" ON "BookingPriceServiceLine"("priceSnapshotId");

-- CreateIndex
CREATE INDEX "BookingPriceServiceLine_serviceId_idx" ON "BookingPriceServiceLine"("serviceId");

-- CreateIndex
CREATE INDEX "BookingDiscountLine_priceSnapshotId_idx" ON "BookingDiscountLine"("priceSnapshotId");

-- CreateIndex
CREATE INDEX "BookingDiscountLine_discountRuleId_idx" ON "BookingDiscountLine"("discountRuleId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomAllocation_id_bookingRoomRequestId_key" ON "BookingRoomAllocation"("id", "bookingRoomRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomAllocation_bookingRoomRequestId_bookingId_roomCa_key" ON "BookingRoomAllocation"("bookingRoomRequestId", "bookingId", "roomCategoryId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomAllocation_id_bookingRoomRequestId_bookingId_roo_key" ON "BookingRoomAllocation"("id", "bookingRoomRequestId", "bookingId", "roomCategoryId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomAllocation_bookingRoomRequestId_key" ON "BookingRoomAllocation"("bookingRoomRequestId");

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_bookingRoomRequestId_bookingId_roomC_fkey" FOREIGN KEY ("bookingRoomRequestId", "bookingId", "roomCategoryId") REFERENCES "BookingRoomRequest"("id", "bookingId", "roomCategoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomRequest" ADD CONSTRAINT "BookingRoomRequest_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomRequest" ADD CONSTRAINT "BookingRoomRequest_roomCategoryId_fkey" FOREIGN KEY ("roomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomRate" ADD CONSTRAINT "RoomRate_roomCategoryId_fkey" FOREIGN KEY ("roomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateService" ADD CONSTRAINT "RateService_roomRateId_fkey" FOREIGN KEY ("roomRateId") REFERENCES "RoomRate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateService" ADD CONSTRAINT "RateService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingPriceSnapshot" ADD CONSTRAINT "BookingPriceSnapshot_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomPriceLine" ADD CONSTRAINT "BookingRoomPriceLine_priceSnapshotId_bookingId_fkey" FOREIGN KEY ("priceSnapshotId", "bookingId") REFERENCES "BookingPriceSnapshot"("id", "bookingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomPriceLine" ADD CONSTRAINT "BookingRoomPriceLine_bookingRoomRequestId_bookingId_roomCa_fkey" FOREIGN KEY ("bookingRoomRequestId", "bookingId", "roomCategoryId") REFERENCES "BookingRoomRequest"("id", "bookingId", "roomCategoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomPriceLine" ADD CONSTRAINT "BookingRoomPriceLine_roomRateId_roomCategoryId_fkey" FOREIGN KEY ("roomRateId", "roomCategoryId") REFERENCES "RoomRate"("id", "roomCategoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomPriceLine" ADD CONSTRAINT "BookingRoomPriceLine_allocationId_bookingRoomRequestId_boo_fkey" FOREIGN KEY ("allocationId", "bookingRoomRequestId", "bookingId", "roomCategoryId") REFERENCES "BookingRoomAllocation"("id", "bookingRoomRequestId", "bookingId", "roomCategoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingPriceServiceLine" ADD CONSTRAINT "BookingPriceServiceLine_priceSnapshotId_fkey" FOREIGN KEY ("priceSnapshotId") REFERENCES "BookingPriceSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingPriceServiceLine" ADD CONSTRAINT "BookingPriceServiceLine_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingPriceServiceLine" ADD CONSTRAINT "BookingPriceServiceLine_bookingRoomRequestId_fkey" FOREIGN KEY ("bookingRoomRequestId") REFERENCES "BookingRoomRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingDiscountLine" ADD CONSTRAINT "BookingDiscountLine_priceSnapshotId_fkey" FOREIGN KEY ("priceSnapshotId") REFERENCES "BookingPriceSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingDiscountLine" ADD CONSTRAINT "BookingDiscountLine_discountRuleId_fkey" FOREIGN KEY ("discountRuleId") REFERENCES "DiscountRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Stage 2 amount and identity invariants
ALTER TABLE "BookingRoomRequest"
  ADD CONSTRAINT "BookingRoomRequest_requestNumber_positive" CHECK ("requestNumber" >= 1),
  ADD CONSTRAINT "BookingRoomRequest_adultCount_positive" CHECK ("adultCount" >= 1),
  ADD CONSTRAINT "BookingRoomRequest_childCount_nonnegative" CHECK ("childCount" >= 0);

ALTER TABLE "RoomRate"
  ADD CONSTRAINT "RoomRate_nightlyRateUgx_nonnegative" CHECK ("nightlyRateUgx" >= 0);

ALTER TABLE "Service"
  ADD CONSTRAINT "Service_unitPriceUgx_nonnegative" CHECK ("unitPriceUgx" IS NULL OR "unitPriceUgx" >= 0),
  ADD CONSTRAINT "Service_optional_requires_price_basis" CHECK (NOT "isOptional" OR ("unitPriceUgx" IS NOT NULL AND "billingBasis" IS NOT NULL));

ALTER TABLE "DiscountRule"
  ADD CONSTRAINT "DiscountRule_minimumNights_positive" CHECK ("minimumNights" IS NULL OR "minimumNights" > 0),
  ADD CONSTRAINT "DiscountRule_discountValue_nonnegative" CHECK ("discountValue" IS NULL OR "discountValue" >= 0),
  ADD CONSTRAINT "DiscountRule_active_requires_configuration" CHECK (NOT "isActive" OR ("ruleKind" IS NOT NULL AND "minimumNights" IS NOT NULL AND "discountValue" IS NOT NULL AND "eligibilityData" IS NOT NULL));

ALTER TABLE "BookingPriceSnapshot"
  ADD CONSTRAINT "BookingPriceSnapshot_version_positive" CHECK ("version" >= 1),
  ADD CONSTRAINT "BookingPriceSnapshot_calculationVersion_positive" CHECK ("calculationVersion" >= 1),
  ADD CONSTRAINT "BookingPriceSnapshot_numberOfNights_positive" CHECK ("numberOfNights" > 0),
  ADD CONSTRAINT "BookingPriceSnapshot_amounts_nonnegative" CHECK ("roomSubtotalUgx" >= 0 AND "serviceTotalUgx" >= 0 AND "discountUgx" >= 0 AND "grandTotalUgx" >= 0),
  ADD CONSTRAINT "BookingPriceSnapshot_total_consistent" CHECK ("grandTotalUgx" = "roomSubtotalUgx" + "serviceTotalUgx" - "discountUgx");

ALTER TABLE "BookingRoomPriceLine"
  ADD CONSTRAINT "BookingRoomPriceLine_requestNumber_positive" CHECK ("requestNumber" >= 1),
  ADD CONSTRAINT "BookingRoomPriceLine_amounts_nonnegative" CHECK ("nightlyRateUgx" >= 0 AND "lineTotalUgx" >= 0),
  ADD CONSTRAINT "BookingRoomPriceLine_total_matches_rate" CHECK ("lineTotalUgx" = "nightlyRateUgx");

ALTER TABLE "BookingPriceServiceLine"
  ADD CONSTRAINT "BookingPriceServiceLine_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "BookingPriceServiceLine_amounts_nonnegative" CHECK ("unitPriceUgx" >= 0 AND "lineTotalUgx" >= 0),
  ADD CONSTRAINT "BookingPriceServiceLine_included_zero_charge" CHECK (NOT "isIncluded" OR "lineTotalUgx" = 0);

ALTER TABLE "BookingDiscountLine"
  ADD CONSTRAINT "BookingDiscountLine_amount_nonnegative" CHECK ("discountAmountUgx" >= 0);

-- Accepted snapshots and pricing facts are append-only. Room price lines permit
-- only a one-time null-to-value allocation attachment for an existing request.
CREATE FUNCTION "keva_reject_price_fact_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Accepted price snapshots and price lines are immutable';
END;
$$;

CREATE TRIGGER "BookingPriceSnapshot_immutable"
  BEFORE UPDATE OR DELETE ON "BookingPriceSnapshot"
  FOR EACH ROW EXECUTE FUNCTION "keva_reject_price_fact_mutation"();

CREATE TRIGGER "BookingPriceServiceLine_immutable"
  BEFORE UPDATE OR DELETE ON "BookingPriceServiceLine"
  FOR EACH ROW EXECUTE FUNCTION "keva_reject_price_fact_mutation"();

CREATE TRIGGER "BookingDiscountLine_immutable"
  BEFORE UPDATE OR DELETE ON "BookingDiscountLine"
  FOR EACH ROW EXECUTE FUNCTION "keva_reject_price_fact_mutation"();

CREATE FUNCTION "keva_attach_price_line_allocation_once"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD."allocationId" IS NULL
     AND NEW."allocationId" IS NOT NULL
     AND (to_jsonb(OLD) - 'allocationId') = (to_jsonb(NEW) - 'allocationId') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Price facts are immutable; only one allocation attachment is allowed';
END;
$$;

CREATE TRIGGER "BookingRoomPriceLine_immutable_except_allocation_attachment"
  BEFORE UPDATE OR DELETE ON "BookingRoomPriceLine"
  FOR EACH ROW EXECUTE FUNCTION "keva_attach_price_line_allocation_once"();
