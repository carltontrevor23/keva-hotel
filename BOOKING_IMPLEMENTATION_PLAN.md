# Keva Hotel Booking Database Implementation Plan

## Purpose

This is an implementation-ready planning document for the booking database. It does not implement or authorize application code, Prisma schema changes, migrations, dependencies, seeds or database records.

The planning is consistent with [KEVA_PROJECT_CONTEXT.md](KEVA_PROJECT_CONTEXT.md) and [BOOKING_DOMAIN_DESIGN.md](BOOKING_DOMAIN_DESIGN.md).

Approved architectural decision:

- The initial implementation allocates a specific physical room at booking or confirmation time.
- Reusable guest profiles, date-effective room rates and category-only reservations are not part of the initial implementation.

## 1. Existing database review

### Existing models that remain authoritative

| Existing model | Use in booking implementation |
| --- | --- |
| `RoomCategory` | Category, occupancy limits, description and initial rate fields |
| `Room` | Physical room inventory and category relationship |
| `Offer` | Optional future discount/package source; only immutable booking snapshot values must be stored |
| `User` | Booking creator, reassignment actor, status actor, note author and auditor |
| `UserRole` | Existing `ADMIN` and `STAFF` authorization |
| `Session` | Better Auth server session |

The existing `RoomCategory.baseRateUgx` and `RoomCategory.extraGuestRateUgx` fields remain the authoritative initial source of bookable rates. No date-effective `RoomCategoryRate` model should be added in the first implementation.

### Existing constraints and relationships

- `RoomCategory.slug` is unique.
- `Room.code` is unique.
- `Room.categoryId` is required and references `RoomCategory` with `ON DELETE RESTRICT`.
- `Offer.roomCategoryId` is optional and references `RoomCategory` with `ON DELETE SET NULL`.
- `User.email` is unique.
- Existing catalog and authentication migrations are additive and must remain unchanged.
- Existing auth tables use Better Auth-compatible names and foreign keys.

### Existing fields that require coordination

- `RoomCategory.maxAdults`, `maxChildren` and `maxOccupancy` are the limits that booking validation must enforce.
- `RoomCategory.baseRateUgx` must be read server-side for the initial price snapshot.
- `RoomCategory.extraGuestRateUgx` must be read server-side for initial extra-guest calculations only if the approved policy permits extra-guest charges.
- `Room.isActive` is the only first-version room availability flag.
- `Offer.discountPercent`, `discountAmountUgx`, `packagePriceUgx`, and validity fields are proposed sources only. Resolved values must be copied into immutable booking snapshots.
- No existing model currently creates a conflict with the proposed booking models.

### Existing model changes required later

The initial plan does not require changing `RoomCategory`, `Offer`, `UserRole`, `User`, or catalog behavior except for adding Prisma relations back to booking models.

For database-enforced room/category consistency, a small change to `Room` may be required:

- Add a unique composite key for `(id, categoryId)`.
- Add `Room.allocations` and `Room.bookedRoomNights` relations.
- Add reverse relations from `RoomCategory` to allocations and room-nights only if the implementation queries them through Prisma.

This composite key supports a composite foreign key from `BookingRoomAllocation` to `Room(id, categoryId)`. It is not a second room identity; it exists to enforce that an allocation's category and physical room agree.

Existing authentication and catalog migrations must not be rewritten or reset.

## 2. Proposed initial database model overview

The initial implementation should include:

- `Booking`
- booking guest fields attached directly to `Booking`
- `BookingRoomAllocation`
- `BookedRoomNight`
- `BookingPriceSnapshot`
- `BookingRoomPriceLine`
- `BookingChargeLine`
- `PaymentObligation`
- `PaymentAttempt`
- `PaymentCollection`
- `Refund`
- `BookingStatusHistory`
- `OperationalNote`
- `AuditRecord`

Reusable `Guest`, `BookingGuest`, date-effective `RoomCategoryRate`, gateway-specific provider models and card token storage are not first-version models.

## 3. Mermaid relationship diagram

```mermaid
erDiagram
    RoomCategory ||--o{ Room : contains
    RoomCategory ||--o{ BookingRoomAllocation : "category snapshot"
    Room ||--o{ BookingRoomAllocation : "physical room"
    Room ||--o{ BookedRoomNight : "reserved nights"

    User ||--o{ Booking : "creates"
    Booking ||--o{ BookingRoomAllocation : "has"
    BookingRoomAllocation ||--o{ BookedRoomNight : "reserves"

    Booking ||--o| BookingPriceSnapshot : "has"
    BookingPriceSnapshot ||--o{ BookingRoomPriceLine : "has"
    BookingPriceSnapshot ||--o{ BookingChargeLine : "has"
    BookingRoomAllocation ||--o{ BookingRoomPriceLine : "priced room"

    Booking ||--o{ PaymentObligation : "owes"
    PaymentObligation o|--o{ PaymentAttempt : "may fund"
    PaymentAttempt o|--o| PaymentCollection : "settles"
    PaymentCollection ||--o{ Refund : "refunded by"

    Booking ||--o{ BookingStatusHistory : "history"
    Booking ||--o{ OperationalNote : "notes"
    Booking ||--o{ AuditRecord : "audit"
    User o|--o{ BookingStatusHistory : "actor"
    User o|--o{ OperationalNote : "author"
    User o|--o{ AuditRecord : "actor"
```

