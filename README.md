# Aurelia — Hotel Website Template

A free, editorial-luxury boutique-hotel website template. Eight designed pages, a
custom booking widget (date-range calendar + occupancy), scroll parallax, and a fully
responsive, dropdown nav. Built with **Next.js + Tailwind CSS**.

Made by [SUUR](https://suur.io).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Pages
Home, Rooms, Amenities, Gallery, Offers, Events, Weddings, Contact.

## Customize
- **Brand**: the wordmark, palette (`#FBF9F4` ivory / `#1A1A1A` ink / `#A8884F` brass),
  and fonts (Fraunces + Inter) are set in `src/app/layout.tsx` and used via Tailwind
  arbitrary values throughout.
- **Images**: replace the files in `public/images/` (keep the filenames, or update the
  references in the page components).
- **Booking widget**: `src/components/hotel-template/BookingBar.tsx` is a UI shell — it
  posts nowhere. Wire it to your booking engine (SynXis, OPERA, Cloudbeds) by replacing
  the form handler.
- **Copy & rooms/offers data**: edit the arrays at the top of each page in `src/app/`.

## Want it built for your property?
SUUR will customize the brand, wire your real booking engine, and ship it for your
property in a 5-day Sprint — 20 years designing for Marriott, Hard Rock, Loews, and
Edition. → https://suur.io/hotel-website-template

## License
MIT — see [LICENSE](./LICENSE). Use it, change it, ship it. Credit appreciated, not required.
