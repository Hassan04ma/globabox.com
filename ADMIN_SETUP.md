# GLOBABOX admin setup (Cloudflare Worker)

Set these as **encrypted Runtime Secrets** on each Worker (`globabox-com`, `globabox-staging`),
never in `wrangler*.jsonc`, `VITE_*`, Git or chat:

- `ADMIN_USERNAME` — optional (defaults to `admin`; a non-default name is recommended)
- `ADMIN_PASSWORD` — unique, at least 12 characters
- `ADMIN_SESSION_SECRET` — random, at least 32 characters
- `ADMIN_API_KEY` — different random value, at least 32 characters (importer scripts only)

Admin URL: `https://<domain>/?admin=true`. Sessions are stored in D1 (migration `0002`) and are
revoked on logout. Endpoints: `POST /api/admin/login`, `GET /api/admin/session`, `POST /api/admin/logout`.