## 4. Enums

Add enums only if they express stable first-version states. Proposed values:

```prisma
enum BookingStatus {
  PENDING_CONFIRMATION
  CONFIRMED
  CHECKED_IN
  CHECKED_OUT
  CANCELLED
  NO_SHOW
  EXPIRED
}

enum BookingSource {
  ADMIN
  PUBLIC
}

enum RoomAllocationStatus {
  ACTIVE
  RELEASED
  CANCELLED
}

enum PaymentObligationStatus {
  OPEN
  PARTIALLY_PAID
  PAID
  VOIDED
  CANCELLED
}

enum PaymentMethod {
  MOBILE_MONEY
  CARD
  CASH
}

enum PaymentAttemptStatus {
  INITIATED
  AUTHORIZED
  PROCESSING
  SUCCEEDED
  FAILED
  CANCELLED
  EXPIRED
}

enum RefundStatus {
  INITIATED
  PROCESSING
  SUCCEEDED
  FAILED
  CANCELLED
}

enum RoomNightReleaseReason {
  CANCELLATION
  REALLOCATION
  EXPIRATION
  ADMIN_CORRECTION
}
```

Enums are not policies. Hold status, cancellation policy and refund policy remain outside enum values until confirmed.

## 5. Detailed model definitions

### `Booking`

Purpose:

- Authoritative stay record.
- Lifecycle record.
- Snapshot of primary guest details at booking time.
- Parent for allocations, prices, payments, status history, notes and audit records.

Recommended fields:

```prisma
model Booking {
  id                   String        @id @default(cuid())
  publicReference      String        @unique
  status               BookingStatus @default(PENDING_CONFIRMATION)
  source               BookingSource @default(ADMIN)
  checkInDate          DateTime      @db.Date
  checkOutDate         DateTime      @db.Date
  adultCount           Int
  childCount           Int           @default(0)
  roomCount            Int           @default(1)
  requestedRoomCategoryId String?
  primaryGuestFirstName String
  primaryGuestLastName  String
  primaryGuestEmail     String
  primaryGuestPhone     String
  specialRequests       String?
  cancellationReason    String?
  cancelledAt           DateTime?
  cancelledById         String?
  checkedInAt           DateTime?
  checkedInById         String?
  checkedOutAt          DateTime?
  checkedOutById        String?
  noShowAt              DateTime?
  noShowById            String?
  version               Int           @default(1)
  createdById           String?
  createdAt             DateTime      @default(now())
  updatedAt             DateTime      @updatedAt
}
```

Recommended relationships:

- `createdBy User?` for internal creation.
- `requestedRoomCategory RoomCategory?` for pending booking preference.
- `cancelledBy`, `checkedInBy`, `checkedOutBy`, `noShowBy` optional User relations.
- `allocations BookingRoomAllocation[]`
- `priceSnapshots BookingPriceSnapshot[]`
- `paymentObligations PaymentObligation[]`
- `statusHistory BookingStatusHistory[]`
- `operationalNotes OperationalNote[]`
- `auditRecords AuditRecord[]`

Recommended indexes:

- `@@index([status, checkInDate])`
- `@@index([checkInDate, checkOutDate])`
- `@@index([createdAt])`
- `@@index([primaryGuestEmail])`
- `@@index([primaryGuestPhone])`

Database constraints:

- public reference unique.
- `checkOutDate > checkInDate`.
- `adultCount >= 1`.
- `childCount >= 0`.
- `roomCount >= 1`.
- the product's date representation must remain a PostgreSQL `DATE`, not a timestamp.

No guest profile model is required. Guest fields are captured as a booking-time snapshot and must not be updated by staff; administrator corrections require an explicit audit entry and versioned booking change policy.

### Pending and confirmed inventory behavior

`PENDING_CONFIRMATION` bookings do not create `BookingRoomAllocation` or `BookedRoomNight` records and do not reserve physical inventory.

An administrator may create a pending booking or an immediately confirmed booking:

