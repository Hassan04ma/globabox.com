# GLOBABOX — Terroir Rebrand Technical Plan

**Status:** Planning baseline only — no storefront, database, or production deployment changes have been made.
**Target branch:** `feature/globabox-terroir-rebrand`
**Baseline commit:** `e7b92f3b0bc8dd79e6a96c44901c1f03184005c2`
**Baseline source:** `feature/product-measurements-20261126` (stacked on the open AI Sales Studio work)
**Production protection:** `main`, the current production Worker, the current production D1 database, and the live domain must remain unchanged until explicit release approval.

## 1. Approved product direction

- Brand: **GLOBABOX**
- Positioning: **Trésors du Terroir Marocain**
- Tagline: **خيرات المغرب، من المنتج إلى دارك.**
- Scope: natural, agricultural, traditional food, personal-care products, and products from Moroccan cooperatives.
- Visual direction: premium, restrained Moroccan editorial style; olive green, natural beige, warm gold, charcoal; genuine product photography; Arabic RTL, French, and English.
- No unsupported "Bio/organic", health, origin, certification, ingredient, quality, or production claims. Claims must be backed by supplier documents or reliable product labeling.

## 2. Repository and release safety

- Work only on `feature/globabox-terroir-rebrand`.
- Do not commit to `main`, merge PRs, change DNS, or deploy to the live Worker as part of this work.
- Keep the current production D1 database `globabox-db` and its data untouched.
- Preserve the existing production Worker configuration and secrets.
- Do not reuse the old store's products, customers, or orders in the new store database.
- Keep all original repository history and existing branches.
- The baseline includes the open AI Sales Studio and product-options work. These features are not assumed production-ready; verify their build, tests, staging behavior, and security before relying on them.

## 3. Data isolation decision

Create a **new, empty Cloudflare D1 database** for the Terroir store. Do not copy or migrate any old products, customers, orders, reviews, or inventory.

Proposed logical separation:
- Existing production database: remains connected to the current production environment and is not modified.
- New Terroir database: separate database ID and binding, used only by the Terroir staging environment initially.
- Production cutover to the new database is a later, explicit release decision after acceptance tests and backup verification.

Never place Cloudflare account credentials, API tokens, admin passwords, or session secrets in this repository. Database IDs are environment configuration, not credentials; use the actual new database ID only after it has been created.

## 4. Storefront conversion scope

Replace the general-products positioning with these initial departments:
1. Argan oil and argan products.
2. Natural honey.
3. Saffron, spices, and culinary herbs.
4. Amlou, zmita, couscous, grains, and traditional foods.
5. Agricultural and pantry products (for example olive oil, dates, and legumes when sourced).
6. Aromatic and dried plants.
7. Natural personal-care products.
8. Moroccan cooperatives and producer collections.
9. Gift boxes and curated bundles.

Required storefront capabilities:
- Premium responsive home page, category pages, product cards, product detail, search, filters, cart, COD checkout, tracking, contact, legal pages, and customer reviews.
- Arabic RTL, French, and English across all customer-facing copy.
- Product variants for size/weight/packaging with per-variant price and stock where applicable.
- Product origin, region, producer/cooperative, ingredients, net weight, storage guidance, batch/lot, expiry/best-before date, and certification evidence where applicable.
- Product image provenance and usage-rights checks; no placeholder or invented products in production.
- Keep order and tracking flows connected to the same tested API pipeline in the new environment.

## 5. Admin dashboard conversion scope

Preserve existing authenticated admin workflows and add:
- Cooperatives workspace: legal/display name, contact details, region, address, description, documents, verification status, and active/inactive status.
- Producers/suppliers workspace and association with products.
- Product provenance fields: cooperative/producer, origin region, source notes, ingredients, net weight, batch/lot, expiry/best-before, storage, and certification documents/status.
- Inventory and batch tracking; stock must be tracked per product variant/batch where required.
- Product compliance review before publication. "Bio", "organic", certified, health, or origin claims require evidence and merchant approval.
- Product review/publish status and audit trail for edits to important product claims.
- Reports for products, orders, cooperative performance, stock, and expiry alerts.

Do not remove existing order statuses, customer management, exports, tracking, or COD behavior.

