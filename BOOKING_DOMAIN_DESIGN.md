# Keva Hotel Booking Domain Design

## Purpose

This document proposes the booking domain for Keva Hotel. It is a planning document only. No application code, Prisma models, migrations, dependencies or booking records are implemented here.

The recommendations in this document distinguish between:

- **Confirmed requirements**: decisions already established by [KEVA_PROJECT_CONTEXT.md](KEVA_PROJECT_CONTEXT.md), and
- **Proposed recommendations**: technical or product choices that require implementation or stakeholder confirmation.

## Confirmed project constraints

- The primary currency is UGX.
- The stack is Next.js, React, PostgreSQL and Prisma 7.
- The existing room catalog includes `RoomCategory`, `Room`, and `Offer`.
- Room categories, physical inventory and rates are not final and must remain database-driven.
- Better Auth supplies database-backed sessions and server-side authorization.
- Existing roles are only `ADMIN` and `STAFF`.
- Public customer account registration is not required in this phase.
- Confirmed payment methods are Mobile Money, Visa/Mastercard, and Cash at the hotel.
- Staff may view relevant booking and guest information, record check-ins and check-outs, and append operational notes.
- Staff may not edit guest or booking details, room assignments, prices, or financial records.

## 1. Proposed booking workflow

### Booking creation

An eligible creator starts a booking by selecting:

- check-in date;
- check-out date;
- number of rooms;
- room category or categories;
- adult and child counts;
- primary guest and contact details;
- optional special requests; and
- preferred or proposed payment method.

A booking should receive an unpredictable, human-readable public reference. Internal IDs must not be used as public booking references.

Proposed eligibility:

- **Administrator:** may create and manage bookings.
- **Public guest:** may create guest-checkout bookings in a later implementation, subject to validation and spam/rate controls.
- **Staff:** should not create or edit booking details in the initial implementation. Staff responsibility is limited to front-desk operations.

### Initial state

Creation may produce one of two states:

- `PENDING_CONFIRMATION` for a booking awaiting internal or guest confirmation;
- `CONFIRMED` only after the booking, inventory, price, and applicable hold have all been validated.

The system should not silently skip validation and create a confirmed booking. A booking hold, if required, should have an explicit expiration timestamp.

### Proposed lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING_CONFIRMATION: Create booking
    PENDING_CONFIRMATION --> CONFIRMED: Validated and confirmed
    PENDING_CONFIRMATION --> CANCELLED: Cancel before confirmation
    PENDING_CONFIRMATION --> EXPIRED: Hold expires, if holds are used
    CONFIRMED --> CHECKED_IN: Staff or authorised operator checks in
    CONFIRMED --> CANCELLED: Administrator cancellation or eligible guest cancellation
    CONFIRMED --> NO_SHOW: Stay date passes and administrator resolves
    CHECKED_IN --> CHECKED_OUT: Staff or authorised operator completes stay
    CHECKED_OUT --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
    EXPIRED --> [*]