- A pending booking stores guest, stay and requested room-category data only. It must not reserve a room.
- At confirmation, the administrator selects or system-validates a specific physical room.
- Confirmation and inventory allocation occur in one database transaction:
  1. verify the administrator role and active booking;
  2. lock candidate rooms in a stable order;
  3. recheck active room-nights for every requested stay date;
  4. insert the physical allocation;
  5. insert all active room-night rows;
  6. set the booking status to `CONFIRMED`;
  7. append status history and audit records;
  8. commit.
- An immediately confirmed administrator-created booking performs the same allocation steps in its creation transaction.

No automatic hold-expiry scheduler or hold duration is part of this plan. Pending bookings do not reserve inventory and therefore require no automatic inventory release.

If a requested room becomes unavailable before confirmation, the transaction must leave the booking unchanged and return a typed inventory-changed result. It must not create partial allocations or room-nights, change the booking status or expose a raw database constraint error. The administrator can then select another available room or keep the booking pending.

### `BookingRoomAllocation`

Purpose:

- One row per physically assigned room.
- Holds the category and specific room for one stay.
- Allows a booking to contain multiple rooms.

Recommended fields:

```prisma
model BookingRoomAllocation {
  id             String                @id @default(cuid())
  bookingId      String
  roomCategoryId String
  roomId         String
  checkInDate    DateTime              @db.Date
  checkOutDate   DateTime              @db.Date
  adultCount     Int
  childCount     Int                   @default(0)
  status         RoomAllocationStatus  @default(ACTIVE)
  assignedById   String
  assignedAt     DateTime              @default(now())
  releasedAt     DateTime?
  releasedById   String?
  releaseReason  RoomNightReleaseReason?
  createdAt      DateTime              @default(now())
  updatedAt      DateTime              @updatedAt
}
```

Add `@@unique([id, roomId])` to `BookingRoomAllocation` so a room-night can use a composite foreign key to guarantee that its room equals the allocation's assigned room.

Recommended relationships:

- `booking Booking`
- `roomCategory RoomCategory`
- `room Room`
- `assignedBy User`
- `releasedBy User?`
- `roomNights BookedRoomNight[]`
- `priceLines BookingRoomPriceLine[]`

Recommended composite room/category consistency:

- `Room` should expose a composite unique key `@@unique([id, categoryId])`.
- `BookingRoomAllocation` should use a composite relation to Room:

```prisma
roomCategoryId String
roomId         String
roomCategory RoomCategory @relation(fields: [roomCategoryId], references: [id], onDelete: Restrict)
room         Room @relation(
  fields: [roomId, roomCategoryId],
  references: [id, categoryId],
  onDelete: Restrict
)
```

This requires the exact relation field names to be proven in a later Prisma schema implementation. The composite relation enforces category consistency in PostgreSQL for normal Prisma writes.

Recommended constraints:

- `checkOutDate > checkInDate`.
- allocation stays must match the parent booking stay or an explicitly approved different stay.
- each room has at least one adult or the adult/child policy must be confirmed.
- active allocations must not overlap for the same room.
- reassignment creates a new audit entry and releases/replaces room-night rows in the same transaction.

### `BookedRoomNight`

Purpose:

- One historical row for each physical room-night reservation.
- No active rows are deleted on cancellation or reassignment.
- The partial unique index is the database authority for active reservations.

PostgreSQL constraints:

- Composite foreign key from `BookedRoomNight(roomAllocationId, roomId)` to `BookingRoomAllocation(id, roomId)`.
- Direct foreign key from `BookedRoomNight.roomId` to `Room.id`.
- Partial unique index on active `(roomId, stayDate)`.

Application/transaction validation:

- allocation check-in/check-out must match the booking stay;
- allocation room must belong to `roomCategoryId`;
- room-night stay dates must fall within the allocation interval;
- room occupancy limits must be checked from allocation counts;
- release and reassignment must use a transaction and retain history.

Recommended fields:

```prisma
model BookedRoomNight {
  id               String                 @id @default(cuid())
  roomId           String
  roomAllocationId String
  stayDate         DateTime               @db.Date
  isActive         Boolean                @default(true)
  releaseReason    RoomNightReleaseReason?
  releasedAt       DateTime?
  releasedById     String?
  createdAt        DateTime               @default(now())
}
```

Recommended relationships:

- `room Room`
- `allocation BookingRoomAllocation @relation(fields: [roomAllocationId, roomId], references: [id, roomId], onDelete: Restrict)`
- `releasedBy User?`

Recommended indexes:

- `@@index([roomId, stayDate, isActive])`
- `@@index([roomAllocationId, stayDate])`

Required custom PostgreSQL partial unique index:

```sql
CREATE UNIQUE INDEX "BookedRoomNight_active_room_stay_key"
ON "BookedRoomNight" ("roomId", "stayDate")
WHERE "isActive";
```

