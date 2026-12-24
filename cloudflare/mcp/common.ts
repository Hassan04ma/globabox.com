/** Types, tables et outils partagés du serveur MCP (connexion ChatGPT, voir docs/CHATGPT_MCP.md). */
import { once } from '../erp/common';
import { sha256, type StaffEnv } from '../staff';

type Limiter = { limit: (o: { key: string }) => Promise<{ success: boolean }> };
export interface McpEnv extends StaffEnv {
  ADMIN_RATE_LIMITER?: Limiter; MCP_RATE_LIMITER?: Limiter; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding;
  /** Origines supplémentaires (séparées par des virgules) d'où une photo peut être téléchargée. Vide par défaut. */
  MCP_FILE_ORIGINS?: string;
}

/** Doit rester identique à cloudflare/migrations/0004_mcp_connector.sql. */
export const ensureMcpSchema = once([
  'CREATE TABLE IF NOT EXISTS mcp_clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mcp_grants (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, client_name TEXT NOT NULL, scope TEXT NOT NULL, resource TEXT NOT NULL, created_at INTEGER NOT NULL, last_used_at INTEGER, revoked_at INTEGER)',
  'CREATE TABLE IF NOT EXISTS mcp_codes (hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER)',
  'CREATE TABLE IF NOT EXISTS mcp_tokens (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, grant_id TEXT NOT NULL, scope TEXT NOT NULL, expires_at INTEGER NOT NULL, rotated_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS idx_mcp_tokens_expiry ON mcp_tokens(expires_at)',
  'CREATE TABLE IF NOT EXISTS mcp_revisions (product_id TEXT PRIMARY KEY, payload_json TEXT NOT NULL, base_version TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mcp_previews (hash TEXT PRIMARY KEY, product_id TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mcp_approvals (product_id TEXT PRIMARY KEY, version TEXT NOT NULL, approved_by TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mcp_images (sha256 TEXT PRIMARY KEY, media_id TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL)',
]);

/** Erreur destinée au modèle : un code stable, une phrase utile, et de quoi corriger. */
export class ToolError extends Error {
  constructor(readonly code: string, message: string, readonly extra: Record<string, unknown> = {}) { super(message); }
}

export const randomToken = (prefix: string) => prefix + Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
export const hashOf = sha256;
export const ipOf = (r: Request) => r.headers.get('cf-connecting-ip') || 'unknown';
export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Refuse par défaut lorsque la protection contre les abus n'est pas configurée. */
export const allowed = async (limiter: Limiter | undefined, key: string) => !!limiter && (await limiter.limit({ key })).success;
export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
