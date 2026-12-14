# GLOBABOX — security and deployment

Production runtime: `cloudflare/worker.ts` + Cloudflare D1. `server.ts` is a legacy local dev server
(never deployed). Release steps, backup and rollback: `docs/RELEASE_PLAN.md`.

## Server-side protections (Worker)

- Admin sessions stored in D1 (`admin_sessions`): random 256-bit id + HMAC cookie
  (`HttpOnly; Secure; SameSite=Strict; Path=/api`, 12 h). Logout revokes the session server-side.
- Every private endpoint checks the session or `x-admin-api-key`; state-changing admin calls also
  require the store's own `Origin` (CSRF).
- Login and public write endpoints (checkout, tracking, reviews) are rate limited and fail closed
  if the limiter binding is missing. Staging and production use separate limiter namespaces.
- Checkout re-prices everything on the server: product price, variant adjustments, quantity,
  delivery (35 DH < 500 DH, free ≥ 500 DH), city from the delivery list. Tampered totals are rejected.
- Orders are acknowledged only after D1 confirms the write and the read-back matches.
- Customer tracking needs reference + phone; it returns status, dates and totals only (no PII).
- Reviews are stored as `pending` and shown only after admin approval; ratings count approved reviews only.
- Admin product payloads are validated (field names, prices, image URLs, 1–6 variant attributes).
- Supplier/sourcing fields are never sent in the public catalogue.
- Security headers on all responses (`public/_headers` for static assets).
- Spreadsheet import/export uses `read-excel-file` / `write-excel-file` (the unmaintained npm `xlsx`
  with open high-severity advisories was removed); loaded only inside the admin.

## Remaining items for the owner

- Confirm the Cloudflare Builds production branch before merging (see release plan).
- Consider a Content-Security-Policy once the tracking pixels in use are confirmed.
- Single shared admin account (no roles yet).
- Product images are stored in D1; move to R2 if the catalogue grows.

This repository is public: never commit `.env`, archives, database exports, credentials or customer data.
Rotate any credential that may have been committed in the past.
