-- CreateEnum
CREATE TYPE "AmenityCategory" AS ENUM ('ROOM', 'PROPERTY', 'WELLNESS', 'DINING', 'CONFERENCE', 'GENERAL');

-- CreateEnum
CREATE TYPE "OfferType" AS ENUM ('PACKAGE', 'SEASONAL', 'LONG_STAY', 'PROMO');

-- CreateTable
CREATE TABLE "RoomCategory" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortDescription" TEXT,
    "description" TEXT NOT NULL,
    "baseRateUgx" INTEGER NOT NULL,
    "extraGuestRateUgx" INTEGER NOT NULL DEFAULT 0,
    "maxAdults" INTEGER NOT NULL,
    "maxChildren" INTEGER NOT NULL DEFAULT 0,
    "maxOccupancy" INTEGER NOT NULL,
    "sizeSqm" INTEGER,
    "bedConfiguration" TEXT,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "floorLabel" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Amenity" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "AmenityCategory" NOT NULL DEFAULT 'GENERAL',
    "description" TEXT,
    "icon" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Amenity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomCategoryAmenity" (
    "id" TEXT NOT NULL,
    "roomCategoryId" TEXT NOT NULL,
    "amenityId" TEXT NOT NULL,
    "highlight" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoomCategoryAmenity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenceSpace" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortDescription" TEXT,
    "description" TEXT NOT NULL,
    "maxCapacity" INTEGER,
    "theaterCapacity" INTEGER,
    "banquetCapacity" INTEGER,
    "boardroomCapacity" INTEGER,
    "areaSqm" INTEGER,
    "hourlyRateUgx" INTEGER,
    "halfDayRateUgx" INTEGER,
    "fullDayRateUgx" INTEGER,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConferenceSpace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shortDescription" TEXT,
    "description" TEXT NOT NULL,
    "offerType" "OfferType" NOT NULL DEFAULT 'PACKAGE',
    "promoCode" TEXT,
    "discountPercent" INTEGER,
    "discountAmountUgx" INTEGER,
    "packagePriceUgx" INTEGER,
    "minNights" INTEGER,
    "maxNights" INTEGER,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "roomCategoryId" TEXT,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoomCategory_slug_key" ON "RoomCategory"("slug");

-- CreateIndex
CREATE INDEX "RoomCategory_isActive_sortOrder_idx" ON "RoomCategory"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Room_code_key" ON "Room"("code");

-- CreateIndex
CREATE INDEX "Room_categoryId_isActive_idx" ON "Room"("categoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Amenity_slug_key" ON "Amenity"("slug");

-- CreateIndex
CREATE INDEX "Amenity_category_isActive_sortOrder_idx" ON "Amenity"("category", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "RoomCategoryAmenity_roomCategoryId_idx" ON "RoomCategoryAmenity"("roomCategoryId");

-- CreateIndex
CREATE INDEX "RoomCategoryAmenity_amenityId_idx" ON "RoomCategoryAmenity"("amenityId");

-- CreateIndex
CREATE UNIQUE INDEX "RoomCategoryAmenity_roomCategoryId_amenityId_key" ON "RoomCategoryAmenity"("roomCategoryId", "amenityId");

-- CreateIndex
CREATE UNIQUE INDEX "ConferenceSpace_slug_key" ON "ConferenceSpace"("slug");

-- CreateIndex
CREATE INDEX "ConferenceSpace_isActive_sortOrder_idx" ON "ConferenceSpace"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_slug_key" ON "Offer"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_promoCode_key" ON "Offer"("promoCode");

-- CreateIndex
CREATE INDEX "Offer_isActive_isFeatured_idx" ON "Offer"("isActive", "isFeatured");

-- CreateIndex
CREATE INDEX "Offer_validFrom_validTo_idx" ON "Offer"("validFrom", "validTo");

-- CreateIndex
CREATE INDEX "Offer_roomCategoryId_idx" ON "Offer"("roomCategoryId");

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RoomCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomCategoryAmenity" ADD CONSTRAINT "RoomCategoryAmenity_roomCategoryId_fkey" FOREIGN KEY ("roomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomCategoryAmenity" ADD CONSTRAINT "RoomCategoryAmenity_amenityId_fkey" FOREIGN KEY ("amenityId") REFERENCES "Amenity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_roomCategoryId_fkey" FOREIGN KEY ("roomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
