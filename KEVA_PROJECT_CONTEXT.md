# KEVA_PROJECT_CONTEXT.md

> **Purpose**: Single source of truth for developing the **Keva Hotel (Uganda)** web application by extending the existing Next.js template (`aurelia-hotel-template`).
> **Core Engineering Principle**: Extend and adapt existing working UI, layout, and component structure rather than rewriting from scratch. Do not introduce unnecessary dependencies.

---

## 1. Project Overview

Keva Hotel is a hotel website and booking platform in **Uganda**, built on top of the existing `aurelia-hotel-template` Next.js App Router codebase.

- **Primary Technical References**:
  - Current codebase (`src/`, `public/`, root config files)
  - Audit report (`keva_hotel_audit.md`)
- **Catalog status**: Keva has confirmed 8 Standard rooms and 4 Deluxe rooms (12 total). Both categories have a maximum occupancy of 2 guests per room. Category rate bands are indicative public ranges; exact rates and service combinations remain management-configurable. Keep physical inventory and prices database-driven.

### Manual payment database foundation (2026-12-28)

- Added Prisma `PaymentRecord` and `PaymentStatusHistory` models in migration `20261228190000_payment_database_foundation`. At Stage 1 there were no payment services, server actions, pages, balance calculations or gateway integrations.
- Supported methods are `MOBILE_MONEY`, `VISA_MASTERCARD` and `CASH`; payment status begins `PENDING` and may transition once to `VERIFIED` or `REJECTED`. Payments link to a booking and a price snapshot through a composite `(priceSnapshotId, bookingId)` foreign key.
- Payment amounts are positive integer UGX. Mobile Money and Visa/Mastercard require a nonblank reference; cash requires a nonblank internal note. Each record stores its received date, recorder and timestamp, optional review actor/time and review reason.
- Database triggers allow insertion only for confirmed bookings by an active ADMIN, create the initial pending history event, allow one attributed ADMIN review transition, and automatically append its history event. Payment facts cannot be updated or deleted; status history cannot be directly inserted, updated or deleted. Actor and booking/snapshot foreign keys use `RESTRICT` to preserve attribution and records.
- Applied the additive migration to the existing isolated database `keva_hotel_auth_test_20261222_214831`; `prisma migrate status` reports all 11 migrations applied. Prisma validation and client generation passed. Read-only catalog inspection confirmed tables, constraints, indexes and triggers. Transactional SQL smoke checks verified pending/verified audit events and rejection of staff recording, non-confirmed bookings, cross-booking snapshots, missing method-specific fields, payment fact updates and history deletion; the smoke transaction was rolled back.
- Full Vitest suite passed against the isolated test database: 7 test files, 42 tests passed. The development database was not used for migration or test writes.
- Refund policy and any later correction/reversal design remain unapproved.

### Manual payment services (Stage 2, 2026-12-28)

- Added `src/lib/payments.ts` with ADMIN-authenticated `recordPayment`, `verifyPayment`, `rejectPayment` and `getBookingPaymentPosition` services. Every method calls `requireAdmin`; payment writes also rely on the database trigger's active-ADMIN check. Recorder/reviewer identity comes from the authenticated server principal, not input data.
- Recording accepts only `CONFIRMED` bookings, associates the highest-version accepted price snapshot, validates positive PostgreSQL-range integer UGX, requires a reference for Mobile Money/Visa-Mastercard and an internal note for cash, and always starts pending. Partial instalments and overpayments are allowed; no reference uniqueness rule was introduced.
- Verification requires explicit `evidenceChecked: true`; rejection requires a reason. A row lock and pending-state check prevent a payment from being reviewed more than once. Existing database triggers write immutable creation/review history and preserve separate recorder/reviewer attribution.
- `getBookingPaymentPosition` uses the latest snapshot for the current total and includes every payment for the booking across all snapshot versions. Each history item retains its original `priceSnapshotId`; only verified payments reduce the balance, while pending/rejected amounts remain separately reported. The returned position includes total, verified, pending, rejected, balance due, customer credit, payment history and `UNPAID`/`PARTIALLY_PAID`/`FULLY_PAID`/`CREDIT` state. No balance is persisted.
- Added `src/lib/payments.integration.test.ts` for auth denial, booking and input validation, snapshot association, methods, payment states, multi-instalment balance, credit, history, reviewer attribution, duplicate review rejection and payment aggregation across older snapshots. Full Vitest suite passed against the isolated test database: 8 files, 50 tests. TypeScript passed. ESLint passed with the two existing `<img>` warnings in shared hero components. No payment UI/actions, refunds, gateway support, schema or migration changes were part of Stage 2.

### Admin payment management interface (Stage 3, 2026-12-28)

