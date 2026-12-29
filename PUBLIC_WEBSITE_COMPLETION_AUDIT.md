# Keva Hotel Public Website Completion Audit

**Scope:** Read-only audit of the public website, assets, contact details, booking journey and conference-related public surfaces. No application or database changes were made for this audit.

## 1. Public page assessment

### Homepage — `/`

**Implemented:** Responsive editorial homepage using the existing hero, parallax, room-card, experience, dining, gallery-strip and closing-call-to-action components. It links to Rooms, Amenities and Gallery. The closing “Check Availability” link points to `/#book`.

**Incomplete/template content:** `src/app/page.tsx` still identifies Aurelia, Costiera, Italy and a Mediterranean cliffside property. It claims 22 rooms, sea views, an infinity pool, boat trips, restaurant/cellar services and press coverage by named publications. The room teaser presents Sea View Suite, Cliffside Villa and Garden Room with unverified room features. These are not Keva-confirmed facts. The image alt text also says Aurelia or describes demo scenes.

**Missing:** Approved Keva homepage copy, licensed Keva photographs, accurate verified amenities and service descriptions, and confirmed press mentions (or removal of the press section). Current image files are listed in section 2.

**Before launch:** Replace the demo copy and press claims; replace the hardcoded room teaser labels/details with approved Standard/Deluxe facts or link directly to the database-backed Rooms page. Wire the homepage booking bar and header Reserve button to the public request flow. The closing CTA currently lands at the booking bar, whose “Check Availability” button does nothing.

### Rooms — `/rooms`

**Implemented:** `src/app/rooms/page.tsx` uses `getPublicRoomCatalogue()` in `src/lib/public-room-catalogue.ts` to render Standard and Deluxe category facts, indicative UGX ranges, reported room counts, bed sizes, category descriptions, configured amenities and a booking-request link. It does not show physical room identifiers. The CTA links to `/book?category=...`.

**Incomplete:** Category photos, descriptions and amenities come from `RoomCategory.imageUrl`, description fields and `RoomCategoryAmenity` relations. A missing URL displays an intentional placeholder. Homepage static room photos do not feed this page. `src/app/book/page.tsx` separately reads active categories from PostgreSQL, so booking requests depend on those category rows being present.

**Missing:** Approved Standard and Deluxe photographs stored/referenced through each category’s `imageUrl`; verified per-category amenity assignments and descriptions where desired. Do not add unapproved amenity claims. There are no static files named for the confirmed Standard and Deluxe categories.

**Before launch:** Confirm the database category records and image URLs, check the rendered crop on mobile, and make sure the request form’s category choices match the active catalogue. The current text correctly says rates are indicative and the request does not confirm availability.

### Amenities — `/amenities`

**Implemented:** `src/app/amenities/page.tsx` presents five alternating image-and-copy sections using `PageHero` and `ParallaxImage`.

**Incomplete/template content:** Spa, infinity pool, restaurant, cellar/bar and private sea access, including detailed service descriptions, are hardcoded Mediterranean template content. They are not validated as Keva amenities. The page title metadata still says Aurelia.

**Missing:** Keva-approved amenity list, descriptions and matching photographs. Project context only reports room facilities (TV, air conditioning, shower, toilet and wardrobe) without confirming which category has which facility; it does not confirm a Keva spa, pool, restaurant, cellar, bar or private beach.

**Before launch:** Replace with confirmed hotel/property facilities or remove unconfirmed sections. Do not transfer the reported room facilities into property amenities without confirmation.

### Gallery — `/gallery`

**Implemented:** `src/app/gallery/page.tsx` displays a responsive 16-tile portrait grid. It reuses image files from rooms, home, amenities, offers, weddings and the gallery set.

**Incomplete/template content:** All sources are template/demo files. The hero eyebrow and every tile alt text say “Aurelia”; alt text is not descriptive. Several gallery images also appear elsewhere and need to be selected with those shared crops in mind.