```

### Permitted transitions

| Transition | Administrator | Staff | Future public guest |
| --- | --- | --- | --- |
| Create booking | Allowed | Proposed: denied by default | Guest checkout may be allowed |
| `PENDING_CONFIRMATION` to `CONFIRMED` | Allowed | Denied | Possibly no direct transition |
| `CONFIRMED` to `CANCELLED` | Allowed | Denied; staff may initiate an escalation only | Allowed only under a confirmed future cancellation policy |
| `CONFIRMED` to `CHECKED_IN` | Allowed | Allowed | Denied |
| `CHECKED_IN` to `CHECKED_OUT` | Allowed | Allowed | Denied |
| `CONFIRMED` to `NO_SHOW` | Allowed | Proposed: denied; staff should escalate | Denied |
| `PENDING_CONFIRMATION` to `EXPIRED` | System action | None | System action |

Each transition must be an explicit server-side operation. The UI must not implement these transitions only through hidden buttons or client state.

## 2. Guest information

### Booking-time primary guest

Collect only information needed to identify and communicate with the guest:

- first and last name;
- email address;
- phone number;
- number of adults;
- number of children;
- optional special requests;
- optional consent flags required by the implemented terms or communications workflow; and
- optional marketing consent only as a separate, opt-in field.

Do not collect a passport or national identification number during booking unless Keva Hotel confirms this is required by its operational or legal process.

### Additional guests

The initial implementation should not introduce reusable guest profiles or a guest-to-booking join model.

Preserve the guest details supplied for a stay directly on the booking or on a small booking snapshot:

- primary guest name;
- primary guest email and phone;
- adult and child counts;
- special requests; and
- optional additional guest names only when the hotel confirms they are operationally required.

This keeps the booking's guest details as the record of what was known at reservation time and avoids identity merging, deduplication and profile ownership problems. Reusable `Guest` and `BookingGuest` models are future enhancements.

Avoid collecting unrelated government, financial or family details.

### Check-in information

Information required at check-in should be a separate operational capture:

- identity document type;
- identity document number;
- nationality or residence information only if legally or operationally required;
- document verification status;
- whether the information was provided by the guest;
- capture or verification timestamp;
- optional checked-in vehicle or local contact details only if hotel policy requires them.

Identity data is sensitive. The initial design should require confirmation of legal basis and retention before storing raw document numbers. If sensitive storage is confirmed later, use access-controlled fields or an encrypted/sealed integration rather than ordinary dashboard text.

### Contact and communication

Store normalized email and phone values. Use separate fields for:

- primary phone;
- alternative phone only if supplied;
- preferred communication channel only if operationally useful.

Do not automatically require home address or an emergency contact unless a future business decision establishes that need.

## 3. Availability and room allocation

### Date convention

Use hotel-local calendar dates and a half-open stay interval `[checkIn, checkOut)`. For example, check-in 2027-01-10 and check-out 2027-01-12 represents 10 and 11 January.

Availability should use Africa/Kampala calendar rules for user-facing dates. Database timestamps should use UTC for instant-based fields. Do not compare or calculate a stay using floating-point or browser timezone conversions.

### Availability check

For each requested night:

1. Start with active rooms in the selected room category.
2. Exclude rooms marked inactive or unavailable for the night.
3. Exclude rooms covered by active booking allocations.
4. Exclude confirmed hold or pending inventory reservations where holds remain valid.
5. Return category-level availability and, after validation, atomically reserve a physical room.

The displayed capacity should be database-derived. It must not use hardcoded room counts or rates.

### Multiple rooms

For the initial implementation, a physical room should be selected and allocated during booking/confirmation. A single booking can include one or more `BookingRoomAllocation` rows. Each allocation should include:

- the booking;
- the room category;
- the required physical `Room`;
- check-in and check-out dates;
- number of adults and children assigned to that room;
- and allocation status.

Category-only inventory holds are not recommended for the initial implementation because they would require a second allocation step while the physical room is already represented in the existing catalog. Deferring assignment would also make `BookedRoomNight` and overlap protection ambiguous.

### Concurrent booking prevention

Recommended defense in depth:

1. **Short-lived database transaction:** perform availability recheck, price calculation and booking/allocation creation together.
2. **Row locking:** lock relevant `Room` or category rows in a stable order and use `SERIALIZABLE` isolation or a conditional insert strategy.
3. **Database invariant:** enforce non-overlapping allocations or room-night reservations in PostgreSQL.
4. **Idempotency:** require an idempotency key for booking creation to prevent duplicate submissions/retries.
5. **Revalidation:** revalidate the price and availability immediately before confirmation.

Two suitable PostgreSQL designs are:

- a `RoomNightBooking`/`BookedRoomNight` history table with a partial unique index for active `(roomId, stayDate)` rows, or
- a `BookingRoomAllocation` table with a PostgreSQL range exclusion constraint for active allocations.

For a range-based constraint, use a date range with `[checkIn, checkOut)` semantics and a predicate exclusion on active allocations. This requires a PostgreSQL extension and is compatible with the existing PostgreSQL deployment, but it must be designed and migration-tested before implementation.

The recommended first implementation is one booked-room-night row per room per night, if the team wants simpler Prisma access and constraints:

- preserve every room-night reservation row for history;
- mark an active reservation with `isActive=true`;
- mark cancellation or reassignment releases with `isActive=false`, `releasedAt`, `releasedReason` and `releasedByUserId`;
- enforce active inventory uniqueness with a PostgreSQL partial unique index:
  `CREATE UNIQUE INDEX ... ON "BookedRoomNight" ("roomId", "stayDate") WHERE "isActive"`;
- rows created together with the booking allocation;
- separate maintenance blocks represented independently.

The database constraint, not application checking alone, is the final authority.

### Cancellations and released inventory

Cancellation must atomically:

1. validate that the current booking status permits cancellation;
2. release booked room-night rows or set the allocation inactive;
3. record the cancellation reason and actor;
4. apply the confirmed cancellation policy, when approved;
5. append a payment/refund outcome if applicable;
6. append immutable status-history and audit records.

Inventory must be released only after the transaction commits. Historical room-night rows must never be deleted. For cancellation or reassignment, update active rows to `isActive=false` and preserve their original allocation and booking relation. The transaction should insert replacement active rows for a reassignment before or within the same transaction, while the partial unique index rejects any room-night conflict.

A refund must never be inferred from a booking status alone.

### Room reassignment

An administrator may reassign a physical room only as a server-side transaction:

1. verify the new room is active and belongs to the allocation category;
2. validate that every affected room-night is free for the new room;
3. release the old active room-night rows while preserving their history;
4. insert or reactivate the new room-night rows;
5. update the allocation's physical room;
6. append a reasoned audit record and, if relevant, status/operational history.

Staff cannot perform reassignment. A reassignment must not silently alter stay dates, room count, price or guest count. If a different category or stay is required, the administrator must make that a separate approved booking change and preserve the original price snapshot unless a controlled administrative reprice is used.

### Waitlists and holds

Before implementation, stakeholder confirmation is required for hold duration and waitlist behavior. If holds are required:

- store `holdExpiresAt`;
- prohibit confirmed inventory checks from counting expired holds;
- release expired holds with a server-side scheduled task;
- prevent a hold from becoming confirmed after expiry.

No hold duration or cancellation window should be invented by this design.

## 4. Pricing

### Recommended price model

Use integers for all UGX values. Do not use floating-point arithmetic or store money as a decimal in JavaScript calculations.

Keva confirms nightly category rate bands: Standard UGX 100,000–120,000 and Deluxe UGX 120,000–150,000. `RoomCategory.baseRateUgx` can hold one current category nightly rate, but cannot represent a configurable band or rate variants tied to optional services. Stage 2 should add a small configurable rate/package catalog tied to category and optional service selections. Keep it as fallback during transition; the new catalog should be authoritative for resolved quotes, with `baseRateUgx` retained as legacy/default metadata until migrated.

For transition, `RoomCategory.baseRateUgx` may remain a fallback/default and `extraGuestRateUgx` must stay unused until extra-guest pricing is approved. Once a configurable rate catalog is introduced, it is the sole source for resolved quotes; do not read active rates from both sources.

The configurable category rate catalogue is the planned authoritative source for resolved quotes. `RoomCategory.baseRateUgx` remains a migration-compatible fallback only until the catalogue is populated and switched on; it must not be read as a parallel active source. `RoomCategory.extraGuestRateUgx` is not used in calculations unless management approves an extra-guest pricing policy. If date-effective or seasonal rates are later required, add those capabilities to the catalogue rather than activating a second rate source.

For the initial implementation, recommended entities are:

- **BookingPriceSnapshot:** immutable total and component totals for a booking.
- **BookingRoomPriceLine:** nightly or stay-level room/category price snapshot.
- **BookingChargeLine:** extra guest, service, tax or other charge snapshot.
- **Offer/discount application:** a snapshot of the offer rule and resolved discount amount.

Existing `Offer` fields may be reused or extended to identify an offer, but the resolved booking price must not depend on the mutable offer row after confirmation.

### Flexible pricing inputs

A future pricing engine should support:

- configurable nightly rate by room category, including multiple management-configured rate options within the confirmed bands;
- optional chargeable services and amenities, represented as selectable charge lines or included packages; breakfast can support either selection or inclusion once policy is confirmed;
- configurable long-stay discount rules with eligibility, threshold and calculation fields, populated only after management confirms the rule;
- date-effective rate overrides;
- additional guest charges;
- package or promotional offers;
- fixed or percentage discounts;
- VAT or local hotel levy;
- service or other applicable charges;
- minimum/maximum stay rules;
- and any approved category restrictions.

No values or percentages should be hardcoded into this design.

### Calculation

For a booking, calculate:

```text
room subtotal =
  sum of the effective nightly room-rate snapshots