- Added the ADMIN-only payment section to `/admin/bookings/[bookingId]`. It uses `getBookingPaymentPosition` for the latest accepted total, verified/pending/rejected totals, balance due, customer credit and settlement state. Missing accepted pricing is explained without showing fabricated totals. Payment history includes all snapshot versions, original price version, method, reference, received date, note, recorder and review details.
- Added payment recording for confirmed bookings and pending-payment verify/reject controls. Forms call the existing payment services through `src/app/admin/payments/actions.ts`; server actions and services independently enforce ADMIN access. Verification has an explicit evidence checkbox; rejection requires a reason. Reviewed entries are read-only.
- Added `/admin/payments`, linked from the dashboard, with pending/verified/rejected filters and booking links. The payment-list service requires ADMIN authorization and returns at most the 100 most recently recorded entries. No financial information was added to staff or public booking data.
- Added server-action authorization/delegation tests and payment-list filtering/authorization integration coverage. Added an explicit public booking action assertion that its response has no payment or balance fields.
- Stage 3 verification: Prisma validation and TypeScript passed; ESLint passed with the two existing `<img>` warnings in shared hero components; production build passed with `BETTER_AUTH_URL=https://localhost:3000`; full Vitest suite passed against isolated test database `keva_hotel_auth_test_20261222_214831` (10 files, 57 tests). No schema, migration, dependency, refund, gateway or booking/staff workflow changes were made.

### Public website Phase 1 implementation (2026-12-28)

- Replaced public homepage template claims with confirmed Keva Hotel information: Uganda, 12 rooms (8 Standard and 4 Deluxe), two guests maximum per room, self-contained categories, and reported Wi-Fi, overnight/longer stays and breakfast services. The homepage links to `/rooms` and `/book`.
- Kept `/rooms` database-backed and retained its existing catalogue and booking-request links. The booking request explanation continues to state that a request does not confirm availability or reserve a room.
- Changed the public header/footer branding to Keva Hotel and made the header and footer booking links navigate to `/book`.
- Reduced `/amenities` to confirmed reported services; removed unsupported facility sections. `/gallery` remains available as a neutral page until approved Keva photographs are supplied.
- Temporarily hid `/offers`, `/events`, and `/weddings` with not-found responses because their current public claims are unapproved. Removed their public navigation/footer links and event enquiry prompts. Original page implementations are retained in each route folder's `paused-content.tsx` for later restoration. No conference schema, records, admin navigation, booking logic, or staff functionality were changed.
- Added `src/lib/hotel-contact.ts` as the shared public contact configuration. Phone display/link values, WhatsApp display/link values, email, address, Maps URL and Instagram/TikTok URLs are intentionally empty until management supplies approved values; empty values are not rendered.
- Replaced the Contact page's fictional details, nonfunctional form and map placeholder with a neutral contact page and booking-request link. Replaced the template favicon with a simple K letter mark, without creating a logo.
- Existing template image files were not modified. Public homepage/gallery/amenities no longer display those template photographs. Database category images remain controlled by existing catalogue data and should be checked for approved Keva images before launch.
- Remaining management approvals: official contact values; approved room descriptions, category facility assignments and images; privacy/data handling wording and booking policies; exact service descriptions and any future offer/wedding/event content.
- Phase 1 verification: `npx.cmd prisma validate`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`, and `npm.cmd test -- --run` passed. ESLint retained two existing `<img>` warnings in `PageHero.tsx` and `ParallaxImage.tsx`. Production build passed with a temporary `BETTER_AUTH_URL=https://localhost:3000`; the unmodified local `.env` value fails Better Auth's production HTTPS requirement. Direct HTTP checks returned 200 for `/`, `/rooms`, `/amenities`, `/gallery`, `/contact`, and `/book`; 404 for `/offers`, `/events`, `/weddings`; and 307 for protected `/admin` and `/staff` routes.

### Public branding, photography and content clarification (2026-12-28)