This permits a released historical row to remain while preventing a second active row for the same room and date.

Prisma migration behavior:

- Add the Prisma models and ordinary indexes to `schema.prisma`.
- Add ordinary indexes as generated migration SQL.
- Add the partial unique index explicitly to the SQL migration after `CREATE TABLE "BookedRoomNight"`.
- Do not use `@@unique([roomId, stayDate])`, because that would also affect inactive historical rows.
- Prisma cannot express this partial predicate through the standard Prisma schema shape currently used by this project.
- Future migrations must preserve the partial index; do not reset or drop it without a separate schema review.
- Migration status and `prisma migrate diff` must be tested against a disposable database.

### `BookingPriceSnapshot`

Purpose:

- Immutable accepted or confirmed price snapshot.
- One authoritative total for a booking in the initial implementation.

Recommended fields:

```prisma
model BookingPriceSnapshot {
  id              String   @id @default(cuid())
  bookingId       String
  version         Int      @default(1)
  currency        String   @default("UGX")
  roomSubtotalUgx Int
  extraGuestUgx   Int      @default(0)
  discountUgx     Int      @default(0)
  chargeUgx       Int      @default(0)
  taxUgx          Int      @default(0)
  grandTotalUgx   Int
  calculationCode String
  offerId         String?
  offerCode       String?
  createdById     String?
  createdAt       DateTime @default(now())
}
```

The snapshot is immutable. Corrections require a new snapshot version and audit record; normal application APIs must not update an existing snapshot.

Recommended relationships:

- `booking Booking`
- `roomPriceLines BookingRoomPriceLine[]`
- `chargeLines BookingChargeLine[]`
- `createdBy User?`
- optional `offer Offer?`

Unique constraint:

- `@@unique([bookingId, version])`
- A separate index on `bookingId`.

Immutable snapshot creation:

- Create only after server-side availability and occupancy validation.
- Create at the accepted booking price or confirmation point.
- Recreate only for an approved, versioned administrative reprice.
- Snapshot no later than booking creation; do not wait until payment or check-in.

Do not use floating-point arithmetic. Use integer UGX in every field.

### `BookingRoomPriceLine`

Purpose:

- Preserve the nightly or stay-line breakdown and source room category.

Recommended fields:

```prisma
model BookingRoomPriceLine {
  id                   String   @id @default(cuid())
  priceSnapshotId      String
  allocationId         String
  stayDate             DateTime @db.Date
  roomCategoryId       String
  roomCategoryName     String
  roomCategorySlug     String
  roomId               String
  roomCode             String
  baseRateUgx          Int
  extraGuestUgx        Int      @default(0)
  lineTotalUgx         Int
  createdAt            DateTime @default(now())
}
```

Each allocated room-night should have a price line unless the commercial policy explicitly defines a different billing unit. `extraGuestUgx` must be `0` until extra-guest policies are confirmed.

Relationships:

- `priceSnapshot BookingPriceSnapshot`
- `allocation BookingRoomAllocation`

Indexes:

- `@@index([priceSnapshotId])`
- `@@index([allocationId, stayDate])`

Constraint:

- `baseRateUgx >= 0`
- `extraGuestUgx >= 0`
- `lineTotalUgx >= 0`

### `BookingChargeLine`

Purpose:

- Preserve confirmed discounts and charge components in the immutable price snapshot.
- It is optional for the smallest initial implementation, but should be included only if the project needs explicit discount/charge data.

Recommended fields:

```prisma
model BookingChargeLine {
  id             String   @id @default(cuid())
  priceSnapshotId String
  kind           String
  code           String?
  label          String
  amountUgx      Int
  isDiscount     Boolean  @default(false)
  createdAt      DateTime @default(now())
}
```

The initial implementation should not represent tax, levy, deposit or extra-guest rules unless those policies are confirmed. The model should accept future approved charge kinds without inventing values.

Consider a small enum instead of `String` after the stable charge taxonomy is confirmed:

```prisma
enum BookingChargeKind {
  DISCOUNT
  EXTRA_GUEST
  TAX
  LEVY
  SERVICE
  OTHER
}
```

Do not add it while there is no confirmed policy for charge kinds.

### `PaymentObligation`

Purpose:

- Store what is due from a booking.
- May represent multiple approved payment obligations or a single booking total.

Recommended fields:

```prisma
model PaymentObligation {
  id           String                   @id @default(cuid())
  bookingId    String
  description  String
  amountUgx    Int
  currency     String                   @default("UGX")
  dueAt        DateTime?
  status       PaymentObligationStatus  @default(OPEN)
  resolvedAt   DateTime?
  createdAt    DateTime                 @default(now())
  updatedAt    DateTime                 @updatedAt
}
```

Relationships:

