-- GLOBABOX 0002 — additive, backward-compatible schema.
--
-- * Formalises tables the Worker used to create at runtime (same definitions,
--   CREATE TABLE IF NOT EXISTS): existing rows are untouched.
-- * Adds review moderation (status column, default 'pending').
-- * Adds server-side admin sessions (revocable logout).
-- * Adds indexes for order lookup by reference and approved reviews.
--
-- No DROP, no DELETE, no UPDATE of existing customer/order/product rows.
-- Apply to STAGING first:  npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --remote
-- Production only after an export backup and explicit owner approval.

CREATE TABLE IF NOT EXISTS category_overrides (
  id TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_media (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  body BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS integration_diagnostics (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Same definition the Worker created at runtime before this migration.
CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Moderation: reviews written before this migration become 'pending' and stay
-- stored; the merchant approves them from the admin. Nothing is deleted.
ALTER TABLE product_reviews ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE product_reviews ADD COLUMN moderated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_reviews_product_status ON product_reviews(product_id, status, created_at DESC);

-- Revocable admin sessions (cookie carries only a random id + HMAC).
CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at INTEGER NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires_at);

-- Customer tracking and review verification look orders up by reference.
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders(UPPER(json_extract(data_json, '$.reference')));