**Missing:** Approved Keva photos and descriptive alt text. No upload/management system is present or needed for manual replacement.

**Before launch:** Replace the referenced files in place, use Keva-specific descriptive alt text, and verify that the gallery and homepage crops still show the subject.

### Offers — `/offers`

**Implemented:** `src/app/offers/page.tsx` renders three cards and links each “Book” CTA to `/#book`.

**Incomplete/template content:** The Romance, Long Escape and Spa Retreat packages, benefits, euro prices, Champagne, meals, spa treatments, late checkout and “7 nights for the price of 5” are hardcoded template claims. They conflict with unresolved Keva service pricing and discount rules in `KEVA_PROJECT_CONTEXT.md`. The linked booking bar is not operational.

**Missing:** Management-approved offers, exact UGX prices, inclusions, validity and discount rules. Do not publish indicative room price bands as fixed package rates.

**Before launch:** Hide the page/cards until offer facts are approved, or replace them with approved non-priced information. Do not show the present rates or inclusions as Keva offers.

### Contact — `/contact`

**Implemented:** `src/app/contact/page.tsx` has a contact-information column, enquiry-form visual shell and map placeholder.

**Incomplete/template content:** Address, phone, reservation email, event email, travel time and map text are fictional Italy/Aurelia information. The enquiry controls are not a `<form>` and the Send enquiry button is `type="button"` without a handler. Inputs rely on placeholders rather than associated labels. Event/Wedding options need confirmation if those services remain offered.

**Missing:** Official Keva telephone, WhatsApp, email, physical address, map pin/link, travel directions and a functioning contact submission route. Those values are explicitly unresolved in project context.

**Before launch:** Replace every demo value, provide an actual map link/embed only after the location is confirmed, and connect or clearly remove the nonfunctional enquiry UI. Use labels and an accessible success/error response.

### Public navigation and footer

**Implemented:** The shared public frame (`src/components/layout/PublicSiteFrame.tsx`) renders `AureliaNav` and `AureliaFooter` on non-dashboard routes. Desktop navigation has Rooms, Experience, Celebrations and Contact groups; mobile navigation lists Rooms, Amenities, Gallery, Offers, Weddings, Events and Contact.

**Incomplete/template content:** The brand is AURELIA. “Reserve” dispatches `aurelia:open-booking`; only the homepage mounts `BookingBar`, so Reserve on other pages has no booking widget to open. Desktop dropdowns are hover-only. The mobile toggle does not expose `aria-expanded`. Footer has a dead newsletter field/button, fictional contact details, template credit and “fictional demo property” copy.

**Before launch:** Rebrand the shared header/footer, remove or wire the newsletter, replace footer contact data, repair Reserve for every route, and make dropdown/toggle interaction keyboard accessible. Check all public links after conference/event decisions.

### Public booking journey — `/rooms` → `/book`

**Implemented:** Room category CTAs carry a category slug into `src/app/book/page.tsx`. `src/components/booking/BookRequestForm.tsx` collects stay dates, category, room quantity, adult/child counts and guest name/email/phone; it provides a review step. `src/app/book/actions.ts` calls the server-side request service. The guest receives a request reference and pending-review message. The form correctly discloses that availability is not checked and no room is reserved.

**Incomplete:** The homepage `BookingBar` and header Reserve controls are nonfunctional. The form is a request workflow, not live availability search or instant confirmation. No public booking lookup/change/cancellation flow is present. There is no guest account system. No policy text for confirmation, cancellation, payment or privacy is linked from the flow.

**Before launch:** Keep the pending-request promise clear; route every public booking CTA into `/book` or a genuinely working date/category flow. Confirm operational contact and guest-data/privacy wording. Do not label requested dates as available.

## 2. Image placement checklist

There are 30 JPEGs in `public/images/` (about 16.96 MB total). Existing static references use `.jpg`; replacing a file’s contents while preserving its exact filename, path and JPEG extension needs no code or database reference change. Export actual JPEG data (not WebP/PNG content renamed `.jpg`). The application uses `object-cover` and parallax crops, so keep the main subject away from edges.

