# Keva Hotel Payment Management Audit

**Scope:** Read-only inspection of the Prisma schema and migrations, booking and staff services/actions, dashboard pages/navigation, and relevant tests. No application code, schema, migrations, dependencies, or databases were changed.

## 1. Existing payment-related functionality

### Confirmed existing functionality

- The intended methods recorded in `KEVA_PROJECT_CONTEXT.md` are Mobile Money, Visa/Mastercard, and cash at the hotel. These are project decisions, not implemented payment features.
- Confirmed booking prices are represented by `BookingPriceSnapshot` and line-item models. A snapshot stores UGX room, service, discount and grand totals, calculation metadata, actor, version and timestamp.
- Price amounts use PostgreSQL/Prisma `Int` fields in UGX. Existing checks enforce non-negative totals, total arithmetic, positive snapshot versions/night counts, and line arithmetic.
- Accepted price snapshots and most price facts are protected by database triggers against update/delete. `BookingRoomAgreedPriceLine` is immutable. `BookingRoomPriceLine` allows only the intended one-time allocation attachment; other updates/deletes are rejected.
- Admin booking services validate an active ADMIN before saving an agreed price, rejecting a request, or confirming and allocating a booking. The admin server actions also call `requireAdmin`.
- Staff booking operations can view operational booking data, check guests in/out, and add notes. Staff details do not select price snapshots. Staff have no price, payment or refund operation in the current staff service/action set.
- The admin booking detail page displays accepted price versions, agreed room rates and the latest total. It has no payment history or balance.
- Admin dashboard navigation has a “Payments” item without an `href`, so it is a placeholder. There is no `/admin/payments` page. The admin overview revenue chart is an empty placeholder.
- No public page reads or displays payment data.

### Not present

There are no Prisma payment, transaction, receipt, collection, refund, ledger or financial-record models; no payment-specific enum or migration tables; no payment service or server action; no admin payment page; and no payment integration tests. The `Offer`, `RoomRate`, `Service`, discount and price snapshot models describe pricing/configuration, not money received or returned. No payment gateway integration exists.

## 2. Relevant files, models and services

| Area | Files/models | Current role |
| --- | --- | --- |
| Booking lifecycle and inventory | `prisma/schema.prisma`: `Booking`, `BookingRoomAllocation`, `BookedRoomNight`, `BookingStatusHistory`; `src/lib/booking.ts` | Booking state, allocation and inventory operations; no payment accounting. |
| Agreed booking totals | `BookingPriceSnapshot`, `BookingRoomAgreedPriceLine`, `BookingRoomPriceLine`, `BookingPriceServiceLine`, `BookingDiscountLine` | Immutable or constrained descriptions of the accepted amount owed. They do not track settlement. |
| Admin review and mutation | `src/lib/admin-bookings.ts`; `src/app/admin/bookings/actions.ts`; `src/app/admin/bookings/page.tsx`; `src/app/admin/bookings/[bookingId]/page.tsx`; `src/components/dashboard/AdminBookingDecisionPanel.tsx` | Admin-only request review, agreed pricing, rejection and confirmation. Booking detail shows accepted price history. |
| Staff permissions and operations | `src/lib/authz.ts`; `src/lib/staff-operations.ts`; `src/app/staff/actions.ts`; `src/app/staff/staff-page.ts`; `src/components/dashboard/DashboardShell.tsx` | Current database role checks and staff operational actions. No payment permissions or actions exist. |
| Dashboard placeholders | `src/components/dashboard/DashboardShell.tsx`; `src/app/admin/page.tsx` | Admin “Payments” is an unlinked navigation item; revenue data is unavailable placeholder text. |
| Pricing immutability | `prisma/migrations/20261224130000_stage2_configurable_pricing/migration.sql`; `20261228160000_admin_booking_review_pricing/migration.sql`; `20261228163000_immutable_admin_price_lines/migration.sql` | Integer UGX checks and append-only triggers for accepted price facts. |
| Relevant tests | `src/lib/admin-bookings.integration.test.ts`; `src/lib/booking.integration.test.ts`; `src/lib/public-booking.integration.test.ts`; `src/lib/staff-operations.integration.test.ts`; `src/lib/authz.test.ts` | Cover booking, pricing, allocation, staff operations and role enforcement. No payment tests. |

## 3. What is missing