- `booking Booking`
- `attempts PaymentAttempt[]`

Indexes:

- `@@index([bookingId, status])`
- `@@index([dueAt, status])`

Check constraint:

- `amountUgx >= 0`

The initial implementation should create obligations only when a payment policy has been approved. It can safely remain optional if no deposit or split-payment policy exists.

### `PaymentAttempt`

Purpose:

- Preserve every collection attempt.
- Support retries, partial attempts and failed collection attempts.
- Link a method and provider/cash reference to a payment obligation.

Recommended fields:

```prisma
model PaymentAttempt {
  id                 String               @id @default(cuid())
  obligationId       String
  method             PaymentMethod
  requestedAmountUgx Int
  status             PaymentAttemptStatus @default(INITIATED)
  idempotencyKey     String               @unique
  providerName       String?
  providerReference  String?
  providerEventId    String?              @unique
  failureCode        String?
  initiatedById      String?
  initiatedAt        DateTime             @default(now())
  completedAt        DateTime?
  createdAt          DateTime             @default(now())
  updatedAt          DateTime             @updatedAt
}
```

Relationships:

- `obligation PaymentObligation`
- `initiatedBy User?`
- `collection PaymentCollection?`

Indexes:

- `@@index([obligationId, status])`
- `@@index([providerName, providerReference])`

Constraints:

- `requestedAmountUgx > 0`.
- `idempotencyKey` unique.
- provider reference uniqueness is provider-specific and must be enforced by the provider/gateway integration.

Failed attempts are historical and do not change the gross obligation. Retried attempts use a new idempotency key.

### `PaymentCollection`

Purpose:

- Immutable successful settlement record.
- Avoid deriving collected balances from mutable attempt status.

Recommended fields:

```prisma
model PaymentCollection {
  id             String   @id @default(cuid())
  attemptId      String   @unique
  amountUgx      Int
  currency       String   @default("UGX")
  collectedAt    DateTime
  recordedById   String?
  providerName   String?
  providerReference String?
  createdAt      DateTime @default(now())
}
```

Relationships:

- `attempt PaymentAttempt`
- `recordedBy User?`
- `refunds Refund[]`

Constraints:

- `attemptId` is unique, allowing exactly one collection per successful attempt.
- `amountUgx > 0`.
- Collection amount must not exceed the corresponding attempt's `requestedAmountUgx`.
- A collection may be created only after its attempt reaches a successful/settled state.
- The attempt-to-collection transition and collection insert must occur in one transaction.

This row is append-only. It must not be updated after successful collection except for reconciliation corrections handled as audit records and reversal/refund rows.

### `Refund`

Purpose:

- Independent immutable refund transaction.
- Supports partial refunds.

Recommended fields:

```prisma
model Refund {
  id                  String       @id @default(cuid())
  collectionId        String
  amountUgx           Int
  status              RefundStatus @default(INITIATED)
  reason              String
  providerName        String?
  providerReference   String?
  requestedById       String?
  initiatedAt         DateTime     @default(now())
  completedAt         DateTime?
  createdAt           DateTime     @default(now())
  updatedAt           DateTime     @updatedAt
}
```

Relationships:

- `collection PaymentCollection`
- `requestedBy User?`

Indexes:

- `@@index([collectionId, status])`

Constraint:

- `amountUgx > 0`.
- No refund may exceed the original successful collection minus previous `SUCCEEDED` refund amounts.
- Enforce this in a transaction that locks or serializes the collection and aggregates successful refunds.

Concurrent payment callbacks:

- Use the attempt's `idempotencyKey` and optional provider `providerEventId` uniqueness.
- Lock or atomically upsert the payment attempt before recording a result.
- Insert the collection once through the unique `attemptId`.
- Repeated callbacks must return the existing result rather than creating duplicate collections.
- Provider events remain immutable, and raw provider payloads should not be stored in booking/payment tables.

Only `SUCCEEDED` refunds reduce net collected money. Failed and cancelled refunds do not.

## 6. Lifecycle and audit persistence

### Booking status history

`BookingStatusHistory` must record every state transition:

- booking ID;
- from status;
- to status;
- reason;
- actor ID or null for system;
- timestamp;
- correlation ID;
- immutable before/after version if needed.

No status update should occur without a history row in the same transaction.

Status transitions are those defined in [BOOKING_DOMAIN_DESIGN.md](BOOKING_DOMAIN_DESIGN.md). Staff may record check-in/check-out only. Staff may not confirm, cancel or mark no-show under the initial permission policy.

### Operational notes

Operational notes are append-only:

- booking relation;
- author User;
- author role snapshot;
- note text;
- optional category;
- created timestamp.

No update/delete API should be exposed. Corrections are new notes or audit records.