Recommended sizes below are source-image targets based on the rendered aspect ratio, not measured current file dimensions. For a file reused in multiple placements, follow the widest/largest recommendation and keep the important subject crop-safe.

| Page/section | Current placeholder image | Exact file path | Replacement photograph |
| --- | --- | --- | --- |
| Homepage hero | `home-hero.jpg` | `public/images/home-hero.jpg` | Keva exterior, entrance or strongest approved establishing view. Full-screen crop; landscape 3:2 or wider, ideally about 2400 × 1600 px. Direct overwrite: **yes**. |
| Homepage welcome | `home-welcome.jpg` | `public/images/home-welcome.jpg` | Accurate Keva room/interior or welcoming property detail. Rendered 4:5 portrait; about 1600 × 2000 px. Also appears in Gallery. Direct overwrite: **yes**. |
| Homepage room teaser (currently “Sea View Suite”) | `room-seaview.jpg` | `public/images/room-seaview.jpg` | Real Keva room image, preferably Standard if this card is repurposed to Standard. Rendered 3:4 portrait; about 1500 × 2000 px. The card label and copy also need replacement; image overwrite alone does not remove the fictional room claim. Also see `room-seaview-detail.jpg` in Gallery. |
| Homepage room teaser (currently “Cliffside Villa”) | `room-villa.jpg` | `public/images/room-villa.jpg` | Real Keva room image, preferably Deluxe if this card is repurposed to Deluxe. Rendered 3:4 portrait; about 1500 × 2000 px. Card copy/name must also change. Also see `room-villa-detail.jpg` in Gallery. |
| Homepage room teaser (currently “Garden Room”) | `room-garden.jpg` | `public/images/room-garden.jpg` | A second approved Standard/Deluxe or room-detail photograph if the three-card layout is retained. Rendered 3:4 portrait; about 1500 × 2000 px. Card name/copy must also change. Also see `room-garden-detail.jpg` in Gallery. |
| Homepage Experiences panel | `home-experiences.jpg` | `public/images/home-experiences.jpg` | An approved Keva property, grounds or verified nearby experience photo. Wide 70vh crop; about 2400 × 1600 px. Direct overwrite: **yes**. |
| Homepage dining highlight | `home-dining-teaser.jpg` | `public/images/home-dining-teaser.jpg` | Only use a real Keva dining photo if the dining service and depicted offer are confirmed; otherwise remove/repurpose the section. Rendered 3:2 landscape; about 1800 × 1200 px. Also appears in Gallery. |
| Homepage gallery strip and Gallery tile | `gallery-1.jpg` | `public/images/gallery-1.jpg` | Any approved Keva property/room/guest-experience image. Square on homepage and 4:5 on Gallery; use a crop-safe portrait source about 1800 × 2250 px. Direct overwrite: **yes**. |
| Homepage gallery strip and Gallery tile | `gallery-2.jpg` | `public/images/gallery-2.jpg` | Approved Keva photo; keep the subject centered for square and portrait crops. About 1800 × 2250 px. Direct overwrite: **yes**. |
| Homepage gallery strip, Gallery hero and Gallery tile | `gallery-3.jpg` | `public/images/gallery-3.jpg` | Approved strong property image that also works as a wide hero. About 2400 × 1600 px; keep subject central for portrait/square crops. Appears in all three named places. Direct overwrite: **yes**. |
| Homepage gallery strip and Gallery tile | `gallery-4.jpg` | `public/images/gallery-4.jpg` | Approved Keva photo, crop-safe for square and portrait. About 1800 × 2250 px. Direct overwrite: **yes**. |
| Homepage gallery strip and Gallery tile | `gallery-5.jpg` | `public/images/gallery-5.jpg` | Approved Keva photo, crop-safe for square and portrait. About 1800 × 2250 px. Direct overwrite: **yes**. |
| Homepage gallery strip and Gallery tile | `gallery-6.jpg` | `public/images/gallery-6.jpg` | Approved Keva photo, crop-safe for square and portrait. About 1800 × 2250 px. Direct overwrite: **yes**. |
| Homepage closing CTA and Amenities hero | `amenity-pool.jpg` | `public/images/amenity-pool.jpg` | Only if Keva has a pool and it is approved for public promotion; otherwise replace the section’s image/content. Used in wide hero/callout crops; about 2400 × 1600 px. Direct overwrite: **yes**, but it does not correct the pool claim. |
| Amenities section and Gallery tile | `amenity-spa.jpg` | `public/images/amenity-spa.jpg` | Only a real spa photo if Keva confirms a spa; otherwise remove/repurpose the spa section. 3:2 feature plus 4:5 gallery crop; about 1800 × 2250 px. |
| Amenities section | `amenity-restaurant.jpg` | `public/images/amenity-restaurant.jpg` | Only use if a restaurant offering is confirmed. 3:2 feature crop; about 1800 × 1200 px. |
| Amenities section and Gallery tile | `amenity-bar.jpg` | `public/images/amenity-bar.jpg` | Only use if a bar/cellar offering is confirmed. 3:2 feature and 4:5 gallery crops; about 1800 × 2250 px. |
| Amenities section | `amenity-beach.jpg` | `public/images/amenity-beach.jpg` | Keva exterior/grounds or verified access image; do not imply private sea access. 3:2 feature crop; about 1800 × 1200 px. |
| Contact hero | `contact-exterior.jpg` | `public/images/contact-exterior.jpg` | Keva exterior, identifiable entrance or arrival point. Wide 58vh hero crop; about 2400 × 1600 px. Direct overwrite: **yes**. |
| Events hero and event feature | `events-terrace.jpg` | `public/images/events-terrace.jpg` | Only if the depicted venue and event offering are confirmed. Used as hero and 16:9 feature; about 2400 × 1350 px. If Events is temporarily hidden, no need to replace now. |
| Weddings hero, ceremony feature and Gallery tile | `wedding-ceremony.jpg` | `public/images/wedding-ceremony.jpg` | Only if Keva offers weddings and the actual ceremony location is confirmed. Wide hero, 3:2 and gallery crops; about 2400 × 1600 px. |
| Weddings feature and Gallery tile | `wedding-reception.jpg` | `public/images/wedding-reception.jpg` | Only if reception service is confirmed. 3:2 and 4:5 gallery crops; about 1800 × 2250 px. |
| Gallery tile | `room-seaview-detail.jpg` | `public/images/room-seaview-detail.jpg` | Keva room detail; remove sea-view implications unless true. 4:5 portrait; about 1600 × 2000 px. Direct overwrite: **yes**. |
| Gallery tile | `room-villa-detail.jpg` | `public/images/room-villa-detail.jpg` | Keva room detail; do not imply a villa or plunge pool unless true. 4:5 portrait; about 1600 × 2000 px. Direct overwrite: **yes**. |
| Gallery tile | `room-penthouse-detail.jpg` | `public/images/room-penthouse-detail.jpg` | Keva room detail; remove “penthouse” implication from alt/content if not true. 4:5 portrait; about 1600 × 2000 px. Direct overwrite: **yes**. |
| Gallery tile | `room-garden-detail.jpg` | `public/images/room-garden-detail.jpg` | Keva room detail; remove “garden room” implication if not true. 4:5 portrait; about 1600 × 2000 px. Direct overwrite: **yes**. |
| Offers hero and Romance offer card | `offer-romance.jpg` | `public/images/offer-romance.jpg` | Only if an approved romance offer exists; otherwise hide the offer card/page. Hero plus 3:2 card; about 2400 × 1600 px. Direct overwrite: **yes**, but it does not fix the fictional price/package. |
| Offers card and Gallery tile | `offer-spa.jpg` | `public/images/offer-spa.jpg` | Only if spa and the exact offer are approved; otherwise hide the card. 3:2 and 4:5 crop; about 1800 × 2250 px. |
| Offers card | `offer-longstay.jpg` | `public/images/offer-longstay.jpg` | Only if an approved long-stay offer exists; otherwise hide the card. 3:2 landscape; about 1800 × 1200 px. |
| Not currently referenced | `room-penthouse.jpg` | `public/images/room-penthouse.jpg` | No current public component uses this file. It can be replaced for a future approved use, but replacing it now changes no page. |