- A durable record of each amount received, method, transaction/reference, receipt date, recorder, verification state and internal notes.
- Separate verification history and evidence/reference for approval or rejection.
- Refund requests and completed refund entries that preserve the original payment and audit trail.
- Per-booking aggregation of verified receipts, completed refunds, net paid and outstanding amount.
- An admin-only payments list/detail view and a payment section in admin booking detail.
- Protected ADMIN-only create, verify, reject, correct/reverse and refund actions. No staff-facing payment reads or mutations should be added.
- Database constraints and append-only history for payment facts. Current price immutability is not a payment ledger.
- Tests for payment creation, verification, duplicate references if required, balances, refunds, record retention, role denial and concurrent updates.

## 4. Recommended manual payment workflow

These are recommendations, not implemented behavior:

1. An administrator opens a confirmed booking and reads its latest accepted price snapshot. The server derives the amount owed from that snapshot; the browser never supplies an authoritative total.
2. The administrator records a payment event with method (Mobile Money, Visa/Mastercard, or cash at the hotel), positive UGX amount, date received, optional transaction/reference, and internal note. The record is pending verification until an administrator verifies or rejects it. Cash may have a different evidence requirement, which management must define.
3. An administrator verifies the receipt and records who verified it and when. Verification must be a separate audited event; recording a claim must not itself count as settled money.
4. The booking balance view shows the accepted total, verified receipts, completed refunds, net paid and balance due. Pending/rejected receipts are shown in history but excluded from settled totals.
5. Partial payments are allowed as multiple payment records if management approves. Each is independently recorded and verified; do not overwrite a prior payment to represent a later installment.
6. A refund is represented as a separate refund request/event linked to the original verified payment. Record authorization, amount, reason, method/reference and completion. Do not delete or rewrite the original payment. A rejected/cancelled refund request remains in history.
7. Booking price changes after confirmation should remain unavailable unless a separately approved adjustment workflow is designed. If adjustments are needed, preserve the original snapshot and create an explicit, attributable adjustment rather than changing historical totals.

## 5. Recommended data model and financial safeguards

The following is a design recommendation only; no schema changes were made.

- Add a payment record model linked to `BookingPriceSnapshot` and `Booking`. Snapshot linkage anchors the payment to the agreed total version while booking linkage supports history and listing. Store `amountUgx` as a positive integer (`Int`) because UGX amounts in this application are whole-unit values and existing totals use integer UGX. Add database checks for positive amounts and supported currency/method values.
- Use explicit method values such as `MOBILE_MONEY`, `CARD`, and `CASH`; management should approve labels and whether Visa/Mastercard share one `CARD` value or need separate values.
- Store date received, optional external transaction/reference, internal note, recorder identity and creation timestamp. Do not put payment details in public booking responses or logs.
- Separate payment verification state from immutable payment facts. A payment status may represent pending, verified or rejected, but every transition should also append an immutable audit event containing actor, timestamp, previous/new state and reason. Do not allow ordinary update/delete of amount, method, booking/snapshot linkage or original reference.
- Model refund requests/transactions separately from receipts, linked to the original payment, with positive integer amount, reason, requested/approved/completed state, actors/timestamps, and reference. Preserve every state transition. Database rules should prevent refund totals from exceeding the eligible captured amount; the exact refund eligibility policy remains a business decision.
- Prefer append-only payment/refund events and correction/reversal entries over deletion or editing. Database triggers/constraints should reject destructive mutation, following the existing price-fact approach. Foreign keys should restrict deletion of referenced bookings, snapshots and actor records where needed for audit retention.
- Compute balance from server/database facts: `accepted snapshot total - verified receipts + completed refunds`, with an explicit overpayment/credit case rather than silently clamping or losing excess. Pending or rejected payment/refund events must not affect settled balance. Use a transaction and suitable locking/optimistic versioning when verifying or completing financial events so concurrent actions cannot double-apply them.
- Derive display states rather than trusting a separately client-writable booking status: **Unpaid** when verified net paid is zero and amount due is positive; **Partially paid** when it is positive and below the accepted total; **Fully paid** when it equals the total. If net paid exceeds the total, show a distinct credit/overpayment condition for management resolution. Show **Refund pending** while an authorized refund is in progress. Show **Refunded** only after the relevant refund is completed; retain the original paid/refund history. Management must decide how partial refunds affect the top-level label.
- Require `requireAdmin` at every server action and independently enforce active ADMIN identity in financial services, as current booking mutation services do. Never rely only on hidden UI controls. Do not add payment information to staff selectors, pages, actions or APIs.
- Consider idempotency/unique constraints for repeated manual submission of the same external reference, but only after management defines whether a reference is globally unique, method-scoped, optional, and how cash entries are identified.

