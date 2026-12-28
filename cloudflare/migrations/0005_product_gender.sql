-- GLOBABOX — genre Homme / Femme. Additif uniquement : aucune table, ligne ou colonne existante n'est modifiée.
-- Le genre est enregistré dans la fiche produit (products.data_json → gender). Le Worker crée aussi cette table au premier usage.
-- Copie de l'état précédent avant chaque classement en masse : permet de revenir en arrière produit par produit.
CREATE TABLE IF NOT EXISTS product_gender_backup (id INTEGER PRIMARY KEY AUTOINCREMENT, batch TEXT NOT NULL, product_id TEXT NOT NULL, gender TEXT, subcategory TEXT, category TEXT, spec TEXT, changed_to TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_gender_backup_product ON product_gender_backup(product_id, id);