**Database-backed room images:** The Rooms page uses `RoomCategory.imageUrl` in PostgreSQL (`prisma/schema.prisma`, `RoomCategory` model; read by `src/lib/public-room-catalogue.ts`; rendered by `src/app/rooms/page.tsx`). These are not resolved from a fixed static filename in the page. If a category URL points to a file under `/images/`, direct replacement of that exact file works; if it points elsewhere, only the stored URL/reference determines the displayed image. If it is null/blank, the page shows its category placeholder. The homepage’s three old room-card images are separate hardcoded static references and do not supply Standard/Deluxe page images.

## 3. Contact information placement checklist

No real Keva contact values should be inferred. Use the placeholders below until management supplies them:

- Telephone: `[HOTEL_PHONE_DISPLAY]`, link value `tel:[HOTEL_PHONE_E164]`
- WhatsApp: `[WHATSAPP_DISPLAY]`, link value `https://wa.me/[WHATSAPP_E164_DIGITS]`
- Email: `[HOTEL_EMAIL]`
- Physical address: `[HOTEL_ADDRESS]`
- Google Maps: `[GOOGLE_MAPS_PLACE_URL]` and an approved map pin/coordinates
- Instagram: `[INSTAGRAM_PROFILE_URL]`
- TikTok: `[TIKTOK_PROFILE_URL]`

