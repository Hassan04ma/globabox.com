-- GLOBABOX — product videos (backward compatible, additive only).
-- Video FILES live in Cloudflare R2 (binding MEDIA_BUCKET); video METADATA lives in each
-- product's data_json ("videos": [...]). This table only registers uploaded R2 objects for
-- audit and cleanup. The Worker also creates it on first use (CREATE TABLE IF NOT EXISTS),
-- so existing products, orders and customers are untouched whether or not this runs first.
CREATE TABLE IF NOT EXISTS media_objects (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  product_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_media_objects_product ON media_objects(product_id);
