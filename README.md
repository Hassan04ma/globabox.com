# GLOBABOX — globabox.com

Moroccan multi-category store with cash on delivery (COD), Arabic (RTL), French and English.

## Production architecture (source of truth)

| Part | Where |
| --- | --- |
| Storefront + admin (React 19, TypeScript, Vite, Tailwind) | `src/` → built to `dist/` |
| API + business rules | `cloudflare/worker.ts` (Cloudflare Worker) |
| Database | Cloudflare D1 — schema in `cloudflare/migrations/` |
| Production | Worker `globabox-com`, D1 `globabox-db`, config `wrangler.jsonc` |
| Staging | Worker `globabox-staging`, D1 `globabox-staging-db`, config `wrangler.staging.jsonc` |

`server.ts` (Express + local JSON files) is a **legacy local development server only**.
It is not deployed and must never be used in production.

Shared business rules used by both the storefront and the Worker:

- `src/shared/shipping.ts` — delivery: **35 DH below 500 DH, free from 500 DH** (owner-confirmed).
- `src/shared/variants.ts` — product options: 1 to 6 attributes per product, validated on the server.

## Commands

```bash
npm ci                         # install exactly the lockfile
npm run lint                   # TypeScript check
npm test                       # unit + Worker API tests (no network, no real database)
npm run build                  # Vite build (same as build:cloudflare)
bash scripts/test-local-d1.sh  # real Worker + local SQLite D1 (applies migrations locally)
npx wrangler deploy --dry-run --config wrangler.staging.jsonc   # staging only
```

## Rules

- Never deploy to production, run production migrations, or change DNS without the owner's explicit approval.
  See `docs/RELEASE_PLAN.md`.
- Secrets (`ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `ADMIN_API_KEY`, AMEEX keys) are Cloudflare
  encrypted Runtime Secrets only — never in Git, `wrangler*.jsonc`, `VITE_*` or chat.
- This repository is public: no archives, backups, customer data or `.env` files.