### Audit records

`AuditRecord` should cover material mutations not fully represented by status history:

- room reassignment;
- booking guest or booking detail correction;
- price reprice;
- obligation creation;
- payment attempt result reconciliation;
- collection recording;
- refund initiation/result;
- cancellation and hold changes.

Recommended fields:

```prisma
model AuditRecord {
  id            String   @id @default(cuid())
  bookingId     String?
  actorId       String?
  actorRole     UserRole?
  action        String
  entityType    String
  entityId      String
  reason        String?
  beforeJson    Json?
  afterJson     Json?
  correlationId String?
  createdAt     DateTime @default(now())
}
```

Sensitive values must not be placed in audit JSON. Store redacted identifiers and changed fields only.

Distinguish history types:

- `BookingStatusHistory`: lifecycle transitions.
- `OperationalNote`: operational observations.
- `AuditRecord`: actors, reasons and before/after entity changes.

## 7. Pricing persistence

### Initial authoritative rate source

Use:

- `RoomCategory.baseRateUgx`
- `RoomCategory.extraGuestRateUgx`

No date-effective rate table in the first implementation.

### Calculation

Server-side calculation:

```text
room subtotal = sum(active room-night base rates)
extra guest = sum only if a confirmed policy defines it
discount = sum approved snapshot discount values
charge total = sum approved snapshot charge values
tax total = zero or confirmed charge values only
grand total = room subtotal + extra guest + charge total + tax total - discount
```

Use integer arithmetic in UGX. No browser-supplied totals, discounts or room prices.

If no confirmed extra-guest or tax policy exists, store `0` and do not present a fictional rule.

### Snapshot timing

Create the initial immutable price snapshot:

- after selected rooms and stay dates pass server validation;
- after room-night allocation reservations are prepared in the same transaction;
- at booking acceptance or confirmation.

A preview calculation is transient and never inserted as an accepted snapshot.

Subsequent category or offer changes do not alter snapshots. A deliberate administrative reprice creates a new snapshot version and audit record.

### Discounts

The existing `Offer` fields may identify a discount, but resolved values must be copied into `BookingChargeLine` or `BookingPriceSnapshot`.

Do not implement package pricing or promotions until their policies are confirmed.

## 8. Payment persistence and balances

### Obligations

Create a payment obligation only when an approved business policy defines the amount due. If no split or deposit policy exists, one obligation for the immutable grand total is a safe first implementation.

### Attempts and collections

- `PaymentAttempt` records every requested collection.
- `PaymentCollection` is created only for a successful settled amount.
- A failed attempt does not create a collection.
- A retry creates a new attempt and idempotency key.
- Multiple methods can be represented over the same booking.

### Outstanding balance

```text
successful collections = sum(PaymentCollection.amountUgx)
successful refunds = sum(SUCCEEDED Refund.amountUgx)
net collected = successful collections - successful refunds
outstanding = sum(effective PaymentObligation.amountUgx) - net collected
```

Do not store an authoritative balance. Any displayed balance is a server-calculated projection.

### Partial payments

Partial payments are supported by one or more successful collections smaller than the obligation. The obligation status is maintained through server-side derived or transactionally updated state, never by a client.

### Partial refunds

Each refund links to a successful collection. Succeeded refunds subtract from net collected. The original collection remains visible.

No gateway should be integrated in the database stage.

## 9. Inventory constraints and concurrency

### Date semantics

- Store stay dates in `DateTime @db.Date`.
- Use `[checkInDate, checkOutDate)`.
- For a stay of 10–12 January, reserve only 10 January and 11 January.
- Check-out date has no room-night reservation.

### Active reservation uniqueness

Create one `BookedRoomNight` row per active room per stay date. The partial unique index is:

```sql
CREATE UNIQUE INDEX "BookedRoomNight_active_room_stay_key"
ON "BookedRoomNight" ("roomId", "stayDate")
WHERE "isActive";
```

This is a database-specific migration requirement. It permits inactive historical rows and rejects another active reservation.

### Concurrent transactions

For an immediately confirmed administrator booking or pending-to-confirmed confirmation:

1. Validate input and authorization.
2. Start a PostgreSQL transaction.
3. Read and lock candidate rooms in a stable ID order.
4. Recheck active room-nights and active allocations.
5. Insert pending/confirmed booking data as appropriate.
6. If confirmed, insert physical allocations and room-night rows.
7. Insert price snapshot and line data, if the stage is implemented.
8. Create obligations only if approved payment policy exists.
9. Append status/audit records.
10. Commit.
8. Create obligations if policy is confirmed.
9. Append status/audit records.
10. Commit.

Use `SERIALIZABLE` or row locking where it materially prevents races. The partial unique index remains the final authority.