- Updated `src/lib/hotel-contact.ts` with the supplied phone (`+256-763-666-663`), email (`kevahotel@gmail.com`), Instagram and TikTok URLs. The shared header, footer, Contact page and mobile header use `tel:`/`mailto:` links; social links use the supplied profiles, accessible icons and safe new-tab attributes. No address, WhatsApp number or map location was added.
- Identified the six supplied hotel photos by visible content: made bed with wood ceiling and curtains (`keva-bed.jpg`), front bed view (`keva-bed-1.jpg`), bed with bedside and round tables (`keva-bedside-1.jpg`), round table and seating (`keva-coffee-table.jpg`), window-side seating (`keva-coffee-table-1.jpg`), and stair landing with plant/art/railing (`keva-corridor.jpg`). All six appear in the Gallery; selected bed/seating photos also appear on the homepage and Rooms page. Original JPEGs remain intact; locally generated WebP display copies use portrait proportions and reduce transferred size.
- Replaced the placeholder K mark with `public/images/keva-logo.jpeg` in the public header/footer, login and dashboard brand; `src/app/icon.jpeg` is the browser icon. The supplied logo is displayed at its original proportions.
- Added a homepage `#services` section based on the confirmed room categories and booking-review flow. Header/footer Services links point to `/#services`; `/amenities` redirects there. Management has since confirmed public service wording for Wi-Fi (available to all guests; request access at reception), separately purchased breakfast (not included in room rates), and extended stays (special rates may be available; contact the hotel to discuss individual requirements and rates; no minimum duration or discount amount is stated).
- Public room cards now use management-approved descriptions: Standard is self-contained with a television, air conditioning, shower, toilet and wardrobe; Deluxe is more spacious than Standard and self-contained with those same five facilities. Both accommodate up to two guests. Bed dimensions and any other features are not stated. Six supplied photos remain general hotel photography in their existing placements and are not assigned to a room category.
- The booking form states that guest information is collected to process and manage bookings and communicate with guests, access is limited to authorized administrators and relevant hotel staff, and privacy enquiries may be sent to `kevahotel@gmail.com`. No retention period or deletion promise is stated.
- Added local variable font files for Cormorant Garamond (headings, weights 300–700) and Inter (body/interface, weights 100–900) from Google Fonts, with each SIL Open Font License included under `src/fonts/`. `next/font/local` loads the normal variable files with swap display; no runtime font service is required.
- Added `KEVA_CONTENT_CLARIFICATION.md` with seven numbered questions covering reported services/facilities, category mapping, bed/room details, unreviewed database descriptions/media, and booking-form privacy wording. The current public copy omits unresolved claims; unsupported paused Offers, Events and Weddings content remains non-public.
- Verification for this update: Prisma validation and TypeScript passed; ESLint passed with the two existing `<img>` warnings in shared template components; full Vitest suite passed against the isolated `keva_hotel_auth_test_20261222_214831` database (10 files, 57 tests); production build passed with temporary `BETTER_AUTH_URL=https://localhost:3000`. A local asset-path check found no missing referenced images. The development database was not written or reset.

---

## 2. Decision Classification

### 2.1 Confirmed Decisions & Requirements

| Area | Confirmed Decision |
| --- | --- |
| **Location & Language** | Uganda; website language is **English** (`en`). |
| **Currency** | **UGX** (Ugandan Shilling) as the primary booking currency. |
| **Booking Engine** | Custom **database-backed** hotel booking system (no external PMS assumed). |
| **Admin Portal** | Custom **admin dashboard** for managing inventory, rates, rooms, reservations, and enquiries. |
| **Payment Methods** | **Mobile Money**, **Visa / Mastercard**, and **Cash at the hotel** (pay on arrival / reservation hold). |
| **Manual payment recording** | Payments are recorded only against confirmed bookings. Partial and multiple instalments and overpayments are allowed. Mobile Money and Visa/Mastercard require a transaction reference; cash requires an internal note and may have an optional reference. An administrator may record and verify the same payment; recorder and reviewer are stored separately. Verification is deliberate. Refund processing is deferred pending management policy. |
| **Pages / Content** | Retain core hotel pages and add a dedicated **Conference** page (`/conference`). |
| **Catalog Flexibility** | Database-driven room types, physical units and rates. |
| **Confirmed accommodation inventory** | 8 Standard rooms and 4 Deluxe rooms; 12 total. Maximum occupancy is 2 guests per room in both categories (1–2 people for Standard). Public pages must never show individual physical room numbers; physical identifiers are restricted to administrator and staff operations. |
| **Approved public room facts** | Standard is self-contained with a television, air conditioning, shower, toilet and wardrobe. Deluxe is more spacious than Standard and self-contained with the same five facilities. Both allow up to 2 guests. Bed dimensions are not approved for public copy. Indicative public rates, where displayed, are ranges and not selectable fixed rates. |
| **Room facilities** | Both Standard and Deluxe have the five management-approved facilities listed in the public room descriptions. No additional facilities should be claimed. |
| **Services** | Wi-Fi is available to all guests; access is requested at reception. Breakfast is available for separate purchase and is not included in room rates. Extended stays are welcome and special rates may be available; guests should contact the hotel to discuss individual requirements and rates. Do not state duration thresholds or discount amounts. |
| **Conference** | One conference room, approximate capacity 8–10 people. Equipment, facilities and pricing remain unresolved. |
| **Pricing model** | Prices are per night. Within-category variation is associated with additional amenities or services; exact rate/package relationships remain unresolved. |
| **Visual System** | Retain the existing template's editorial aesthetic and colour palette (`#FBF9F4` ivory, `#F2ECE1` linen, `#1A1A1A` ink, `#E7E1D6` stone border, `#A8884F` brass accent — adjusted only where needed for WCAG text contrast) and reuse suitable components. |

### 2.2 Proposed Technical Architecture

