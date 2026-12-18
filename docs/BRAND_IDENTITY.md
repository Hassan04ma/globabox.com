# GLOBABOX — Brand & storefront guide

## Brand
GLOBABOX is a Moroccan online fashion, beauty and accessories store.

- Logo (header): `/brand/globabox-logo.svg` — GB monogram (gold) + GLOBABOX wordmark (brown), transparent.
- Logo with tagline (footer): `/brand/globabox-logo-tagline.svg`
- Monogram: `/brand/globabox-mark.svg`; favicons: `/brand/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`, `/brand/icon-192.png`, `/brand/icon-512.png`
- Palette: White `#FFFFFF` · Ivory `#F7F3ED` · Champagne gold `#B89455` (accents, icons; `#8F6F3C` when white text sits on gold) · Dark warm brown `#59483B` (text, primary buttons)
- No black, navy or dark-blue backgrounds. Official brand-icon colors (WhatsApp, Facebook, Instagram, TikTok, YouTube, Google Maps, Gmail) are the only exception — see `src/components/BrandIcons.tsx`.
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
