# GLOBABOX — DhenBio-inspired natural products storefront

## Store identity
- Public store name: **GLOBABOX**.
- Do not introduce a new brand name, logo, symbol, or visual identity.
- Do not display DhenBio's logo, wordmark, brand name, or copied marketing text.
- Keep the existing GLOBABOX project, Admin, order records, and Cloudflare infrastructure.

## Reference experience
Use https://dhenbio.com/ as the reference for the storefront's page rhythm and shopping experience:
1. Delivery announcement strip.
2. Compact store header with navigation, search, language selector, cart and order tracking.
3. Large editorial hero with natural-product photography and clear shopping actions.
4. Trust/value highlights.
5. Featured collection or bundle only when supported by real active products.
6. Category discovery.
7. Featured products and the full product catalogue.
8. Why shop here / quality and sourcing information.
9. Store story.
10. FAQ and delivery/payment information.
11. Footer with store links and contact details.

Match the reference's warm natural backgrounds, generous spacing, image-led sections, card proportions, and responsive behavior as closely as practical, while keeping original GLOBABOX content and code. This is a design/UX reference, not permission to copy DhenBio's protected assets, logo, exact text, or product photography.

## Catalog and photography
- Public departments are natural and regional products: honey and bee products, amlou and nuts, olive oil and other oils, argan products, dates and dried fruit, spices and herbs, grains/couscous, and regional crafts.
- Use original or properly licensed photography showing Moroccan natural/organic-style products, ingredients, jars, oils, honey, nuts, herbs and regional foods.
- Do not claim a product is certified organic/biological unless the specific product has verified certification.
- Do not invent products, prices, stock, reviews, suppliers, origins, ingredients, weights, or health claims.
- Category imagery may illustrate a department, but product cards must show only actual product photos entered and approved through Admin.
- Keep unrelated legacy catalog items hidden from public browsing while retaining their Admin/order history.

## Commerce and operations
- Preserve existing cart, checkout, cash-on-delivery flow, order persistence, order tracking, Cloudflare Worker + D1 pipeline, Admin authentication, and Admin workspaces.
- Do not change order/auth database schemas as part of this visual update.
- Keep old order references trackable.
- Do not merge to production, change DNS/domain, or deploy production without explicit approval.

## Release checks
- Run lint, unit tests, local D1 tests, Cloudflare build and deploy dry-run.
- Verify Arabic RTL and responsive layouts.
- Manually test product details, cart, COD checkout, order tracking and Admin on Cloudflare Staging before release.