| Item | Exact file/location | Current placement | Centralisation and launch action |
| --- | --- | --- | --- |
| Telephone | `src/components/hotel-template/AureliaFooter.tsx`, contact/NAP block | Footer on every public page; currently fictional Italian phone | Duplicated with Contact page. Replace with `[HOTEL_PHONE_DISPLAY]` and `tel:[HOTEL_PHONE_E164]`. |
| Telephone | `src/app/contact/page.tsx`, Reservations block | Contact page; currently fictional Italian phone | Same duplicate. Use the same approved value as footer. |
| WhatsApp | No current public reference found | Not shown | Add only after the hotel supplies/approves its WhatsApp number and link. Prefer to centralise with phone/email. |
| Email | `src/components/hotel-template/AureliaFooter.tsx`, contact/NAP block | Footer on every public page; currently `stay@aurelia.demo` | Duplicated with Contact page reservation email. Replace with `[HOTEL_EMAIL]`. |
| Email | `src/app/contact/page.tsx`, Reservations block | Contact page; currently `stay@aurelia.demo` | Replace with the same central `[HOTEL_EMAIL]`. |
| Event email | `src/app/contact/page.tsx`, Events & Weddings block | Contact page; currently `celebrate@aurelia.demo` | No confirmed separate Keva email. Use a supplied `[EVENTS_EMAIL]` only if approved; otherwise route to `[HOTEL_EMAIL]` or remove the section. |
| Physical address | `src/components/hotel-template/AureliaFooter.tsx`, `<address>` | Footer on every public page; currently Via del Faro / Costiera, Italy | Duplicated with Contact page. Replace with `[HOTEL_ADDRESS]`. |
| Physical address | `src/app/contact/page.tsx`, Address block | Contact page; currently Via del Faro / Costiera, Italy | Replace with exactly the same approved `[HOTEL_ADDRESS]`. |
| Google Maps link/location | `src/app/contact/page.tsx`, “Map — Costiera, Italy” placeholder band | Contact page; not a map and not a link | Replace only after receiving the correct location/pin and `[GOOGLE_MAPS_PLACE_URL]`. No map value is currently centralised. |
| Instagram | No current public reference found | Not shown in navigation, footer or contact page | Add `[INSTAGRAM_PROFILE_URL]` only if the official account is supplied. |
| TikTok | No current public reference found | Not shown in navigation, footer or contact page | Add `[TIKTOK_PROFILE_URL]` only if the official account is supplied. |

