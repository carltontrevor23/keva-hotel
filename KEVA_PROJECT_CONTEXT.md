# KEVA_PROJECT_CONTEXT.md

> **Purpose**: Single source of truth for developing the **Keva Hotel (Uganda)** web application by extending the existing Next.js template (`aurelia-hotel-template`).
> **Core Engineering Principle**: Extend and adapt existing working UI, layout, and component structure rather than rewriting from scratch. Do not introduce unnecessary dependencies.

---

## 1. Project Overview

Keva Hotel is a hotel website and booking platform in **Uganda**, built on top of the existing `aurelia-hotel-template` Next.js App Router codebase.

- **Primary Technical References**:
  - Current codebase (`src/`, `public/`, root config files)
  - Audit report (`keva_hotel_audit.md`)
- **Non-Assumption Rule**: Room categories, room quantities, physical unit counts, and rates are **not yet finalized**. All catalog, availability, and pricing features must be **database-driven** with zero hardcoded room counts or prices.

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
| **Pages / Content** | Retain core hotel pages and add a dedicated **Conference** page (`/conference`). |
| **Catalog Flexibility** | Room inventory and categories are unknown; schema and UI must support dynamic room types and variable unit counts. |
| **Visual System** | Retain the existing template's editorial aesthetic and colour palette (`#FBF9F4` ivory, `#F2ECE1` linen, `#1A1A1A` ink, `#E7E1D6` stone border, `#A8884F` brass accent — adjusted only where needed for WCAG text contrast) and reuse suitable components. |

### 2.2 Proposed Technical Architecture

