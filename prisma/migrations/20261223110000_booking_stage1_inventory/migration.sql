-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('ADMIN', 'PUBLIC');

-- CreateEnum
CREATE TYPE "RoomAllocationStatus" AS ENUM ('ACTIVE', 'RELEASED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RoomNightReleaseReason" AS ENUM ('CANCELLATION', 'REALLOCATION', 'EXPIRATION', 'ADMIN_CORRECTION');

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "publicReference" TEXT NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "source" "BookingSource" NOT NULL DEFAULT 'ADMIN',
    "checkInDate" DATE NOT NULL,
    "checkOutDate" DATE NOT NULL,
    "adultCount" INTEGER NOT NULL,
    "childCount" INTEGER NOT NULL DEFAULT 0,
    "roomCount" INTEGER NOT NULL DEFAULT 1,
    "requestedRoomCategoryId" TEXT,
    "primaryGuestFirstName" TEXT NOT NULL,
    "primaryGuestLastName" TEXT NOT NULL,
    "primaryGuestEmail" TEXT NOT NULL,
    "primaryGuestPhone" TEXT NOT NULL,
    "specialRequests" TEXT,
    "cancellationReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "checkedInAt" TIMESTAMP(3),
    "checkedInById" TEXT,
    "checkedOutAt" TIMESTAMP(3),
    "checkedOutById" TEXT,
    "noShowAt" TIMESTAMP(3),
    "noShowById" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingRoomAllocation" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "roomCategoryId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "checkInDate" DATE NOT NULL,
    "checkOutDate" DATE NOT NULL,
    "adultCount" INTEGER NOT NULL,
    "childCount" INTEGER NOT NULL DEFAULT 0,
    "status" "RoomAllocationStatus" NOT NULL DEFAULT 'ACTIVE',
    "assignedById" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releasedById" TEXT,
    "releaseReason" "RoomNightReleaseReason",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingRoomAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookedRoomNight" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "roomAllocationId" TEXT NOT NULL,
    "stayDate" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "releaseReason" "RoomNightReleaseReason",
    "releasedAt" TIMESTAMP(3),
    "releasedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookedRoomNight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingStatusHistory" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "fromStatus" "BookingStatus",
    "toStatus" "BookingStatus" NOT NULL,
    "reason" TEXT,
    "actorId" TEXT,
    "correlationId" TEXT,
    "bookingVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Booking_publicReference_key" ON "Booking"("publicReference");

-- CreateIndex
CREATE INDEX "Booking_status_checkInDate_idx" ON "Booking"("status", "checkInDate");

-- CreateIndex
CREATE INDEX "Booking_checkInDate_checkOutDate_idx" ON "Booking"("checkInDate", "checkOutDate");

-- CreateIndex
CREATE INDEX "Booking_createdAt_idx" ON "Booking"("createdAt");

-- CreateIndex
CREATE INDEX "Booking_primaryGuestEmail_idx" ON "Booking"("primaryGuestEmail");

-- CreateIndex
CREATE INDEX "Booking_primaryGuestPhone_idx" ON "Booking"("primaryGuestPhone");

-- CreateIndex
CREATE INDEX "BookingRoomAllocation_bookingId_status_idx" ON "BookingRoomAllocation"("bookingId", "status");

-- CreateIndex
CREATE INDEX "BookingRoomAllocation_roomId_status_checkInDate_checkOutDat_idx" ON "BookingRoomAllocation"("roomId", "status", "checkInDate", "checkOutDate");

-- CreateIndex
CREATE INDEX "BookingRoomAllocation_roomCategoryId_status_idx" ON "BookingRoomAllocation"("roomCategoryId", "status");

-- CreateIndex
CREATE INDEX "BookingRoomAllocation_assignedById_idx" ON "BookingRoomAllocation"("assignedById");

-- CreateIndex
CREATE UNIQUE INDEX "BookingRoomAllocation_id_roomId_key" ON "BookingRoomAllocation"("id", "roomId");

-- CreateIndex
CREATE INDEX "BookedRoomNight_roomId_stayDate_isActive_idx" ON "BookedRoomNight"("roomId", "stayDate", "isActive");

-- CreateIndex
CREATE INDEX "BookedRoomNight_roomAllocationId_stayDate_idx" ON "BookedRoomNight"("roomAllocationId", "stayDate");

-- CreateIndex
CREATE INDEX "BookedRoomNight_releasedById_idx" ON "BookedRoomNight"("releasedById");

-- CreateIndex
CREATE INDEX "BookingStatusHistory_bookingId_createdAt_idx" ON "BookingStatusHistory"("bookingId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingStatusHistory_actorId_createdAt_idx" ON "BookingStatusHistory"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingStatusHistory_toStatus_createdAt_idx" ON "BookingStatusHistory"("toStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Room_id_categoryId_key" ON "Room"("id", "categoryId");

-- Stage 1 database invariants
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_checkIn_before_checkOut"
  CHECK ("checkOutDate" > "checkInDate"),
  ADD CONSTRAINT "Booking_adultCount_nonnegative"
  CHECK ("adultCount" >= 1),
  ADD CONSTRAINT "Booking_childCount_nonnegative"
  CHECK ("childCount" >= 0),
  ADD CONSTRAINT "Booking_roomCount_positive"
  CHECK ("roomCount" >= 1);

ALTER TABLE "BookingRoomAllocation"
  ADD CONSTRAINT "BookingRoomAllocation_checkIn_before_checkOut"
  CHECK ("checkOutDate" > "checkInDate"),
  ADD CONSTRAINT "BookingRoomAllocation_adultCount_nonnegative"
  CHECK ("adultCount" >= 1),
  ADD CONSTRAINT "BookingRoomAllocation_childCount_nonnegative"
  CHECK ("childCount" >= 0);

ALTER TABLE "BookedRoomNight"
  ADD CONSTRAINT "BookedRoomNight_active_release_consistency"
  CHECK (
    ("isActive" = true AND "releasedAt" IS NULL AND "releaseReason" IS NULL AND "releasedById" IS NULL)
    OR
    ("isActive" = false AND "releasedAt" IS NOT NULL)
  );

-- Database-specific active inventory uniqueness
CREATE UNIQUE INDEX "BookedRoomNight_active_room_stay_key"
ON "BookedRoomNight" ("roomId", "stayDate")
WHERE "isActive";

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_requestedRoomCategoryId_fkey" FOREIGN KEY ("requestedRoomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_checkedInById_fkey" FOREIGN KEY ("checkedInById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_checkedOutById_fkey" FOREIGN KEY ("checkedOutById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_noShowById_fkey" FOREIGN KEY ("noShowById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_roomCategoryId_fkey" FOREIGN KEY ("roomCategoryId") REFERENCES "RoomCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_roomId_roomCategoryId_fkey" FOREIGN KEY ("roomId", "roomCategoryId") REFERENCES "Room"("id", "categoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRoomAllocation" ADD CONSTRAINT "BookingRoomAllocation_releasedById_fkey" FOREIGN KEY ("releasedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookedRoomNight" ADD CONSTRAINT "BookedRoomNight_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookedRoomNight" ADD CONSTRAINT "BookedRoomNight_roomAllocationId_roomId_fkey" FOREIGN KEY ("roomAllocationId", "roomId") REFERENCES "BookingRoomAllocation"("id", "roomId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookedRoomNight" ADD CONSTRAINT "BookedRoomNight_releasedById_fkey" FOREIGN KEY ("releasedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingStatusHistory" ADD CONSTRAINT "BookingStatusHistory_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingStatusHistory" ADD CONSTRAINT "BookingStatusHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
