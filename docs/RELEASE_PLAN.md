# GLOBABOX — release plan for the professional rebuild

**Status: NOT RELEASED.** Production (`globabox.com`, Worker `globabox-com`, D1 `globabox-db`) is untouched.
Every production step below requires the owner's explicit written approval.

## 1. What changes in the database (migration `0002`)

File: `cloudflare/migrations/0002_runtime_tables_reviews_sessions.sql`. Additive only: no `DROP`,
no `DELETE`, no `UPDATE` of products, orders or customers.

| Change | Effect on existing data |
| --- | --- |
| `CREATE TABLE IF NOT EXISTS` for `category_overrides`, `store_settings`, `product_media`, `integration_diagnostics`, `product_reviews` | Same definitions the Worker already created at runtime. Existing tables and rows are untouched. |
| `ALTER TABLE product_reviews ADD COLUMN status` (default `pending`) + `moderated_at` | Reviews already stored become **pending**: hidden from customers until approved in *Admin → Avis clients*. Nothing is deleted. |
| New table `admin_sessions` | Server-side, revocable admin sessions. Existing admin cookies stop working → the admin logs in again once. |
| Index `idx_orders_reference` (expression on the order reference) | Faster, constant-time customer tracking. |
| Index `idx_reviews_product_status` | Faster approved-review lookups. |

Verified locally on a copy that reproduces the production shape (tables created by the old Worker,
existing products, orders, media and reviews): row counts identical before/after, the old review is
`pending`, and order tracking uses the new index.

### Behaviour if the code is deployed before the migration

- Reviews: customers see no reviews and new review submissions return "temporarily unavailable" (503).
  No unmoderated content is ever shown.
- Admin login: the Worker creates the `admin_sessions` table itself (`CREATE TABLE IF NOT EXISTS`,
  identical definition), so admin access keeps working.

Recommended order anyway: **backup → migration → deploy**.

## 2. Staging (allowed now, isolated)

```bash
# Uses globabox-staging-db only (see wrangler.staging.jsonc)
npx wrangler d1 export globabox-staging-db --remote --output staging-before-0002.sql   # keep locally, never commit
npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --remote
npx wrangler deploy --config wrangler.staging.jsonc
```

Staging checks (test.globabox.com): admin login/logout and replay of a logged-out cookie, product with
2 options, cart with two variants of one product, checkout with required city (499 DH → 35 DH,
500 DH → free), order visible in admin with its variant, customer tracking with history, review
submitted → pending → approved → visible.

Staging now has its own rate-limit namespaces (`71131`, `71132`), separate from production (`71121`, `71122`).

## 3. Production (only after owner approval)

1. Confirm in Cloudflare → Workers & Pages → `globabox-com` → Settings → Builds which branch auto-deploys.
   If merging into `main` deploys automatically, **do not merge** until steps 2–4 are ready.
2. Backup: `npx wrangler d1 export globabox-db --remote --output globabox-db-YYYYMMDD.sql`
   and test the restore into a throwaway local database:
   `npx wrangler d1 execute restore-test --local --file globabox-db-YYYYMMDD.sql`. Keep the file off Git.
3. Apply migration 0002: `npx wrangler d1 migrations apply DB --remote` (production config).
   If D1 reports 0001 as not applied (it was run from the console), that is safe: 0001 only uses
   `CREATE … IF NOT EXISTS`.
4. Merge the PR (or deploy) and verify on globabox.com: catalogue, product page, checkout with a
   clearly labelled test order that the owner then archives, admin login, tracking.

## 4. Rollback

- Code: Cloudflare → `globabox-com` → Deployments → roll back to the previous version
  (the previous `main` commit is `5fbec02`). The old code ignores the new columns and tables.
- Data: migration 0002 is additive, so the old code keeps working with the migrated database.
  A full restore from the step-2 export is only needed in case of data corruption, and only with the owner.
- Reviews that were set to `pending` can be approved again from the admin; no review text is lost.