| Layer | Existing / Proposed Choice | Compatibility & Notes (Verified Against Repo) |
| --- | --- | --- |
| **Framework** | `next@16.2.9` (App Router) | Already installed. Uses `proxy.ts` instead of `middleware.ts`. CLI has **no** `next lint` command. |
| **UI Runtime** | `react@19.2.0`, `react-dom@19.2.0` | Already installed. Server Components by default; `"use client"` only for interactive leaves. |
| **Language** | `typescript@^5` (`strict: true`) | Already installed (`tsconfig.json` path alias `@/*` → `./src/*`). `tsc --noEmit` passes cleanly. |
| **Styling** | `tailwindcss@^4`, `@tailwindcss/postcss@^4` | Already installed. CSS-first setup in `src/app/globals.css` (`@import "tailwindcss";`). |
| **Database & ORM** | **PostgreSQL + Prisma 7.10.1** | **Configured** via [prisma.config.ts](file:///c:/Users/ayeba/Desktop/keva-hotel/prisma.config.ts), `@prisma/adapter-pg` + `pg`, generated client in `src/generated/prisma`, and singleton in [src/lib/prisma.ts](file:///c:/Users/ayeba/Desktop/keva-hotel/src/lib/prisma.ts). Initial catalog schema in [prisma/schema.prisma](file:///c:/Users/ayeba/Desktop/keva-hotel/prisma/schema.prisma) (`RoomCategory`, `Room`, `Amenity`, `RoomCategoryAmenity`, `ConferenceSpace`, `Offer`). Execute queries only on the server (never pass raw `PrismaPromise` directly to React 19 client `use()`). |
| **Validation** | **Zod** | Proposed. Single schema source for form inputs, API payloads, Server Actions, and environment variables. |
| **Backend API** | **Next.js Route Handlers & Server Actions** | Proposed. Server Actions for UI mutations/forms; Route Handlers (`src/app/api/*`) for webhooks, availability queries, and external callbacks. |
| **Authentication** | **Auth.js (`next-auth@beta` / v5) or Better Auth** | Proposed. *Compatibility note*: `next-auth` v5 remains under `@beta` and project stewardship transitioned toward Better Auth; verify React 19 / Next.js 16 peer compatibility before installing. Enforce auth checks in Data Access Layer / Server Actions / Route Handlers—never rely solely on `proxy.ts`. |
| **Testing** | **Vitest** (unit/integration) + **Playwright** (E2E) | Proposed. Next.js 16 also includes `next/experimental/testmode` with Playwright default. |
| **Linting** | `eslint@^9` + `eslint-config-next@16.2.9` | **Configured** via flat config ([eslint.config.mjs](file:///c:/Users/ayeba/Desktop/keva-hotel/eslint.config.mjs)) using `core-web-vitals` + `typescript` presets and `"lint": "eslint ."` in `package.json`. |

### 2.3 Unresolved Questions & Pending Decisions

These items must be confirmed by stakeholders before or during early implementation—**do not invent values**:

1. **Hotel & Catalog Data**: Official Keva Hotel address, phone numbers, email addresses, map coordinates, check-in/check-out times, room categories, physical room counts, max occupancy rules (adults/children), and nightly/seasonal UGX rates.
2. **Commercial Rules**: VAT/local hotel levy/service fee rules, Mobile Money/card deposit vs. full prepayment policy, cash-at-hotel hold expiration window, and cancellation policy terms.
3. **Uganda Payment Gateway**: Choice of payment aggregator/provider supporting Uganda Mobile Money (MTN MoMo / Airtel Money) and Visa/Mastercard (e.g., Flutterwave, Pesapal, DPO, Yo! Payments, or direct APIs).
4. **Infrastructure & Services**: Managed PostgreSQL host, deployment target (Vercel vs. VPS/Docker), transactional email provider (e.g., Resend, Postmark, SES), and object storage for admin-uploaded room/conference photos (e.g., S3, Cloudflare R2, Cloudinary).
5. **Existing Template Subpages**: Whether `/events` and `/weddings` remain separate alongside `/conference` or are consolidated, and whether the footer newsletter signup is kept or removed.
6. **Media & Brand Assets**: Licensed Keva Hotel photography to replace the 30 Aurelia demo JPGs, plus Keva logo/wordmark and favicon (`src/app/icon.svg`).
7. **Git Housekeeping**: Reason for the pre-existing uncommitted diff in `package-lock.json`.

---

## 3. Existing Codebase Structure & Conventions

### 3.1 Directory Layout

```text
keva-hotel/
├── .env.example                    # Placeholder env vars (DATABASE_URL, PG_POOL_MAX)
├── eslint.config.mjs               # ESLint v9 flat config (next core-web-vitals + typescript)
├── next.config.ts                  # Currently: { images: { unoptimized: true } }
├── package.json                    # Scripts: dev, build, start, lint (eslint .)
├── postcss.config.mjs              # @tailwindcss/postcss
├── prisma.config.ts                # Prisma 7 CLI config (schema, migrations, DATABASE_URL)
├── tsconfig.json                   # strict: true, @/* -> ./src/*
├── prisma/
│   └── schema.prisma               # PostgreSQL catalog models (generated to src/generated/prisma)
├── public/images/                  # 30 .jpg files (16.18 MB total, all referenced)
└── src/
    ├── generated/prisma/           # Generated Prisma 7 client (gitignored, ESLint-ignored)
    ├── lib/
    │   └── prisma.ts               # Server-only PrismaPg + pg.Pool dev singleton
    ├── app/
    │   ├── globals.css             # @import "tailwindcss";
    │   ├── icon.svg                # Aurelia "A" SVG favicon (replace for Keva)
    │   ├── layout.tsx              # RootLayout: Fraunces + Inter fonts, Nav, <main>, Footer
    │   ├── page.tsx                # / (Home + #book BookingBar)
    │   ├── rooms/page.tsx          # /rooms (4 hardcoded rooms)
    │   ├── amenities/page.tsx      # /amenities (5 hardcoded amenities)
    │   ├── gallery/page.tsx        # /gallery (16-tile grid)
    │   ├── offers/page.tsx         # /offers (3 hardcoded packages)
    │   ├── events/page.tsx         # /events (spaces + buyout)
    │   ├── weddings/page.tsx       # /weddings (ceremony/reception/buyout)
    │   └── contact/page.tsx        # /contact (NAP + UI-only enquiry form + map placeholder)
    └── components/hotel-template/
        ├── AureliaNav.tsx          # Client: fixed header, hover dropdowns, mobile menu, Reserve event
        ├── AureliaFooter.tsx       # Server: brand, dead newsletter UI, explore links, NAP, SUUR credit
        ├── BookingBar.tsx          # Client: 2-month range calendar + Adults/Children/Rooms steppers
        ├── PageHero.tsx            # Server: 58vh subpage hero with Parallax
        ├── Parallax.tsx            # Client: scroll listener + React state translate3d
        └── ParallaxImage.tsx       # Server: aspect-ratio wrapper around Parallax + <img>
```

### 3.2 Established Conventions

- **Rendering Model**: Pages (`src/app/**/page.tsx`), `RootLayout`, `PageHero`, `ParallaxImage`, and `AureliaFooter` are **Server Components**. Only `AureliaNav`, `BookingBar`, and `Parallax` use `"use client"`. Maintain this server-first boundary.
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
- **TypeScript**: Maintain `strict: true` (`@/*` → `./src/*`); no `any` in domain, API, or database layers. Validate all external/user inputs with Zod.
- **Tailwind CSS v4**: Keep `@import "tailwindcss";` in `src/app/globals.css`. Define Keva palette and font tokens in a `@theme` block rather than repeating arbitrary hexes or inline font `style` objects.
- **Code Organization**: Keep `src/app/**/page.tsx`, Route Handlers (`src/app/api/**`), and Server Actions thin—delegate business logic, DB queries, pricing, availability, payments, and email to `src/lib/`.
- **Environment Variables**: Never commit `.env` or `.env.local`; document all required keys in `.env.example`. Keep secrets (`DATABASE_URL`, payment keys, auth secrets) server-only without `NEXT_PUBLIC_` prefix, and validate required env vars at startup/access with Zod.
- **Error Handling**: Add App Router boundaries (`not-found.tsx`, `error.tsx`, `global-error.tsx`). Return structured typed results (`{ ok: true, data } | { ok: false, error }`) from Server Actions and consistent HTTP status codes + sanitized JSON errors from Route Handlers—never expose raw stack traces or DB internals to clients.
- **Money**: Store all UGX amounts as **integers** (no floating-point arithmetic). Format for display via `Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0 })`.
- **Dates & Timezone**: Represent stay check-in/check-out dates as calendar dates (`YYYY-MM-DD`, half-open interval `[checkIn, checkOut)`) anchored to Uganda local time (`Africa/Kampala`, UTC+3).

### 5.2 Security Considerations
- **Authoritative Server Pricing**: Never trust totals, discounts, or room rates submitted by the client; always recompute totals server-side from database rates/offers.
- **Double-Booking Prevention**: Check availability and create reservation holds inside an **atomic PostgreSQL transaction** (e.g., `SERIALIZABLE` or row-level locks on room inventory) with TTL expiration for unpaid Mobile Money/card holds.
- **Payment Webhooks**: Verify gateway cryptographic signatures, enforce idempotency keys, and reconcile payment status transitions (`PENDING` → `PAID` / `FAILED`) server-side only.
- **Auth & RBAC**: Protect all `/admin` pages, Server Actions, and admin API routes at the data-access/handler layer (not only in `proxy.ts`). Use HTTP-only, `Secure`, `SameSite` session cookies.
- **Public Endpoints**: Rate-limit and spam-protect `/contact` enquiries, newsletter (if kept), and booking creation. Use unguessable booking reference + verification token/email for `/bookings/[reference]` lookups—never expose guest PII via sequential IDs.
- **HTTP Headers**: Configure security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` / CSP) in `next.config.ts`.

### 5.3 Accessibility Expectations (WCAG 2.1 AA)
- **Fix Verified Contrast Failures**: Current `#A8884F` text on `#FBF9F4` (`3.17:1`), `#F2ECE1` (`2.84:1`), and `#FFFFFF` (`3.33:1`), as well as `#1A1A1A/40–55` on ivory (`2.49–3.85:1`) and `#FBF9F4/40` on `#1A1A1A` (`3.67:1`), fail WCAG AA (`4.5:1` for normal text). Darken brass text on light surfaces and raise muted text opacity to compliant ratios while preserving the palette's visual tone.
- **Keyboard & ARIA**: Add a skip-to-content link in `layout.tsx`; make nav dropdowns keyboard-accessible (`onFocus`/click/Escape + `aria-expanded`); add `aria-label` to `<nav>` landmarks; add `role="dialog"`, `aria-expanded`, and Escape handling to `BookingBar` popovers; associate `<label>`/`aria-label` with all form inputs; replace generic `alt="Aurelia"` on gallery images with descriptive `alt` text.

### 5.4 Testing Practices
- **Unit Tests (Vitest)**: UGX nightly pricing engine, seasonal/offer calculations, tax/fee rounding, date-interval overlap (`[checkIn, checkOut)`), and Zod schemas.
- **Integration Tests**: Availability queries, atomic reservation transactions (concurrent booking race conditions), and payment webhook idempotency.
- **E2E Tests (Playwright)**: Availability search → room selection → checkout (Mobile Money / Card / Cash at hotel) → booking confirmation; contact enquiry submission; admin login and inventory/rate updates.
- **Quality Gate**: Fix `npm run lint` (ESLint v9) and require `tsc --noEmit`, lint, and test suites to pass before merging feature phases.