**Recommended single source of truth:** a small site-contact configuration module (for example `src/lib/hotel-contact.ts`) consumed by the footer, Contact page and any future header/social links. This is a recommendation only; it has not been created. Keep display strings and link-safe values together to avoid drift.

## 4. Conference offering removal checklist

The repository has no public `/conference` route and no public component querying `ConferenceSpace`. `ConferenceSpace` remains a database model in `prisma/schema.prisma`; preserve it and any records. The internal `Conference Facilities` item in `src/components/dashboard/DashboardShell.tsx` is administrator navigation and is not a public conference page.

For the client’s intended public-facing pause, review these surfaces:

1. `src/components/hotel-template/AureliaNav.tsx`: the desktop “Celebrations” dropdown links to `/events`; mobile navigation also links to `/events`. Remove/disable the Events entry while the facility is unavailable. Keep Weddings only if that separate offering is confirmed.
2. `src/components/hotel-template/AureliaFooter.tsx`: `explore` includes an Events link to `/events`. Remove/disable it for the pause.
3. `src/app/events/page.tsx`: the whole public Events page is promotional and includes terrace/cellar capacities, a full-property buyout and an “Enquire about events” CTA to Contact. These claims are template content and the page does not establish that the conference facility is separate. Temporarily disable/hide this route from public delivery if any of its venue or enquiry content represents the not-ready facility. Preserve the source for later restoration.
4. `src/app/contact/page.tsx`: the enquiry selector contains an “Event” option and the page has an Events & Weddings email block. Remove or disable the Event option and event-specific CTA/contact prompt if guests could use it to enquire about the unavailable facility. Keep generic contact only if it cannot be interpreted as conference booking.
5. Homepage `src/app/page.tsx`: no direct conference or events CTA was found. Its Experiences and Dining sections are separate demo claims and still need ordinary Keva content review.
6. `src/app/weddings/page.tsx`: this is a separate weddings promotion, not a conference route. It contains unverified capacities and a contact CTA; retain only if weddings are confirmed and the content is not promoting the conference room.

There are no conference-specific image references or conference-specific public booking actions. `events-terrace.jpg` is used by the Events page only. Do not remove the Prisma model, admin navigation, or unrelated event/wedding code as part of a reversible public pause.

## 5. Launch blockers

### Critical before public launch

- **Demo identity and claims:** Replace AURELIA, Italy/Mediterranean/sea/cliff descriptions, fictional room names, press mentions, transport timing, and unverified facilities across `src/app/page.tsx`, `src/app/amenities/page.tsx`, `src/app/gallery/page.tsx`, `src/app/offers/page.tsx`, `src/app/contact/page.tsx`, `src/app/events/page.tsx`, `src/app/weddings/page.tsx`, `src/components/hotel-template/AureliaNav.tsx`, `src/components/hotel-template/AureliaFooter.tsx`, and `src/app/layout.tsx` metadata. Replace the template favicon `src/app/icon.svg` too.
- **Offer prices and promises:** `/offers` publishes euro prices, package inclusions, and a long-stay “pay for five” discount. These are unapproved and conflict with unresolved Keva pricing rules. Hide until approved or replace with confirmed content.
- **Contact and enquiry:** Fictional phone/email/address are public. The Contact form does not submit, and the map is placeholder text. Supply real values and make enquiry behavior real or remove the form UI.
- **Booking CTA:** The header Reserve control only dispatches an event handled on the homepage; on other routes it does nothing. The homepage BookingBar’s “Check Availability” button has no action. Route these controls to `/book` or implement a truthful flow. Until actual availability search exists, say “Request dates” and retain the current no-availability-confirmed explanation.
- **Photography:** The static image set is demo content. Replace used image files with approved Keva photos; separately populate/verify `RoomCategory.imageUrl` for the Rooms page. Image replacement alone does not correct accompanying fictional claims.
- **Guest data disclosures:** `/book` collects names, email, phone and stay details. Add the hotel-approved privacy/data handling notice and any required public policy links before accepting live personal data. Payment/cancellation/confirmation wording also needs management approval.
- **Facility readiness:** Pause public Events/conference surfaces as detailed above until the conference facility is ready and claims are confirmed.

