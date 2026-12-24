-- GLOBABOX — variantes de produits (additif uniquement : aucune table existante n'est modifiée).
-- Le Worker crée aussi ces tables au premier usage (CREATE TABLE IF NOT EXISTS).
-- Retour arrière : redéployer la version précédente du Worker ; ces tables sont alors simplement ignorées.
CREATE TABLE IF NOT EXISTS product_variant_config (
  product_id TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  combo_key TEXT NOT NULL,
  options_json TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  price REAL, compare_at REAL, promo_price REAL, promo_start TEXT, promo_end TEXT,
  cost REAL,
  dims_json TEXT NOT NULL DEFAULT '{}',
  media_json TEXT NOT NULL DEFAULT '{}',
  force_out INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_combo ON product_variants(product_id, combo_key);
CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku COLLATE NOCASE) WHERE deleted_at IS NULL AND sku <> '';
-- Bibliothèques (couleurs, tailles, attributs, guides) : personnalisations et ajouts ; les valeurs par défaut sont dans le code.
CREATE TABLE IF NOT EXISTS catalog_library (
  kind TEXT NOT NULL, id TEXT NOT NULL, data_json TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (kind, id)
);
CREATE TABLE IF NOT EXISTS catalog_library_usage (
  kind TEXT NOT NULL, id TEXT NOT NULL,
  favorite INTEGER NOT NULL DEFAULT 0, used_at TEXT,
  PRIMARY KEY (kind, id)
);
