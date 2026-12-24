/** Worker wiring for GLOBA AI: environment → provider, quota and live catalog access. */
import { handleAssistant, parseAssistantRequest, type AssistantDeps, type AssistantQuota } from './handler';
import { WorkersAiProvider, DEFAULT_WORKERS_AI_MODEL, type AiProvider } from './provider';
import type { CategoryInfo } from './catalog';
import { sttAvailable, sttQuota } from './stt';
import { ttsBudget, ttsDailyChars, ttsProvider, voiceFor } from './tts';

export interface AssistantEnv {
  DB: D1Database;
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  /** "false" disables the AI layer entirely (catalog search only). */
  ASSISTANT_AI_ENABLED?: string;
  ASSISTANT_AI_MODEL?: string;
  /**
   * Maximum AI calls per UTC day. The default keeps usage inside the Workers AI
   * free daily allocation; beyond it the assistant switches to catalog search
   * instead of generating paid usage.
   */
  ASSISTANT_AI_DAILY_LIMIT?: string;
}

const DEFAULT_DAILY_LIMIT = 120;

export function dailyLimit(env: AssistantEnv): number {
  const n = Number(env.ASSISTANT_AI_DAILY_LIMIT);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? n : DEFAULT_DAILY_LIMIT;
}

export function providerFromEnv(env: AssistantEnv): AiProvider | null {
  if (env.ASSISTANT_AI_ENABLED === 'false' || !env.AI || typeof env.AI.run !== 'function') return null;
  const model = env.ASSISTANT_AI_MODEL && /^@cf\/[a-z0-9._/-]+$/i.test(env.ASSISTANT_AI_MODEL) ? env.ASSISTANT_AI_MODEL : DEFAULT_WORKERS_AI_MODEL;
  return new WorkersAiProvider(env.AI, model);
}

/** Daily counter in D1. `prefix` separates independent counters ("" = text AI, "stt:" = speech-to-text). */
export function d1Quota(db: D1Database, limit: number, prefix = ''): AssistantQuota {
  const day = () => prefix + new Date().toISOString().slice(0, 10);
  let ready: Promise<unknown> | null = null;
  const ensure = () => ready ??= db.prepare('CREATE TABLE IF NOT EXISTS assistant_usage (day TEXT PRIMARY KEY, ai_calls INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  return {
    async consume() {
      if (limit <= 0) return false;
      await ensure();
      const r = await db.prepare('INSERT INTO assistant_usage (day, ai_calls) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET ai_calls = ai_calls + 1, updated_at = CURRENT_TIMESTAMP WHERE ai_calls < ?')
        .bind(day(), limit).run();
      return r.meta?.changes === 1;
    },
    async exhaust() {
      await ensure();
      await db.prepare('INSERT INTO assistant_usage (day, ai_calls) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET ai_calls = excluded.ai_calls, updated_at = CURRENT_TIMESTAMP')
        .bind(day(), limit).run();
    },
    async remaining() {
      if (limit <= 0) return 0;
      await ensure();
      const row = await db.prepare('SELECT ai_calls FROM assistant_usage WHERE day = ?').bind(day()).first<{ ai_calls: number }>();
      return Math.max(0, limit - Number(row?.ai_calls || 0));
    },
  };
}

export async function assistantStatus(env: AssistantEnv) {
  const provider = providerFromEnv(env);
  let remaining = 0;
  if (provider) { try { remaining = await d1Quota(env.DB, dailyLimit(env)).remaining(); } catch { remaining = 0; } }
  const ai = !!provider && remaining > 0;
  let stt = false;
  if (sttAvailable(env)) { try { stt = await sttQuota(env).remaining() > 0; } catch { stt = false; } }
  const tp = ttsProvider(env as any);
  let tts = false;
  if (tp) { try { tts = await ttsBudget(env.DB, ttsDailyChars(env as any)).remaining() > 0; } catch { tts = false; } }
  return { ai, mode: ai ? 'ai' : 'catalog', provider: provider?.name ?? null, stt, tts, ...(tts ? { ttsVoice: voiceFor(env as any, 'ar').name } : {}) };
}

export async function assistantResponse(
  body: unknown, env: AssistantEnv,
  catalog: { products(): Promise<any[]>; categories(): Promise<CategoryInfo[]> },
): Promise<{ status: number; data: unknown }> {
  const req = parseAssistantRequest(body);
  if (!req) return { status: 400, data: { error: 'Invalid assistant request' } };
  const deps: AssistantDeps = { ...catalog, provider: providerFromEnv(env), quota: d1Quota(env.DB, dailyLimit(env)) };
  return { status: 200, data: await handleAssistant(req, deps) };
}