### Material but can follow the initial content pass

- `/amenities`, `/events`, `/weddings` and `/offers` contain factual claims and capacities absent from confirmed Keva information; each must be approved or hidden, not merely rebranded.
- Some internal links use plain anchors (`href="/contact"`) instead of Next `Link`; they still navigate but trigger full document loads. Confirm intended availability for Weddings/Events before keeping menu links.
- Room/offer dropdown children point multiple fictional room names to the same `/rooms` page; update labels and category links when reworking the homepage/navigation.

### Accessibility and performance

- `src/components/hotel-template/AureliaNav.tsx` desktop dropdowns are hover-only with no focus interaction; mobile menu toggle lacks `aria-expanded` and keyboard close handling. Add keyboard/focus semantics while retaining the current design.
- `src/components/hotel-template/BookingBar.tsx` popovers do not expose expanded/dialog semantics; their calendar has a fixed 252 px width and should be checked at narrow mobile widths. It currently uses browser-local date helpers while booking dates are intended to be Kampala calendar dates.
- Contact inputs have no programmatic labels. Gallery uses generic `alt="Aurelia"`; replace with meaningful, accurate descriptions. Verify contrast for small muted/brass text against the project’s stated WCAG findings.
- Homepage and shared `PageHero`/`ParallaxImage` use raw `<img>` tags; lint reports image optimization warnings. `next.config.ts` currently sets `images.unoptimized: true`, so the Rooms page’s `next/image` does not get normal Next image optimization either. Resize/compress replacement files to rendered needs and consider image optimization later without changing filenames.
- Parallax effects and image crops should be checked with reduced-motion settings and on narrow/tall devices after photo replacement.
- Current project uses local-system serif/sans font stacks and has no build-time Google Fonts dependency after the recent reliability fix.

## 6. Recommended implementation sequence

1. Obtain one approved content sheet: official Keva name/metadata, address, phone/WhatsApp/email, map pin, social links, facility-by-category facts, weddings/events status, policies, and any rates/offers that management intends to publish.
2. Manually replace the static files listed in section 2, retaining filenames and `.jpg` extensions. Decide each image that is only used by an unapproved section before spending time replacing it. Supply Standard/Deluxe URLs through `RoomCategory.imageUrl` separately.
3. Rebrand shared layout, navigation, footer, metadata and favicon; replace all unsupported page claims and remove/hide unapproved Offers, Amenities, Events and Weddings content.
4. Apply the reversible conference pause to navigation, footer, `/events` public route and Contact’s event enquiry option as appropriate; keep database and admin foundations intact.
5. Wire the header Reserve and homepage CTA into `/book`; remove or relabel the inert BookingBar until it submits a supported request. Keep availability claims accurate.
6. Replace Contact details from one shared configuration source and connect the enquiry form or remove the UI-only controls. Add approved privacy/policy wording for booking requests.
7. Run responsive, keyboard, screen-reader, image-crop and link checks across `/`, `/rooms`, `/amenities`, `/gallery`, `/offers`, `/contact`, `/book`, and any retained `/events` or `/weddings` routes. Recheck the direct routes as well as navigation links.