If uniqueness is violated, return a typed inventory-changed result and re-present availability. Do not expose raw PostgreSQL constraint errors.

### Cancellation

In one transaction:

1. Validate booking status and actor permission.
2. Set `isActive=false` on all active room-nights.
3. Preserve room, allocation and booking relations.
4. Set room allocations to `RELEASED` or `CANCELLED`.
5. Set cancellation fields and status history.
6. Append audit record.
7. Leave successful and failed payment records unchanged.
8. Create refunds only through a separate authorized refund operation.

### Reassignment

In one transaction:

1. Confirm administrator permission.
2. Confirm the new room is active and in the allocation category.
3. Verify every new room-night is free.
4. Set old room-nights inactive and attach release reason/released actor.
5. Insert new active room-nights.
6. Update allocation room and category.
7. Append audit record with old/new room and reason.
8. Preserve price snapshot unless an approved reprice process creates a new version.

Staff cannot reassign rooms.

## 10. Migration sequencing

All future migrations should be additive and preserve existing catalog/auth migrations. No migration may reset, truncate or recreate existing tables.

### Stage 1: Booking and inventory foundation

Models/enums:

- `BookingStatus`
- `BookingSource`
- `RoomAllocationStatus`
- `RoomNightReleaseReason`
- `Booking`
- `BookingRoomAllocation`
- `BookedRoomNight`
- `BookingStatusHistory`

Existing files affected:

- `prisma/schema.prisma`
- a new migration directory and SQL
- `src/generated/prisma` generated client
- future server domain modules
- existing admin/staff route guards remain unchanged

Migration requirements:

- Create enums and tables.
- Add booking and room foreign keys.
- Add ordinary indexes.
- Add partial unique index.
- Add date and count checks.
- Add composite room/category foreign-key support if chosen.

Tests:

- Pending booking creates no allocation or room-night rows.
- Immediate confirmed admin booking allocates room and room-nights atomically.
- Confirmation fails safely and leaves booking and inventory unchanged when the room-night becomes unavailable.
- Migration applies to an empty disposable database.
- Migration status is up to date.
- Overlapping active room-night insert fails.
- Cancelled historical room-night can be inactive while a different/new room-night can become active.
- Reassignment uses a transaction.
- Concurrent duplicate allocations produce one success.
- Admin and staff route authorization remains intact.

Dependencies:

- Existing catalog and auth migrations.
- No payment or price tables.

Recommended first implementation stage:

- Stage 1 only. It proves the inventory and room-allocation invariant before price or payment complexity is introduced.

### Stage 2: Immutable pricing

Models/enums:

- `BookingPriceSnapshot`
- `BookingRoomPriceLine`
- optional `BookingChargeLine`
- optional enum for charge kinds

Existing files affected:

- `prisma/schema.prisma`
- migration
- future server pricing module
- booking creation transaction

Migration requirements:

- Price table FKs and unique `(bookingId, version)`.
- Price line FKs.
- Amount check constraints.
- Offer snapshot fields where approved.

Tests:

- Snapshot remains unchanged after category rate or offer update.
- Nightly line total sum equals snapshot subtotal.
- Integer UGX arithmetic.
- Reprice creates a new version.
- No snapshot is created from browser-supplied totals.

Dependencies:

- Stage 1 allocation and room-night tables.

### Stage 3: Payments

Models/enums:

- `PaymentObligationStatus`
- `PaymentMethod`
- `PaymentAttemptStatus`
- `RefundStatus`
- `PaymentObligation`
- `PaymentAttempt`
- `PaymentCollection`
- `Refund`

Existing files affected:

- `prisma/schema.prisma`
- migration
- future server payment service
- future provider reconciliation route
- admin route only

Migration requirements:

- Foreign keys, indexes and amount checks.
- Unique `idempotencyKey`.
- Collection-to-attempt unique relation.
- Refund amount constraints checked by service transaction.

Tests:

- Failed and cancelled attempts do not create collections.
- Retries use separate attempts.
- Partial collections calculate outstanding balance.
- Partial refunds reduce net collected.
- Refund cannot exceed collection minus previous succeeded refunds.
- Staff cannot mutate financial records.

Dependencies:

- Stage 1 booking.
- Stage 2 snapshot for total obligations.

### Stage 4: Operational history and audit

Models:

- `OperationalNote`
- `AuditRecord`

Existing status history:

- `BookingStatusHistory` can be included in Stage 1, while audit and operational note tables are added in Stage 4 if staged after core operations.

Existing files affected:

- `prisma/schema.prisma`
- migration
- server mutations
- admin/staff routes

Migration requirements:

- User and booking FKs.
- Append-only application permissions.
- Actor, timestamp and reason indexes.
- JSON audit fields only with PostgreSQL `JsonB` or equivalent.

