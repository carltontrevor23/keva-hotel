# Keva Hotel MVP Development Roadmap

## Goal

Deliver a usable public hotel site and a small, secure operating workflow: guests request a stay, an administrator reviews and prices it, confirms it with a physical room allocation, staff handle arrival/departure, and management records payment verification. Keep the current Next.js, PostgreSQL, Prisma and Better Auth stack.

## Current foundation to preserve

- The Next.js App Router site, shared visual components, fonts, palette and responsive layout.
- PostgreSQL/Prisma catalog models for room categories, physical rooms, amenities, conference space and offers.
- Better Auth sessions, `ADMIN`/`STAFF` roles and server-side active-user authorization in `src/lib/authz.ts`.
- Stage 1 booking records, room allocations, per-night inventory, status history and the partial unique index preventing duplicate active room-nights.
- `src/lib/booking.ts` validation and serializable create/confirm transaction flows. Pending bookings do not reserve inventory; allocation checks active rooms, category occupancy and room-night conflicts.
- Stage 2 pricing and immutable snapshot schema/migration as foundations. Do not assume they are wired into booking flows or seed unapproved rates/services.
- Existing public routes and dashboard shells as UI starting points. Replace template content/data incrementally; preserve working functionality and migrations.

## Release scope

### Essential for first usable release

- **Public hotel website:** Keva content and contact details, real approved imagery, responsive core pages and clear room, conference and contact calls to action. Remove misleading template claims and prices.
- **Room catalogue and availability:** Read active categories, physical inventory and approved display rates from PostgreSQL. Search dates and guest counts; report category availability from active room-night records using `[check-in, check-out)`.
- **Guest booking request:** Public, account-free form for stay dates, requested category/room count, guest counts, name, email, phone and optional requests. Validate on the server, protect the endpoint against basic spam/abuse, and create `PENDING_CONFIRMATION` without reserving inventory. Give the guest a nonsequential reference and a clear received message.
- **Administrator review, pricing and confirmation:** Admin-only booking list/detail, review/edit path as supported by the domain, select a configured category rate, compute UGX totals on the server, and accept/snapshot the price. Confirmation allocates actual room(s), writes room-night rows, changes status and records history atomically. A conflict leaves the booking pending and returns a clear retry path.
- **Staff operations:** Staff-only booking visibility needed for front desk, check-in/check-out actions through explicit server-side transitions, and append-only operational notes. Do not expose booking edits, reassignment, pricing or financial mutations to staff.
- **Conference enquiry:** Public page and enquiry form with guest contact, requested date/time, attendee count and message. Store and expose enquiries to administrators. Do not quote conference prices until management supplies them.
- **Basic payment recording/verification:** Admin records a payment method, integer UGX amount, reference/receipt note and verification status/actor/time. Show recorded payments and a calculated remaining amount against an accepted booking total. This is an internal ledger only; do not imply gateway verification or payment-policy rules the hotel has not approved.
- **Launch readiness:** Load the real room codes, category occupancy limits and approved rates, and confirm contact details and booking/payment/cancellation wording before taking live requests.

### Simplify for MVP

- Use one clear configured nightly rate per offered category/choice, applied across the stay. Keep server-side integer UGX calculation and immutable accepted-price snapshots; omit service selection, package composition and discounts.
- Accept one requested category for a booking initially if the existing booking flow supports that shape. Do not add mixed-category room request complexity until needed; keep each allocated physical room and all nights transactionally protected.
- Keep public booking as a request followed by staff/admin contact and confirmation. No customer accounts, self-service booking management, guest cancellation, automated holds or expiry scheduler.
- Keep admin/staff pages task-focused: booking queues and details, arrivals/departures, enquiries and payment entries. Skip charts and broad analytics.
- Conference enquiries can be a basic persisted lead with an admin status/note, without availability calendar, quoting or event-management features.
- Payment recording can be a small append-only collection/verification workflow, not the full obligations/attempts/refunds state machine. Enforce admin-only financial writes and retain an actor/time/reference audit trail.

### Defer until after launch