extra guest charges =
  sum of approved extra-adult/extra-child charges

discount =
  validated discount snapshot

taxes and other charges =
  sum of approved, non-negative charge snapshots

booking total =
  room subtotal
  + extra guest charges
  - discount
  + taxes and other charges
```

The calculation should be authoritative on the server. Never trust a total or discount submitted by a browser.

### Historical snapshots

Create a draft price calculation for a server-side availability/pricing preview. It is not historical and may be discarded or recalculated.

Create immutable snapshot records at the point where the booking is accepted or confirmed, and again only if an administrator approves a versioned reprice. A booking price should not be silently changed by later updates to a room category, offer or future effective rate.

The snapshot must contain:

- currency;
- source room-category and room rates;
- effective dates;
- room quantities;
- discount/offer identity and resolved amount;
- extra guest charge details;
- tax/charge names and amounts;
- subtotal, discount, tax/charge total and grand total;
- and calculation version.

Price snapshot rows should not be editable through normal APIs. Corrections should create a new audit entry and, only if authorized, a new versioned snapshot or controlled administrative adjustment.

## 5. Payment approach

### Confirmed methods

- Mobile Money
- Visa/Mastercard
- Cash at the hotel

No payment gateway should be selected or integrated from this planning task.

### Payment architecture

Payment and booking lifecycles must remain independent. A booking status does not prove that an amount was collected or refunded.

Use four distinct concepts:

1. **Payment obligation:** the amount due for a booking, or an approved split within that booking.
2. **Payment attempt:** an individual collection attempt using one payment method.
3. **Payment transaction:** the successful or unsuccessful provider/actor result of an attempt.
4. **Refund:** an independent, immutable transaction that returns some or all of a prior successful collection.

The first implementation can represent obligations and attempts as first-class rows, while provider transaction details remain minimal. A separate umbrella `Payment` status aggregate is unnecessary and can become a second source of truth.

Recommended obligation fields:

- booking;
- description;
- amount due in integer UGX;
- currency;
- optional due date;
- created and resolved timestamps;
- and status such as `OPEN`, `PARTIALLY_PAID`, `PAID`, `VOIDED` or `CANCELLED`.

Recommended attempt fields:

- booking;
- optional obligation;
- payment method;
- requested amount;
- method-specific provider or cash reference;
- status;
- idempotency key;
- initiated timestamp;
- completed timestamp;
- and failure reason code.

Recommended attempt statuses:

- `INITIATED`;
- `AUTHORIZED`;
- `PROCESSING`;
- `SUCCEEDED`;
- `FAILED`;
- `CANCELLED`;
- `EXPIRED`.

Failed attempts remain historical and may be retried without reusing their provider or idempotency identity. Successful attempts are immutable collection records. A later authorization can be voided or cancelled independently of the booking.

Recommended refund fields:

- original successful attempt;
- booking;
- amount in integer UGX;
- reason;
- status;
- provider or administrator reference;
- actor or provider system;
- initiated/completed timestamps.

Recommended refund statuses are `INITIATED`, `PROCESSING`, `SUCCEEDED`, `FAILED` and `CANCELLED`. A cancelled refund did not transfer money.

### Outstanding balance

Calculate the outstanding balance from server-owned records:

```text
gross obligation = sum of open and paid obligations currently effective
successful collections = sum of successfully settled attempt/transaction amounts
successful refunds = sum of successfully completed refund amounts
net collected = successful collections - successful refunds
outstanding = gross obligation - net collected
```

Do not expose an unsigned outstanding balance as a stored source-of-truth field unless it is a non-authoritative projection. Return zero only after net collected reaches or exceeds the obligation under an approved rounding/policy rule. Partial collections and partial refunds must remain visible in their individual attempt/refund records.

### Method behavior

- **Mobile Money:** create an initiated attempt. Provider callbacks or a reconciled server operation may record success or failure. A failed attempt does not alter the gross obligation and may be retried.
- **Visa/Mastercard:** distinguish authorization from settlement. The attempt begins initiated, may become authorized, and may later succeed or fail. Webhook verification and idempotency are required at gateway integration time.
- **Cash at the hotel:** create an obligation and, at actual receipt, an administrator-recorded successful attempt/collection. Staff may view collection status but cannot modify financial records.
- **Refund:** only an administrator may initiate a refund after policy approval. It records an independent refund transaction and may succeed partially or fully.

No payment status should be changed only through client response or a browser redirect. Provider callbacks and server operations must be authoritative. Payment attempts and refunds must preserve their original request and result records.

## 6. Role-permission matrix

| Capability | Administrator | Staff | Future public guest |
| --- | --- | --- | --- |
| View booking | Full | Relevant bookings | Own booking only |
| Create booking | Allowed | Denied in the initial policy | Guest checkout may be allowed |
| Edit booking details | Allowed | Denied | Limited policy-defined changes may be considered later |
| Cancel booking | Allowed | Denied | Only policy-defined cancellation |
| Assign or change physical room | Allowed | Denied | Denied |
| Change check-in/check-out | Allowed | Denied | Possibly limited before confirmation |
| Record check-in | Allowed | Allowed | Denied |
| Record check-out | Allowed | Allowed | Denied |
| Mark no-show | Allowed | Proposed: denied | Denied |
| View guest information | Full relevant guest data | Relevant operational guest data | Own data only |
| Edit guest information | Allowed | Denied | Limited own profile flow may be considered later |
| Append operational note | Allowed | Allowed | Denied |
| Edit/delete operational note | Denied, even by administrator | Denied | Denied |
| View payment and refund records | Allowed | Denied | Own payment status only |
| Modify payment status | Allowed | Denied | Denied |
| Issue refund | Allowed | Denied | Denied |

Operational notes must be append-only. The model should store:

- booking relation;
- author user relation;
- author role snapshot;
- note text;
- created timestamp;
- and optional note category.

No update or delete operation should be exposed in normal application behavior. Corrections should create a new note or an explicit audit record.

## 7. Proposed database model

The following model names are recommendations, not implementations.

### Existing models to reuse

#### `RoomCategory`

Use for category-level capacity, occupancy and description. `baseRateUgx` is a transition fallback only and is not authoritative once the configurable rate catalogue is active. Do not use `extraGuestRateUgx` unless management approves extra-guest pricing.

#### `Room`

Use for physical room inventory. It identifies the category and active status. Operational status such as cleaning or out-of-service should be modeled separately if required rather than changing the catalog semantics.

#### `Offer`

Use for promotional or package definitions. A booking must not hold a mutable reference as its sole price source.

#### `User`

Reuse for internal actors who create, confirm, check in, check out or audit booking changes.

### Guest data in the first version

Reusable `Guest` and `BookingGuest` models are deferred.

The initial implementation should preserve guest details as supplied at booking time directly on `Booking` or in a single `BookingGuestSnapshot` record:

- primary guest name;
- normalized email;
- normalized phone;
- adult and child counts;
- optional special requests;
- and optional additional names captured by a future operational requirement.

The snapshot must remain immutable for the booking. Separate check-in identity fields may be added later behind a privacy-approved implementation. This avoids a profile deduplication, merge and consent abstraction that is not required for the first booking flow.

### `Booking`

Purpose: authoritative stay and lifecycle record.

Recommended fields:

- public unguessable reference;
- primary guest;
- check-in and check-out dates;
- adult and child counts;
- room count;
- booking status;
- booking source;
- optional hold expiry;
- creator user and/or future public identity;
- cancellation fields;
- created/updated timestamps;
- and optimistic concurrency/version field.

Relationships:

- room allocations;
- price snapshots;
- payment obligations;
- payment attempts;
- refunds;
- status history;
- operational notes;
- audit records.

Constraints:

- check-in date before check-out date;
- adult and child counts are non-negative;
- room count matches physical allocations;
- public reference is unique.

### `BookingRoomAllocation`

Purpose: associate a booking with a category and required physical room.

Recommended fields:

- booking;
- room category;
- required physical room;
- check-in/check-out dates;
- adult/child assignment;
- allocation state;
- assigned by user;
- created/updated timestamps.

Recommended constraints:

- the physical room must belong to the allocation's category;
- active allocations for the same room cannot overlap;
- occupied date interval is `[checkIn, checkOut)`;
- reassignment occurs through a transaction and creates audit/status history.

### `BookedRoomNight`

Purpose: a normalized, historical date-based inventory reservation.

Recommended fields:

- physical room;
- stay date;
- booking room allocation;
- active boolean;
- release reason;
- released timestamp;
- released-by user;
- created timestamp.

Recommended constraints:

- PostgreSQL partial unique index for active reservations:
  `CREATE UNIQUE INDEX ... ON "BookedRoomNight" ("roomId", "stayDate") WHERE "isActive"`;
- non-destructive release updates rather than row deletion;
- stay date must fall within the allocation interval;
- room/category consistency must be checked by server logic and database constraints where practical.

This table gives availability queries and concurrent room reservation straightforward, atomic uniqueness.

### `RoomCategoryRate`

Purpose: future effective date-based category rates. This model is deferred for the initial implementation.

The configurable rate catalogue is authoritative for resolved quotes. `RoomCategory.baseRateUgx` is transition metadata/fallback only, and `extraGuestRateUgx` remains unused pending an approved policy. Do not maintain two active rate sources.

Recommended fields:

- room category;
- effective date range;
- base/overnight rate in integer UGX;
- extra guest rates;
- currency;
- source metadata;
- and active/retirement timestamps.

Constraints:

- effective start is before effective end;
- no silently overlapping active rates for the same category without an explicit priority rule;
- values are non-negative.

### `BookingPriceSnapshot`

Purpose: preserve the resolved price accepted at booking/confirmation.

Recommended fields:

- booking;
- currency;
- room subtotal;
- extra guest charges;
- discount amount;
- tax/levy amount;
- other charges;
- grand total;
- calculation version;
- snapshot created timestamp;
- and optional source offer.

The snapshot should be immutable and versioned.

### `BookingRoomPriceLine`

Purpose: preserve category/night rate detail.

Recommended fields:

- price snapshot;
- room allocation;
- stay date or effective date range;
- category and room identity;
- base amount;
- extra guest amount;
- line total;
- and currency.

### `BookingChargeLine`

Purpose: preserve resolved discount, extra guest, tax, fee or service components.

Recommended fields:

- price snapshot;
- charge type;
- description/code;
- quantity;
- unit amount;
- resolved amount;
- and immutable display label.

### `PaymentObligation`

Purpose: represent an amount that is due for a booking.

Recommended fields:

- booking;
- description;
- amount in integer UGX;
- currency;
- optional due date;
- status;
- created/resolved timestamps.

### `PaymentAttempt`

Purpose: preserve an individual collection attempt, including failures and retries.

Recommended fields:

- booking;
- optional obligation;
- payment method;
- requested amount;
- provider or cash reference;
- status;
- idempotency key;
- initiated/completed timestamps;
- failure reason code;
- actor, when an administrator records a cash attempt.

Index by booking, obligation, status, provider reference and idempotency key.

### `Refund`

Purpose: preserve a refund independently of the booking and collection attempt.

Recommended fields:

- original successful `PaymentAttempt`;
- booking;
- amount;
- reason;
- status;
- provider or administrator reference;
- actor/system source;
- initiated/completed timestamps.

Index by booking, original attempt and status. Refund rows should be append-only.

### `BookingStatusHistory`

Purpose: preserve the booking lifecycle.

Recommended fields:

- booking;
- from status;
- to status;
- actor user, nullable for system events;
- reason;
- timestamp;
- and correlation/idempotency key.

No status update should occur without a corresponding history entry.

### `OperationalNote`

Purpose: append-only staff or administrator operational observations.

Recommended fields:

- booking;
- author user;
- author role snapshot;
- text;
- category;
- created timestamp.

Enforce append-only behavior through application permissions and, where practical, database/update policies. Do not expose update/delete operations.

### `AuditRecord`

Purpose: record material entity mutations for security and reconciliation.

Recommended fields:

- actor user;
- action;
- entity type;
- entity ID;
- before/after redacted values;
- reason;
- timestamp;
- and request/correlation ID.

Audit records are append-only. Sensitive fields must not be written to audit metadata unnecessarily.

The three history mechanisms are intentionally separate:

- `BookingStatusHistory` records lifecycle transitions and their from/to status.
- `OperationalNote` records append-only staff-facing operational observations.
- `AuditRecord` records who changed a booking, allocation, price or financial entity, why, when, and what changed.

An audit record is not a status history and an operational note is not a status or entity change record. A material booking mutation should include both an audit record and any relevant status history or operational note.

## 8. Availability and double-booking prevention strategy

Recommended transaction sequence:

1. Validate input and authorization.
2. Start a database transaction.
3. Lock relevant room/category rows or use serializable isolation.
4. Recalculate or retrieve effective room rates.
5. Recheck active room allocations and room-night inventory.
6. Insert or update the booking and physical-room allocation.
7. Insert active booked-room-night rows. Historical rows are never deleted.
8. Create the immutable price snapshot.
9. Create initial payment obligation or hold if a policy is approved.
10. Append status history and audit records.
11. Commit once.

A failed uniqueness insert or overlap constraint must return a clear â€œinventory changedâ€ result rather than a generic server error.

If no PostgreSQL constraint covers the final inventory state, concurrent requests can create a double booking. Application-level availability checks are not sufficient.

Recommended PostgreSQL indexes:

- partial unique index on active `BookedRoomNight(roomId, stayDate)`;
- B-tree index on `BookedRoomNight(roomId, stayDate, isActive)`;
- B-tree indexes on booking status, check-in and check-out dates;
- B-tree indexes on allocation room and stay dates;
- unique index on booking public reference;
- indexes on payment obligation/attempt/refund booking and status fields.

## 9. Security and validation

- Enforce every booking mutation through server-side Better Auth sessions and `requireAdmin()` or `requireStaff()` helpers.
- Public guest mutations should require separate server-side validation and authorization later.
- Staff route or client rendering must not expose financial fields or payment mutation operations.
- Use Zod or equivalent schemas for all dates, counts, IDs, notes and payment inputs.
- Reject past check-in dates unless a confirmed hotel policy or administrator correction flow permits historical entries.
- Reject check-out equal to or before check-in.
- Validate adult/child counts against the selected room category and the final allocation.
- Validate that a physical room belongs to the allocation's category and is active.
- Use integer UGX calculations and server recomputation.
- Store public references separately from database IDs.
- Store no card credentials or raw gateway secrets in the database.
- Store webhook signatures or provider payloads only if operationally necessary and protected.
- Minimize PII and define retention before storing identity or check-in details.
- Append actor and timestamp to all status, payment and operational mutations.
- Add rate limits to public booking creation and provider callbacks.
- Never expose raw database errors or stack traces.

## 10. Initial version and future enhancements

### Essential for the first booking implementation

- `Booking` with immutable guest snapshot fields and public reference;
- physical `BookingRoomAllocation` for each room;
- `BookedRoomNight` with active/released history;
- immutable `BookingPriceSnapshot`;
- `PaymentObligation`, `PaymentAttempt` and `Refund`;
- `BookingStatusHistory`;
- `OperationalNote`;
- `AuditRecord`;
- server-side role checks for administrator/staff mutations;
- transactional availability and partial-unique active-room-night constraint;
- and integer UGX server-side price calculation.

### Unnecessary or deferred first-version abstractions

- reusable `Guest` and `BookingGuest` profile models;
- `BookingRoomPriceLine` and `BookingChargeLine` only if they would duplicate a single immutable snapshot without an approved line-item requirement;
- `RoomCategoryRate` until date-effective/seasonal rates are required;
- complex range-exclusion constraints if the room-night table and partial unique index satisfy the same rule with simpler Prisma usage;
- category-only reservations and later reassignment as a two-stage inventory process;
- guest accounts and public profile management;
- gateway-specific provider types, card-token storage and webhook payload archives;
- waitlist and automated hold scheduler until hold policy is confirmed;
- cleaning, maintenance and out-of-service status if catalog `Room.isActive` is sufficient for initial availability.

These exclusions reduce complexity without removing the ability to add future models through later migrations.

## 11. Outstanding business decisions requiring confirmation

The following decisions must be resolved with Keva Hotel before implementation:

1. Actual physical room identifiers; maximum adult and child occupancy by category; and confirmation whether all reported facilities are available in both categories. Confirmed inventory: 8 Standard and 4 Deluxe (12 total). Standard is smaller with a 5 × 6 bed; Deluxe is larger with a 6 × 6 bed. Nightly bands: Standard UGX 100,000–120,000 and Deluxe UGX 120,000–150,000.
2. Official check-in and check-out times.
3. Whether booking status starts as pending or confirmed for cash, Mobile Money and card bookings.
4. How long any pending booking or cash reservation hold lasts.
5. Cancellation policy, cancellation windows and allowed administrator/guest actions.
6. Whether guests can edit their booking or cancel through a future guest account or reference workflow.
7. Whether staff may create bookings or only existing/admin bookings.
8. Whether no-show is resolved manually or automatically; who is allowed to mark it.
9. VAT, local hotel levy, service charges and whether they are applicable by booking or charge type.
10. Deposit, prepayment and final-payment rules for each payment method.
11. Which additional guest charges or child/adult pricing rules apply.
12. Breakfast inclusion/optional/separate-charge status and price; exact mapping of rate points to amenities/services; long-stay discount eligibility, duration thresholds and calculation method; conference room equipment, facilities and pricing.
13. Approval of physical room allocation at booking/confirmation as the initial policy, unless operations identifies a compelling category-level hold requirement.
14. Whether out-of-service, cleaning and maintenance rooms need separate operational statuses.
15. Whether multiple rooms per booking can include different categories.
16. Identity and address fields required for local check-in compliance.
17. Identity-document retention, access and deletion requirements.
18. Selected Mobile Money and Visa/Mastercard payment gateway.
19. Refund timing and permitted refund methods.
20. Guest data retention and deletion policy.

## Implementation boundary

This document does not authorize or implement booking models, migrations, routes, actions, UI operations or payment gateway integration. Those changes require a separate implementation phase after the outstanding business decisions above are confirmed.