Tests:

- Status change always adds history.
- Check-in/out and reassignment add audit.
- Notes cannot be updated/deleted through exposed APIs.
- Audit omits sensitive values.

Dependencies:

- Stage 1 booking.
- Existing `User` and `UserRole`.

## 11. Test strategy

Database and transaction tests should cover:

1. Migration deployment on an empty and existing disposable database.
2. Check-in before check-out.
3. Negative and zero invalid counts/amounts.
4. Room/category mismatch.
5. Occupancy exceeds category maximum.
6. Concurrent booking of the same room-night.
7. Cancellation releases inventory while preserving history.
8. Reassignment releases old room-nights and inserts new ones atomically.
9. Duplicate public references.
10. Price snapshot is unchanged after source rate changes.
11. Failed/retried payments.
12. Partial payment and partial refund calculations.
13. Refund overpayment prevention.
14. Admin-only payment and reassignment operations.
15. Staff check-in/check-out permission but no booking/financial mutation.
16. Append-only operational notes.
17. Status/audit records use actor, timestamp and reason.

Use Vitest for domain and transaction unit/integration tests. Use PostgreSQL integration tests with a separate `TEST_DATABASE_URL`. Playwright should be deferred until server mutations and UI flows exist.

## 12. Security considerations

- Every mutation remains behind Better Auth and server-side `requireAdmin()` or `requireStaff()` helpers.
- Staff must not receive booking edit, room reassignment or payment mutation operations.
- Never accept room prices, booking totals or discounts from browser input.
- Do not store card details or gateway secrets.
- Store gateway references without raw provider payloads initially.
- Validate normalized dates, counts, emails and phone values server-side.
- Use current database role/status rather than trusting session role fields.
- Add request idempotency to booking creation and payment operations.
- Restrict PII from audit JSON and operational logs.
- Keep public booking references unpredictable and separate from database IDs.
- Use typed inventory-change errors rather than database error exposure.
- Add database constraints for state data, but keep authorization in application services.

## 13. Unresolved decisions

### Approved decisions

- Physical room allocation at booking/confirmation time.
- Hotel timezone is `Africa/Kampala`.
- Administrator booking creation is permitted.
- Staff booking creation is not permitted in the initial implementation.
- Public guest checkout is deferred.
- Actual room inventory remains unconfirmed but does not block schema creation or migration testing with synthetic fixtures.
- No reusable guest profiles in the initial implementation.
- No date-effective room rates in the initial implementation.
- Existing room category base and extra guest fields are the initial rate source.
- PG room-night reservation strategy with active partial uniqueness.
- Staff cannot edit booking details, room assignments, prices or financial records.

### Safe technical defaults

- PostgreSQL `DATE` fields for hotel stay dates.
- Half-open `[checkIn, checkOut)` interval.
- Integer UGX values.
- CUID IDs and unique public references.
- PostgreSQL transactions and partial unique indexes.
- Optimistic `version` field for material booking mutations.
- Separate status history, operational notes and audit records.
- Server-calculated outstanding balances.

### Configurable or deferred policies

- hold duration and expiry behavior;
- pending versus confirmed initial status;
- cancellation deadlines and charges;
- no-show resolution policy;
- extra guest charges;
- tax, levy and service charge rules;
- deposit and prepayment rules;
- discount and package rules;
- payment gateway choice;
- refund windows and methods;
- check-in identity document requirements;
- maintenance/out-of-service room status;
- public guest booking/cancellation behavior.

### Genuine implementation blockers

Stage 1 blockers:

- No physical room inventory or room codes are required; migration testing may use synthetic fixtures.
- The implementation does not need a confirmed hold duration, payment gateway, tax, deposit, cancellation charge or extra-guest policy.
- Stage 1 may proceed when the booking lifecycle enum, physical allocation transaction and room-night partial unique index are approved.

Stage 2 blockers:

- none of Stage 1; pricing implementation additionally requires a confirmed billing unit and any extra-guest/discount/tax rules that should be stored.

Stage 3 blockers:

- payment gateway choice, cash reconciliation policy and due/partial payment policy.

Stage 4 blockers:

- operational note content policy and audit retention requirements.

## 14. Recommended first implementation stage

Implement and verify Stage 1: the core booking, physical room allocation and historical room-night inventory tables.

The first stage should exclude:

- payment tables;
- immutable pricing tables;
- public booking UI;
- gateway integration;
- reusable guest profiles;
- date-effective room rates;
- operational or dashboard workflows.

It should add only the booking state, allocations, room-night history, status history and enough audit foundation to prove that physical room inventory cannot be double booked.

## Implementation boundary

No Prisma schema or migration changes, application code, dependency changes or database data changes are authorized by this document.