- Automated long-stay discounts, promotions, elaborate packages and optional-service pricing.
- Mobile Money/card gateway integration, callbacks/webhooks, automated reconciliation, refunds and deposit/partial-payment policies.
- Guest accounts, profile management, self-service changes/cancellation and public booking lookup beyond a safely protected reference flow.
- Date-effective/seasonal rates, multi-category guest requests, automated room assignment, hold expiry, maintenance scheduling and advanced availability rules.
- Tax/levy calculations, extra-guest charges and any unapproved commercial rules.
- Dashboard analytics, revenue charts, advanced reporting, newsletter and nonessential content management.
- Sensitive identity-document capture at check-in unless legal/operational requirements and retention are confirmed.

## Dependencies and decisions

1. **Catalog before live availability/pricing:** confirm actual room identifiers and category occupancy limits; populate the 8 Standard and 4 Deluxe inventory without inventing data. The published category bands are known, but exact selectable rates and service combinations require management configuration. Activate one authoritative rate source only; do not read `baseRateUgx` and `RoomRate` in parallel.
2. **Booking request before admin workflow:** public requests need validated schema, abuse protection and database persistence; admin review consumes these records.
3. **Accepted price before payment balance:** payment entries and any displayed balance require an accepted immutable total. Do not calculate a due amount until payment policy is agreed.
4. **Allocation before confirmation:** only confirmation creates physical allocations and active nights. Keep this in the existing transaction service and database uniqueness constraint.
5. **Staff actions after visibility:** check-in/out and notes require authorized booking reads and explicit status operations. Reuse current role guards and do not broaden staff rights.
6. **Conference enquiry data before inbox:** agree the minimal request fields and administrator follow-up process; pricing/equipment can remain unlisted until confirmed.
7. **Production launch dependencies:** verify contact details, approved content/assets, database backup/deployment approach, and operational wording for confirmation and payment verification.

## Recommended implementation sequence

Each feature should be delivered with its server validation, authorization, persistence, UI and focused tests before moving on.

1. **Catalog readiness and public room catalogue** — remove fictional template room claims; render real categories, amenities and approved rate display; establish admin-editable/configured catalog data and occupancy values. Test empty/inactive catalog and category display.
2. **Availability search** — accept validated ISO dates and guest counts, calculate category availability from active physical rooms and booked nights, and wire the public booking bar/CTA to results. Test half-open dates, inactive rooms and occupied nights.
3. **Public booking requests** — persist pending requests without inventory reservation, add reference/confirmation UX and basic spam controls. Test validation, repeat submissions and that pending requests create no room-night records.
4. **Admin booking review and confirmation** — protected queue/detail, authoritative rate selection and server-calculated accepted snapshot, then use the existing serializable allocation flow. Test unauthorized access, invalid occupancy, concurrent allocation conflict and immutable pricing.
5. **Staff front-desk workflow** — role-limited booking visibility, check-in/out transitions and append-only notes with actors/timestamps. Test staff cannot edit, allocate, reprice or mutate payments.
6. **Conference enquiry workflow** — public `/conference` content/form, persisted enquiry and admin follow-up queue. Test validation, persistence and spam handling.
7. **Payment recording and verification** — admin-only manual payment entries, verification trail and derived balance against accepted snapshot. Start only after the hotel confirms what “verified” means operationally and how cash/mobile/card evidence is recorded. Test duplicate/reference handling and totals.
8. **Release hardening** — complete Keva rebrand and content corrections, accessible forms/navigation, production configuration, backups, deployment and a focused end-to-end pass across request → confirmation → check-in/out → payment record.

## Recommended next implementation task

Build **Catalog readiness and the database-backed public room catalogue** first. It makes the current public site truthful and supplies the category, occupancy and rate data required by availability, guest requests and administrator confirmation. Before enabling live booking, management must provide actual room identifiers, category occupancy limits and the exact rate choices to publish.

## Scope boundary

This roadmap is planning only. It authorizes no code, Prisma schema, migration, dependency, seed-data or database changes. Preserve existing auth and booking foundations; any later implementation remains additive and must not weaken transaction safety or server-side authorization.