| Layer | Existing / Proposed Choice | Compatibility & Notes (Verified Against Repo) |
| --- | --- | --- |
| **Framework** | `next@16.2.9` (App Router) | Already installed. Uses `proxy.ts` instead of `middleware.ts`. CLI has **no** `next lint` command. |
| **UI Runtime** | `react@19.2.0`, `react-dom@19.2.0` | Already installed. Server Components by default; `"use client"` only for interactive leaves. |
| **Language** | `typescript@^5` (`strict: true`) | Already installed (`tsconfig.json` path alias `@/*` ? `./src/*`). `tsc --noEmit` passes cleanly. |
| **Styling** | `tailwindcss@^4`, `@tailwindcss/postcss@^4` | Already installed. CSS-first setup in `src/app/globals.css` (`@import "tailwindcss";`). |
| **Database & ORM** | **PostgreSQL + Prisma 7.10.1** | **Configured** via [prisma.config.ts](file:///c:/Users/ayeba/Desktop/keva-hotel/prisma.config.ts), `@prisma/adapter-pg` + `pg`, generated client in `src/generated/prisma`, and singleton in [src/lib/prisma.ts](file:///c:/Users/ayeba/Desktop/keva-hotel/src/lib/prisma.ts). Initial catalog schema in [prisma/schema.prisma](file:///c:/Users/ayeba/Desktop/keva-hotel/prisma/schema.prisma) (`RoomCategory`, `Room`, `Amenity`, `RoomCategoryAmenity`, `ConferenceSpace`, `Offer`). Execute queries only on the server (never pass raw `PrismaPromise` directly to React 19 client `use()`). |
| **Validation** | **Zod** | Proposed. Single schema source for form inputs, API payloads, Server Actions, and environment variables. |
| **Backend API** | **Next.js Route Handlers & Server Actions** | Proposed. Server Actions for UI mutations/forms; Route Handlers (`src/app/api/*`) for webhooks, availability queries, and external callbacks. |
| **Authentication** | **Better Auth `^1.7.31`** | Selected. Its maintained email/password and database-session support, first-party Prisma 7 adapter, and published peer support for Next.js 16 / React 19 fit this stack. Auth.js remains a solid general session framework, but its Credentials provider leaves password verification and much of this flow to the application. |
| **Testing** | **Vitest** (unit/integration) + **Playwright** (E2E) | Vitest is installed for authentication/authorization tests. Playwright remains proposed for future booking and admin E2E coverage. |
| **Linting** | `eslint@^9` + `eslint-config-next@16.2.9` | **Configured** via flat config ([eslint.config.mjs](file:///c:/Users/ayeba/Desktop/keva-hotel/eslint.config.mjs)) using `core-web-vitals` + `typescript` presets and `"lint": "eslint ."` in `package.json`. |

### 2.3 Unresolved Questions & Pending Decisions

These items must be confirmed by stakeholders before or during early implementation—**do not invent values**:

1. **Hotel & Catalog Data**: Official address, phone numbers, email addresses, map coordinates and check-in/check-out times; actual physical room identifiers; facility availability by category; and exact mapping of rate points to amenities/services. Confirmed inventory is Standard 8 and Deluxe 4 (12 total), with a maximum of 2 guests per room in both categories. Nightly bands are indicative only: Standard UGX 100,000–120,000 and Deluxe UGX 120,000–150,000; exact selectable rates remain unconfirmed.
2. **Commercial Rules**: VAT/local hotel levy/service fee rules, Mobile Money/card deposit vs. full prepayment policy, cash-at-hotel hold expiration window, and cancellation policy terms.
3. **Breakfast and Long-Stay Pricing**: Management confirmed breakfast is available for separate purchase and is not included in room rates. Extended stays are welcome and special rates may be available; no fixed duration or discount terms are published.
4. **Conference Operations**: Confirm conference room equipment, available facilities and pricing.
5. **Uganda Payment Gateway**: Choice of payment aggregator/provider supporting Uganda Mobile Money (MTN MoMo / Airtel Money) and Visa/Mastercard (e.g., Flutterwave, Pesapal, DPO, Yo! Payments, or direct APIs).
6. **Infrastructure & Services**: Managed PostgreSQL host, deployment target (Vercel vs. VPS/Docker), transactional email provider (e.g., Resend, Postmark, SES), and object storage for admin-uploaded room/conference photos (e.g., S3, Cloudflare R2, Cloudinary).
7. **Existing Template Subpages**: Whether `/events` and `/weddings` remain separate alongside `/conference` or are consolidated, and whether the footer newsletter signup is kept or removed.
8. **Media & Brand Assets**: Licensed Keva Hotel photography to replace the 30 Aurelia demo JPGs, plus Keva logo/wordmark and favicon (`src/app/icon.svg`).
9. **Git Housekeeping**: Reason for the pre-existing uncommitted diff in `package-lock.json`.

---

## 3. Existing Codebase Structure & Conventions

### 3.1 Directory Layout

```text
keva-hotel/
+-- .env.example                    # Placeholder env vars (PostgreSQL, Prisma, Better Auth)
+-- docker-compose.yml              # Local PostgreSQL 16 service + persistent volume
+-- eslint.config.mjs               # ESLint v9 flat config (next core-web-vitals + typescript)
+-- next.config.ts                  # Currently: { images: { unoptimized: true } }
+-- package.json                    # Scripts: dev, build, start, lint, test
+-- postcss.config.mjs              # @tailwindcss/postcss
+-- prisma.config.ts                # Prisma 7 CLI config (schema, migrations, DATABASE_URL)
+-- tsconfig.json                   # strict: true, @/* -> ./src/*
+-- prisma/
¦   +-- migrations/                 # Catalog and authentication migrations
¦   +-- schema.prisma               # PostgreSQL catalog models (generated to src/generated/prisma)
+-- public/images/                  # 30 .jpg files (16.18 MB total, all referenced)
+-- src/
    +-- generated/prisma/           # Generated Prisma 7 client (gitignored, ESLint-ignored)
    +-- lib/
    ¦   +-- prisma.ts               # Server-only PrismaPg + pg.Pool dev singleton
    ¦   +-- auth.ts                 # Better Auth server configuration
    ¦   +-- auth-client.ts          # Browser auth client
    ¦   +-- authz.ts                # Server-side identity and role guards
    +-- app/
    ¦   +-- globals.css             # @import "tailwindcss";
    ¦   +-- icon.svg                # Aurelia "A" SVG favicon (replace for Keva)
    ¦   +-- layout.tsx                  # RootLayout: Fraunces + Inter fonts and shared route frame
    ¦   +-- page.tsx                # / (Home + #book BookingBar)
    ¦   +-- api/auth/[...all]/route.ts # Better Auth Route Handler
    ¦   +-- login/page.tsx          # Internal staff login
    ¦   +-- admin/page.tsx          # ADMIN-protected dashboard shell
    ¦   +-- staff/page.tsx          # STAFF-protected portal shell
    ¦   +-- rooms/page.tsx          # /rooms (4 hardcoded rooms)
    ¦   +-- amenities/page.tsx      # /amenities (5 hardcoded amenities)
    ¦   +-- gallery/page.tsx        # /gallery (16-tile grid)
    ¦   +-- offers/page.tsx         # /offers (3 hardcoded packages)
    ¦   +-- events/page.tsx         # /events (spaces + buyout)
    ¦   +-- weddings/page.tsx       # /weddings (ceremony/reception/buyout)
    ¦   +-- contact/page.tsx        # /contact (NAP + UI-only enquiry form + map placeholder)
    +-- components/
        +-- auth/                   # Better Auth login and logout controls
        +-- dashboard/
        ¦   +-- DashboardShell.tsx  # Client: shared responsive admin/staff shell and navigation
        +-- layout/
        ¦   +-- PublicSiteFrame.tsx # Client: keeps public chrome off internal dashboard routes
        +-- hotel-template/
            +-- AureliaNav.tsx      # Client: fixed header, hover dropdowns, mobile menu, Reserve event
            +-- AureliaFooter.tsx   # Server: brand, dead newsletter UI, explore links, NAP, SUUR credit
            +-- BookingBar.tsx      # Client: 2-month range calendar + Adults/Children/Rooms steppers
            +-- PageHero.tsx        # Server: 58vh subpage hero with Parallax
            +-- Parallax.tsx        # Client: scroll listener + React state translate3d
            +-- ParallaxImage.tsx   # Server: aspect-ratio wrapper around Parallax + <img>
```

### 3.2 Established Conventions

- **Rendering Model**: Pages (`src/app/**/page.tsx`), `RootLayout`, `PageHero`, `ParallaxImage`, and `AureliaFooter` are **Server Components**. Interactive leaves include `AureliaNav`, `BookingBar`, and `Parallax`; `PublicSiteFrame` selects public chrome by route, and `DashboardShell` owns dashboard navigation/profile interactions. Keep database authorization in server pages and use `"use client"` only for UI interactions.
- **Typography**: `Fraunces` (serif display/headings) and `Inter` (sans body/UI) loaded via `next/font/google` in `src/app/layout.tsx`.
- **Styling**: Tailwind CSS v4 utilities; existing palette uses `#FBF9F4` (ivory), `#F2ECE1` (linen), `#1A1A1A` (ink), `#E7E1D6` (border), and `#A8884F` (brass). Moving these into Tailwind v4 `@theme` tokens in `globals.css` is recommended over repeating arbitrary hexes.
- **Planned Backend & Domain Organization**: Introduce `src/lib/` (DB client, pricing, availability, auth, payments, email), `src/app/api/` (webhooks & JSON endpoints), `prisma/` (schema, migrations, seed), and `src/app/admin/` (protected admin routes).

---

## 4. Template Functionality to Preserve vs. Adapt

**Preserve / Reuse**:
- Overall editorial layout rhythm, typography pairing (`Fraunces` + `Inter`), responsive grid structure, and colour palette.
- `PageHero` and `ParallaxImage` visual framing (upgrading `<img>` to `next/image` once image optimization is enabled).
- `Parallax` scroll effect and its `prefers-reduced-motion: reduce` guard (optimizing from React `useState` re-renders to ref-based DOM transforms).
- `BookingBar` visual design (Monday-first 2-month range calendar and occupancy steppers).
- Existing page routes (`/`, `/rooms`, `/amenities`, `/gallery`, `/offers`, `/contact`, and optionally `/events`, `/weddings`) as the foundation for Keva Hotel content.

**Adapt / Fix During Implementation**:
- **Rebrand**: Rename `Aurelia*` components, `--font-aurelia-*` CSS variables, metadata, favicon (`icon.svg`), Italian NAP/EUR copy, and remove SUUR promotional footer links (`AureliaFooter.tsx`).
- **Fix Cross-Page `Reserve` Flow**: `AureliaNav` dispatches `window.dispatchEvent(new Event("aurelia:open-booking"))`, which only works on `/` where `BookingBar` is mounted. Wire `Reserve` and room/offer CTAs to navigate to `/availability` (or open a global booking drawer) with pre-selected parameters.
- **Harden `BookingBar.tsx`**: Convert to `<form>`, serialize state to URL query params (`checkIn`, `checkOut`, `adults`, `children`, `rooms`), use ISO `YYYY-MM-DD` strings instead of `toDateString()`, fix `startOfToday()` SSR/client hydration mismatch, add upper bounds (`max`) and date validation, and prevent paging into past months.
- **Replace Hardcoded Data & Fix Contradictions**: Current template contradicts itself (`22 rooms` in `page.tsx`/`rooms/page.tsx` vs. `44 rooms` in `events/page.tsx`/`weddings/page.tsx`). Drive all room/offer/availability data from PostgreSQL/Prisma.
- **Internal Navigation**: Replace plain `<a href="/...">` in `rooms`, `offers`, `events`, and `weddings` pages with Next.js `<Link>`.
- **Add Missing App Routes**: `/conference`, `/rooms/[slug]`, `/availability`, `/book`, `/bookings/[reference]`, `/admin/*`, policy pages (`/privacy`, `/terms`, `/cancellation-policy`), plus `not-found.tsx`, `error.tsx`, `robots.ts`, and `sitemap.ts`.

---

## 5. Engineering Standards

### 5.1 Coding, Environment & Error-Handling Standards
- **Server & Client Components**: Default to Server Components for pages, layouts, and data fetching. Add `"use client"` only to interactive leaf components (`AureliaNav`, `BookingBar`, `Parallax`, interactive forms/modals), passing serializable props from the server.
- **TypeScript**: Maintain `strict: true` (`@/*` ? `./src/*`); no `any` in domain, API, or database layers. Validate all external/user inputs with Zod.
- **Tailwind CSS v4**: Keep `@import "tailwindcss";` in `src/app/globals.css`. Define Keva palette and font tokens in a `@theme` block rather than repeating arbitrary hexes or inline font `style` objects.
- **Code Organization**: Keep `src/app/**/page.tsx`, Route Handlers (`src/app/api/**`), and Server Actions thin—delegate business logic, DB queries, pricing, availability, payments, and email to `src/lib/`.
- **Environment Variables**: Never commit `.env` or `.env.local`; document all required keys in `.env.example`. Keep secrets (`DATABASE_URL`, payment keys, auth secrets) server-only without `NEXT_PUBLIC_` prefix, and validate required env vars at startup/access with Zod.
- **Error Handling**: Add App Router boundaries (`not-found.tsx`, `error.tsx`, `global-error.tsx`). Return structured typed results (`{ ok: true, data } | { ok: false, error }`) from Server Actions and consistent HTTP status codes + sanitized JSON errors from Route Handlers—never expose raw stack traces or DB internals to clients.
- **Money**: Store all UGX amounts as **integers** (no floating-point arithmetic). Format for display via `Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0 })`.
- **Dates & Timezone**: Represent stay check-in/check-out dates as calendar dates (`YYYY-MM-DD`, half-open interval `[checkIn, checkOut)`) anchored to Uganda local time (`Africa/Kampala`, UTC+3).

### 5.2 Security Considerations
- **Authoritative Server Pricing**: Never trust totals, discounts, or room rates submitted by the client; always recompute totals server-side from database rates/offers.
- **Double-Booking Prevention**: Check availability and create reservation holds inside an **atomic PostgreSQL transaction** (e.g., `SERIALIZABLE` or row-level locks on room inventory) with TTL expiration for unpaid Mobile Money/card holds.
- **Payment Webhooks**: Verify gateway cryptographic signatures, enforce idempotency keys, and reconcile payment status transitions (`PENDING` ? `PAID` / `FAILED`) server-side only.
- **Auth & RBAC**: Protect all `/admin` pages, Server Actions, and admin API routes at the data-access/handler layer (not only in `proxy.ts`). Use HTTP-only, `Secure`, `SameSite` session cookies.
- **Public Endpoints**: Rate-limit and spam-protect `/contact` enquiries, newsletter (if kept), and booking creation. Use unguessable booking reference + verification token/email for `/bookings/[reference]` lookups—never expose guest PII via sequential IDs.
- **HTTP Headers**: Configure security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` / CSP) in `next.config.ts`.

### 5.3 Accessibility Expectations (WCAG 2.1 AA)
- **Fix Verified Contrast Failures**: Current `#A8884F` text on `#FBF9F4` (`3.17:1`), `#F2ECE1` (`2.84:1`), and `#FFFFFF` (`3.33:1`), as well as `#1A1A1A/40–55` on ivory (`2.49–3.85:1`) and `#FBF9F4/40` on `#1A1A1A` (`3.67:1`), fail WCAG AA (`4.5:1` for normal text). Darken brass text on light surfaces and raise muted text opacity to compliant ratios while preserving the palette's visual tone.
- **Keyboard & ARIA**: Add a skip-to-content link in `layout.tsx`; make nav dropdowns keyboard-accessible (`onFocus`/click/Escape + `aria-expanded`); add `aria-label` to `<nav>` landmarks; add `role="dialog"`, `aria-expanded`, and Escape handling to `BookingBar` popovers; associate `<label>`/`aria-label` with all form inputs; replace generic `alt="Aurelia"` on gallery images with descriptive `alt` text.

### 5.4 Testing Practices
- **Unit Tests (Vitest)**: UGX nightly pricing engine, seasonal/offer calculations, tax/fee rounding, date-interval overlap (`[checkIn, checkOut)`), and Zod schemas.
- **Integration Tests**: Availability queries, atomic reservation transactions (concurrent booking race conditions), and payment webhook idempotency.
- **E2E Tests (Playwright)**: Availability search ? room selection ? checkout (Mobile Money / Card / Cash at hotel) ? booking confirmation; contact enquiry submission; admin login and inventory/rate updates.
- **Quality Gate**: Fix `npm run lint` (ESLint v9) and require `tsc --noEmit`, lint, and test suites to pass before merging feature phases.

---

## 6. Local PostgreSQL & Prisma Workflow

- **Current Status**:
  - **PostgreSQL**: Declared in `docker-compose.yml` with persistent volume `keva_hotel_pgdata`. Docker Desktop was restarted after reporting a manually paused engine; the existing `keva-hotel-postgres` container is healthy on host port `5433` and the existing volume is preserved (verified 2026-12-22).
  - **Migrations**: Catalog migration `20261222123956_init_catalog` and authentication migrations `20261222180000_auth_foundation` and `20261222182500_account_provider_identity_unique` are applied to the development database. `prisma migrate status` reports up to date and `prisma migrate diff` reports no schema differences. The uniqueness migration is additive and does not delete data.
  - **Prisma Client**: Generated (`7.10.1`) to `src/generated/prisma` and wired through `src/lib/prisma.ts`.
- **Required Environment Variables** (copy `.env.example` to `.env` if setting up fresh; never commit `.env`):
  - `POSTGRES_DB` (default `keva_hotel`), `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` (default `5432`; set to `5433` locally if host `5432` is already in use)
  - `DATABASE_URL` (`postgresql://<user>:<password>@localhost:<port>/<db>?schema=public`)
  - `PG_POOL_MAX` *(optional, defaults to `10`)*
- **Start / Stop Local PostgreSQL** (ensure Docker Desktop is running first):
  - Start: `docker compose up -d` (wait for `healthy` status via `docker compose ps`)
  - Stop without losing data: `docker compose stop` or `docker compose down`
  - **Never run `docker compose down -v`** unless intentionally wiping the persistent `keva_hotel_pgdata` volume.
- **Prisma Migrations & Client Generation**:
  - Create & apply a new migration in dev: `npx prisma migrate dev --name <migration_name>`
  - Re-generate client after schema changes: `npx prisma generate`
  - Check migration status: `npx prisma migrate status`

---

## 7. Authentication & Permissions Foundation

### Selected library and architecture

- **Better Auth** is the selected authentication library. The current installed release supports the project's Next.js 16, React 19 and Prisma 7 versions, and provides native email/password authentication, opaque database-backed sessions, and a maintained Prisma adapter. Auth.js was considered; its Credentials provider delegates password validation to application code and is less direct for this database-session/password-login requirement.
- `src/lib/auth.ts` configures the Prisma adapter and Better Auth's email/password endpoints. `src/app/api/auth/[...all]/route.ts` mounts its Next.js Route Handler. Browser code uses `src/lib/auth-client.ts`.
- `src/lib/authz.ts` validates the session with Better Auth, then reloads the active account and role from PostgreSQL on each protected operation. It exports `requireAuthenticatedUser`, `requireAdmin`, `requireStaff`, and `requireAdminOrStaff`. `/admin` calls `requireAdmin`; `/staff` calls `requireStaff`. Both route guards redirect unauthenticated requests and return not-found for role mismatches. Do not rely on client role data for permissions.
- `/login` is the internal login only. `/admin` and `/staff` use the shared responsive dashboard shell with role-specific navigation; navigation entries are placeholders and no operational features are implemented. Public sign-up is disabled.
- The `/admin` and `/staff` overview pages are server-rendered foundation views. They use explicit empty states and unavailable-data markers because booking and guest models do not exist yet; they contain no fabricated statistics or records.

### Roles and access

- `ADMIN` is the sole administrator role with full eventual system access, including user/settings management.
- `STAFF` may view operational booking and guest information, record check-ins/check-outs, and add operational booking notes. Staff must not alter booking details, room assignments or prices; access financial records; create or change financial records; issue refunds; change payment statuses; or manage users/settings.
- Customer accounts and public registration are not provided. Booking and staff operational services/pages exist. Payment tables now exist as a database foundation, but no payment services, server actions, payment UI, refund handling, balance logic or gateway integration exists. Admin “Payments” navigation remains a placeholder.

### Authentication data and session behavior

- The existing six catalog models and catalog migration remain unchanged.
- Added Prisma models: `User` (unique email, `UserRole`, active flag and timestamps), Better Auth-compatible `Session`, `Account` (credentials/password hash; unique `[providerId, accountId]` identity), `Verification`, and `RateLimit`. Account identity uniqueness is an additive migration that will fail without deleting data if duplicates already exist.
- Better Auth's built-in password hashing is used; plaintext passwords are never persisted. User signup and user-supplied role/status changes are disabled.
- Sessions expire after eight hours without sliding refresh. The base session cookie name is `better-auth.session_token` (the `__Secure-` prefix is added when Better Auth emits secure cookies); it is HTTP-only and SameSite=Lax, and Secure in production. Logout revokes the database session. Inactive accounts cannot create sessions; authorization rechecks current account status and removes remaining sessions when an inactive user is encountered.
- Authentication errors are generic. Better Auth applies CSRF/origin checks and a PostgreSQL-backed limiter (five sign-in attempts per minute; 100 auth requests per minute per IP key). By default, no client-IP headers are trusted, so the per-IP keys collapse to a shared per-path bucket until deployment proxy configuration is explicitly provided.

### First administrator bootstrap

1. Configure `.env` and start PostgreSQL. Apply the migrations with `npx prisma migrate deploy` (or `npx prisma migrate dev` in local development), then run `npx prisma generate`.
2. Run `node scripts/bootstrap-admin.mjs` from an interactive terminal. It prompts for the administrator's real email and name, reads and confirms the password without echoing it, enforces a 12–128 character password, hashes it with Better Auth's password hasher, and creates the first `ADMIN` transactionally. The credential account uses `providerId = "credential"` and the user's ID as `accountId`. It refuses to create another administrator. No credentials are embedded or printed.
3. Keep `BETTER_AUTH_SECRET` private and generate a unique value (for example `openssl rand -base64 32`). The bootstrap requires only `DATABASE_URL`; it does not require a default account or public signup.

### Environment and operational security

- Required server-only variables: `DATABASE_URL`, `BETTER_AUTH_SECRET` (at least 32 random characters), and `BETTER_AUTH_URL` (a valid canonical HTTP(S) URL; HTTPS is enforced in production). Startup fails clearly if auth configuration is missing or invalid. Existing PostgreSQL and optional pool variables remain as described in `.env.example`.
- `TEST_DATABASE_URL` is optional and must point to a separate disposable database, not `DATABASE_URL`. The isolated database `keva_hotel_auth_test_20261222_214831` was created for verification with all migrations applied; the variable was set only for the test commands and should be configured locally for repeat runs. The regular authorization unit tests run without PostgreSQL.
- Better Auth's request limiter uses PostgreSQL. No forwarded headers are trusted by default (`ipAddressHeaders: []`), which safely places clients in a shared per-path bucket until proxy settings are known. Configure `BETTER_AUTH_IP_ADDRESS_HEADER` only for a header the trusted proxy overwrites, and prevent direct access to the origin. When using an `X-Forwarded-For` chain, production also requires exact proxy IPs/CIDRs in `BETTER_AUTH_TRUSTED_PROXIES`; arbitrary forwarded headers are never trusted implicitly. The test suite's `x-test-client-ip` header is set only for its direct in-process test requests and is not a production default.
- Password reset/email delivery and MFA are not configured because no transactional email provider or MFA policy has been selected. No account-management UI exists yet. Production HTTPS, secret provisioning, proxy addresses, migration deployment, and recovery procedures remain operational setup requirements.
