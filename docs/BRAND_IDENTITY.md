# GLOBABOX — Brand & storefront guide

## Brand
GLOBABOX is a Moroccan online fashion, beauty and accessories store.

- Logo (header): `/brand/globabox-logo.svg` — GB monogram (gold) + GLOBABOX wordmark (brown), transparent.
- Logo with tagline (footer): `/brand/globabox-logo-tagline.svg`
- Monogram: `/brand/globabox-mark.svg`; favicons: `/brand/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`, `/brand/icon-192.png`, `/brand/icon-512.png`
- Palette: White `#FFFFFF` · Ivory `#F7F3ED` · Champagne gold `#B89455` (accents, icons; `#8F6F3C` when white text sits on gold) · Dark warm brown `#59483B` (text only — never large dark fills)
- No black, navy or dark-blue backgrounds. Official brand-icon colors (WhatsApp, Facebook, Instagram, TikTok, YouTube, Google Maps, Gmail) are the only exception — see `src/components/BrandIcons.tsx`.
- Functional colours (tokens in `src/index.css`, one function each; text meets WCAG AA 4.5:1, icons 3:1):
  - Order now / confirm: green `#247A50`, white text (`.gb-btn-order`) · Current price: `#087653` · Previous price: `#C62828` on `#FFF0B3`, crossed by a diagonal red bar (`.gb-price-old::after`), discount badge red on `#FDECEC` — always through `src/components/Price.tsx`, and only when a real promotion is configured.
  - Add to cart: cream `#FFF9EC`, border `#B89455`, text `#7A5A22` (`.gb-btn-cart`) · Other main buttons: warm gold `#866632` (`.gb-btn-main`).
  - Cart icon: gold `#AD8743` (`#B89455` darkened slightly to reach 3:1 on white) · cart counter green · wishlist `#D9536F`.
  - Icons on pastel discs (`.gb-chip-*`): delivery blue `#2878C8`, cash on delivery and security green, customer service violet `#8060B5`, returns turquoise `#1F8A8A`. WhatsApp keeps `#25D366`.
- Typography: Inter (FR/EN), Cairo (AR), Playfair Display for editorial titles only.
- Homepage slider and social links are edited in Admin → Vitrine (stored in D1 `store_settings`, key `storefront`). Only verified official links are shown.
- Departments: Sacs, Chaussures, Sandales, Foulards (`echarpes`), Lunettes, Montres, Portefeuilles, Bijoux, Parfums (Parfums Homme / Parfums Femme only), plus Femme, Homme and Accessoires.

## Catalog principles
- New general categories: technology, kitchen, beauty, auto, fashion and home organization.
- Keep all existing outdoor categories, product IDs and order data, including old D1 category overrides.
- Merchandising sections must show actual available stock rather than filler/demo products.
- A newly created category with no products must display an honest empty state, not fake inventory.
- Do not import product pictures or text from competitor stores without permission.

## Commerce and trust
- Morocco COD checkout stays backed by Cloudflare Workers + D1; do not change auth or orders schema as part of visual work.
- Shipping is manually organized until the AMEEX integration is verified.
- Existing policies: 35 MAD delivery below 500 MAD; free from 500 MAD unless order quote policy is intentionally revised and tested.
- Never show fake testimonials, unverified reviews, simulated order notifications or fake countdowns.
- Never claim courier handoff, delivery times or cancellation windows without policy confirmation.

## Before merging
1. npm install --no-audit --no-fund
2. npm run lint
3. npx tsx tests/orderQuote.test.ts
4. npx tsx tests/workerApi.test.ts
5. npm run build:cloudflare
6. bash scripts/test-local-d1.sh
7. npx wrangler deploy --dry-run
8. Manual browser/mobile review, incl. Arabic RTL, cart, checkout, admin and categories.
9. Verify staging checkout and product images before production deployment.

## Ownership
GLOBABOX brand artwork here is original and editable SVG; reference store layouts are for broad UX inspiration only.
