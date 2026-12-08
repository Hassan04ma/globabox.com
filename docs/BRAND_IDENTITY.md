# JDOOR — Brand and storefront specification

## Brand direction
- Public brand: **JDOOR | جذور**
- Positioning: a Moroccan online shop for regional products and specialties from the Kingdom's regions.
- Brand idea: rooted in the land, close to the people who make and grow the products.
- Arabic strapline: "خيرات من أرض المغرب"
- French strapline: "Les trésors du terroir marocain"
- English strapline: "Rooted in Morocco"
- The word "Bio" must not be used as a product certification claim unless the specific product has a valid organic certification.
- The proposed name is a working identity; check trademark and domain availability before final registration.

## Visual system
- Forest green: #294B35
- Olive: #667A43
- Terracotta: #A66A42
- Warm cream: #F7F3E8
- Sand: #E9E4D5
- Typography: Inter for Latin text, with an Arabic-compatible sans-serif fallback.
- Mood: editorial, natural, warm, premium but approachable; photography-led, generous whitespace, restrained ornament.

## Store experience
- Use DhenBio as a UX and visual reference, not as a source to copy its logo, wording, product photos, or protected assets.
- Homepage: editorial hero, regional collections, category discovery, product storytelling, sourcing/producer section, FAQ, clear delivery and COD information.
- Categories: show only real products assigned to that category.
- Product detail: clear photos, origin/region only when verified, ingredients/materials only when verified, size/weight/format, price, availability, add to cart, and delivery/payment information.
- Cart and checkout: retain the existing Cloudflare Worker + D1 order pipeline and cash-on-delivery flow.
- Tracking: retain the existing order-tracking experience.
- Existing Admin: preserve authentication, orders, customers, products, categories, shipping, and operations workspaces. Update visible brand labels without changing the underlying order/auth schema.

## Catalog integrity
- Do not invent products, prices, stock, reviews, suppliers, certifications, origins, ingredients, or health claims.
- Do not show old unrelated catalog items as JDOOR products.
- Until real regional-product inventory is entered and verified, show a truthful empty-catalog state rather than sample products.
- Use only original or licensed photography and copy.

## Migration and deployment
- Keep the current repository, Cloudflare Workers, D1 data and Admin operational during rebrand work.
- Keep GLOBABOX only as an internal/temporary technical project identifier until the new brand and domain are ready.
- Test the complete storefront and checkout on Cloudflare Staging before changing production DNS/domain.
- Do not merge to production or change the live domain as part of the preview stage.