## 6. Proposed additive data model

Design and review migrations before applying them to the new D1 database. Keep existing product/order structures backward compatible.

Candidate tables:
- `cooperatives`: id, display_name, legal_name, region, city, address, contact fields, description_json, verification_status, document references, active, timestamps.
- `producers`: id, cooperative_id (nullable), display_name, region, contact fields, notes, active, timestamps.
- `product_provenance`: product_id, cooperative_id, producer_id, origin_region, ingredients_json, net_weight, storage_instructions_json, claims_json, verification_notes, updated_at.
- `product_batches`: id, product_id, variant_id (nullable), lot_code, quantity, received_at, expiry_date, best_before_date, status, timestamps.
- `compliance_documents`: id, cooperative_id/product_id reference, document_type, file reference, issuer, issue/expiry dates, verification_status, verified_at, notes.
- Optional audit log for changes to product claims, price, batch, and publication status.

These are design candidates, not approved SQL yet. Decide foreign keys, indexes, deletion rules, file storage, and migration order after inspecting every current API consumer and the existing D1 schema.

## 7. Technical implementation sequence

### Phase 0 — Baseline and safeguards
- Confirm branch ancestry and record current baseline commit.
- Run dependency install, TypeScript lint, Vite build, Cloudflare build, and existing tests.
- Review open PR #46 and PR #48 changes; close their known verification blockers before production use.
- Confirm no production configuration, database binding, or secret is changed by the new branch.

### Phase 1 — New environment
- Create a new Cloudflare D1 database for Terroir.
- Create a dedicated staging Worker/environment and D1 binding; do not repoint the production Worker.
- Add a clearly named example configuration without real secrets.
- Apply only reviewed migrations to the new empty database.
- Verify that the new database has no legacy products, customers, or orders.

### Phase 2 — Brand and catalog foundation
- Centralize brand text, theme tokens, navigation, categories, and translations.
- Replace general-store categories and merchandising sections.
- Implement premium home page and responsive product/category pages.
- Keep content data-driven and avoid hardcoding fake stock, reviews, discounts, or supplier claims.

### Phase 3 — Cooperative and provenance features
- Add cooperative/producer APIs and Admin workspaces.
- Add product provenance, variant packaging, batch, expiry, and evidence fields.
- Add validation gates for restricted claims and publication.
- Add safe document/image storage and authorization.

### Phase 4 — Orders and operational workflows
- Connect the new environment's catalog, cart, COD checkout, shipping quote, orders, tracking, and admin status lifecycle.
- Verify price/stock server-side; never trust client-submitted totals.
- Test notifications and shipping integrations using staging credentials only.

### Phase 5 — Verification and release
- Unit, API, migration, security, accessibility, localization, mobile, and end-to-end tests.
- Test Arabic RTL and all three languages.
- Test product variants, cooperative association, batch/expiry behavior, evidence validation, COD orders, tracking, and admin workflows.
- Confirm staging uses only the new D1 database.
- Production cutover requires a separate explicit approval; no automatic deployment or DNS change.

## 8. Acceptance criteria

- [ ] `main` and the current production deployment remain unchanged.
- [ ] New Terroir D1 is separate and initially empty.
- [ ] No old-store products, customers, orders, reviews, or inventory are copied.
- [ ] All storefront sections use the new premium Terroir identity.
- [ ] Arabic RTL, French, and English work on desktop and mobile.
- [ ] Product sizes/weights/variants and stock work end to end.
- [ ] Cooperative and producer records can be managed securely in Admin.
- [ ] Provenance, batches, expiry, and evidence are saved and validated.
- [ ] Unsupported Bio/organic/certification/health claims cannot be published as verified facts.
- [ ] COD checkout, shipping quote, order management, and tracking work against the new database.
- [ ] Existing tests and new end-to-end tests pass.
- [ ] No production release occurs without explicit approval.

## 9. Immediate next implementation task

Inspect and document the current source-of-truth data flow (static catalog, D1 product/order APIs, admin authentication, media storage, and Worker bindings). Then prepare the Terroir database migration and staging configuration as separate, reviewable commits. Do not apply migrations to production.
