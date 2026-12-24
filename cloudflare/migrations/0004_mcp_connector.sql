-- GLOBABOX — connexion ChatGPT (serveur MCP). Additif uniquement : aucune table existante n'est modifiée.
-- Le Worker crée aussi ces tables au premier usage. Tous les jetons sont stockés hachés (SHA-256), jamais en clair.
-- Les dates sont en millisecondes UTC.
CREATE TABLE IF NOT EXISTS mcp_clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mcp_grants (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, client_name TEXT NOT NULL, scope TEXT NOT NULL, resource TEXT NOT NULL, created_at INTEGER NOT NULL, last_used_at INTEGER, revoked_at INTEGER);
CREATE TABLE IF NOT EXISTS mcp_codes (hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER);
CREATE TABLE IF NOT EXISTS mcp_tokens (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, grant_id TEXT NOT NULL, scope TEXT NOT NULL, expires_at INTEGER NOT NULL, rotated_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_mcp_tokens_expiry ON mcp_tokens(expires_at);
-- Modifications d'un produit déjà en ligne, en attente de l'accord du propriétaire.
CREATE TABLE IF NOT EXISTS mcp_revisions (product_id TEXT PRIMARY KEY, payload_json TEXT NOT NULL, base_version TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mcp_previews (hash TEXT PRIMARY KEY, product_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
-- Accord du propriétaire pour publier une version précise d'une fiche (usage unique).
CREATE TABLE IF NOT EXISTS mcp_approvals (product_id TEXT PRIMARY KEY, version TEXT NOT NULL, approved_by TEXT NOT NULL, expires_at INTEGER NOT NULL);
-- Empreinte des photos reçues : la même photo n'est jamais enregistrée deux fois.
CREATE TABLE IF NOT EXISTS mcp_images (sha256 TEXT PRIMARY KEY, media_id TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL);