## 6. Admin and staff permission requirements

- **ADMIN only:** view payment/refund history and balances; record receipts; verify/reject; request/approve/complete refunds according to approved separation-of-duties policy; add corrections/reversals; and access payment search/reporting.
- **STAFF:** no payment/financial data access, including aggregate balances on booking details, and no payment/refund actions or server endpoints. Continue allowing only current operational booking detail, check-in/out and notes.
- Enforce role and active-account checks in both the action/route and service. Service methods must reject a STAFF actor even if called without the UI/server action. Return generic safe errors to callers and do not leak payment details in staff responses.
- Preserve actor IDs and timestamps in history. Decide how account deactivation/deletion interacts with financial audit retention; avoid `SET NULL` where it would erase required attribution unless a durable actor snapshot is also retained.

## 7. Required tests

- ADMIN can record each approved method with a server-derived booking/snapshot total context; malformed, zero, negative, excessive and invalid-currency amounts are rejected.
- STAFF and anonymous callers cannot list, view, create, verify, reject, edit, reverse or refund financial records through direct service calls and server actions. Assert database state and audit history remain unchanged after denial.
- A recorded but unverified receipt does not reduce balance; verification changes derived balance exactly once; rejection does not count as paid.
- Partial and multiple verified payments aggregate correctly; full payment reaches zero balance; overpayment is visible and not silently discarded.
- Refund request, approval/rejection and completion preserve original payment records; pending refunds do not count as completed; completed/partial refunds recalculate balances correctly; over-refunds are rejected.
- Concurrent verification, duplicate submissions/references and repeated refund completion cannot double-count or create invalid totals.
- Payment facts and history reject update/delete at database level, including attempts through Prisma; actor attribution and timestamps remain present.
- ADMIN booking detail shows correct amount due, payment history and balance; staff page/actions/API responses expose none of them; public routes and booking responses expose no payment data.
- Existing booking price snapshot remains the calculation source; changing client-submitted totals cannot affect stored balances. Tests should cover a booking with multiple historical price snapshots and bind new payment events to the accepted snapshot.

## 8. Outstanding management decisions

Before implementation, management should decide:

- Whether payments can be recorded only after booking confirmation, and whether any exceptions exist.
- Whether partial payments and overpayments are accepted and how credits are handled.
- What counts as evidence for Mobile Money, Visa/Mastercard and cash; which fields are required for each method; and whether staff may collect cash offline while an administrator later enters/verifies it.
- Whether recording and verification must be performed by different administrators, and who can approve/complete refunds.
- What payment/refund statuses and reason codes are needed, and the exact meaning of “verified” for each method.
- How duplicate external references are detected and scoped; how cash entries get a reference; and how reversals/corrections are represented.
- Refund eligibility, partial refund handling, cancellation/no-show interactions, refund timelines, fees and approval limits. No policy is assumed here.
- Whether taxes, levies or service fees will be included in booking totals; the current admin agreed-price path sets service and discount totals to zero.
- Financial record retention period, export/reporting needs, receipt numbering, reconciliation process and time zone/date conventions.
- Whether a verified receipt can later be reversed, and what immutable audit event must document that action.

## 9. Suggested implementation sequence

1. **Approve workflow and vocabulary:** settle the management decisions above, especially partial payments, verification, cash evidence, refunds and role separation.
2. **Design financial schema:** define payment/refund records, enums, actor/history relations, indexes, integer UGX checks, idempotency constraints and append-only safeguards. Review retention/deletion behavior before any migration.
3. **Implement service layer:** add transaction-safe ADMIN-guarded services, server-derived amount/balance calculations, verification transitions, refund accounting and concurrency protections. Do not add gateways.
4. **Add service integration tests:** cover STAFF/anonymous denial and no-change assertions, ledger immutability, balance calculations, partial payments, refunds, and concurrency using the isolated PostgreSQL test database.
5. **Add admin interfaces:** payment history/balance on admin booking detail, record/verify/refund forms, and a protected `/admin/payments` page if approved. Keep all financial content out of staff and public surfaces.
6. **Add authorization/action tests and audit review:** test actual server actions as well as services, inspect route access and response payloads, and verify all financial state changes create attributed audit history.
7. **Operational verification:** validate migration against the isolated test DB, run full tests, review database constraints and backup/retention procedures, then plan production migration separately. Do not use the development database for destructive test setup.
