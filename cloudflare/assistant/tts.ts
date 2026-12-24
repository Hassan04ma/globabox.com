/**
 * Server-side text-to-speech for GLOBA.
 *
 * Provider: Azure AI Speech neural voices — the only provider found with a native female
 * Moroccan Arabic voice (ar-MA-MounaNeural), plus French and English. The key stays in Worker
 * secrets (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION) and never reaches the browser.
 * Nothing runs until those secrets exist: without them the client keeps the browser voices.
 * Cost control: daily character cap in D1 (default 15,000/day ≈ 450,000/month, under the Azure
 * free F0 allowance of 500,000 neural characters/month). Audio is generated on the fly, never stored.
 */
import type { AssistantEnv } from './index';
import { normalizeForSpeech } from '../../src/globaSpeech';

export interface TtsEnv extends AssistantEnv {
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;
  ASSISTANT_TTS_ENABLED?: string;
  ASSISTANT_TTS_DAILY_CHARS?: string;
  ASSISTANT_TTS_VOICE_AR?: string;
  ASSISTANT_TTS_VOICE_FR?: string;
  ASSISTANT_TTS_VOICE_EN?: string;
}

export type TtsLang = 'ar' | 'fr' | 'en';
export const MAX_TTS_CHARS = 450;
const DEFAULT_DAILY_CHARS = 15000;

const VOICE_RE = /^[a-z]{2}-[A-Z]{2}-[A-Za-z0-9]+Neural$/;
export function voiceFor(env: TtsEnv, lang: TtsLang): { name: string; locale: string } {
  const pick = (v: string | undefined, d: string) => (v && VOICE_RE.test(v) ? v : d);
  const name = lang === 'ar' ? pick(env.ASSISTANT_TTS_VOICE_AR, 'ar-MA-MounaNeural')
    : lang === 'en' ? pick(env.ASSISTANT_TTS_VOICE_EN, 'en-US-JennyNeural')
    : pick(env.ASSISTANT_TTS_VOICE_FR, 'fr-FR-DeniseNeural');
  return { name, locale: name.split('-').slice(0, 2).join('-') };
}

export function ttsDailyChars(env: TtsEnv): number {
  const n = Number(env.ASSISTANT_TTS_DAILY_CHARS);
  return Number.isInteger(n) && n >= 0 && n <= 10_000_000 ? n : DEFAULT_DAILY_CHARS;
}

export function ttsProvider(env: TtsEnv): 'azure' | null {
  if (env.ASSISTANT_TTS_ENABLED === 'false') return null;
  const region = (env.AZURE_SPEECH_REGION || '').trim();
  if (env.AZURE_SPEECH_KEY && /^[a-z0-9]{3,30}$/.test(region)) return 'azure';
  return null;
}

/** Character budget per UTC day (same D1 table as the other counters, key "tts:<date>"). */
export function ttsBudget(db: D1Database, limit: number) {
  const day = () => 'tts:' + new Date().toISOString().slice(0, 10);
  let ready: Promise<unknown> | null = null;
  const ensure = () => ready ??= db.prepare('CREATE TABLE IF NOT EXISTS assistant_usage (day TEXT PRIMARY KEY, ai_calls INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)').run();
  return {
    async consume(chars: number) {
      if (limit <= 0 || chars > limit) return false;
      await ensure();
      const r = await db.prepare('INSERT INTO assistant_usage (day, ai_calls) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET ai_calls = ai_calls + excluded.ai_calls, updated_at = CURRENT_TIMESTAMP WHERE ai_calls + excluded.ai_calls <= ?')
        .bind(day(), chars, limit).run();
      return r.meta?.changes === 1;
    },
    async remaining() {
      if (limit <= 0) return 0;
      await ensure();
      const row = await db.prepare('SELECT ai_calls FROM assistant_usage WHERE day = ?').bind(day()).first<{ ai_calls: number }>();
      return Math.max(0, limit - Number(row?.ai_calls || 0));
    },
  };
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Text fit for speaking: no URLs/domains, emojis, markdown; brand names, prices and sizes per language. */
export function cleanForSpeech(text: string, lang: TtsLang = 'fr'): string {
  return normalizeForSpeech(text, lang, MAX_TTS_CHARS);
}

export function buildSsml(text: string, voice: { name: string; locale: string }, lang: TtsLang): string {
  // Slightly slower Arabic for clear Darija; a short pause after each sentence for natural phrasing.
  const rate = lang === 'ar' ? '-6%' : '-2%';
  const body = xml(text).replace(/([.!?؟])\s+(?=\S)/g, '$1<break time="220ms"/> ');
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.locale}"><voice name="${voice.name}"><prosody rate="${rate}">${body}</prosody></voice></speak>`;
}

type Fetcher = (input: string, init: RequestInit) => Promise<Response>;

export async function synthesize(env: TtsEnv, body: unknown, fetcher: Fetcher = fetch): Promise<Response> {
  const json = (data: unknown, status: number) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  const provider = ttsProvider(env);
  if (!provider) return json({ error: 'tts_unavailable' }, 503);
  const b = (body && typeof body === 'object' ? body : {}) as { text?: unknown; lang?: unknown };
  const lang: TtsLang = b.lang === 'ar' || b.lang === 'en' ? b.lang : 'fr';
  const text = cleanForSpeech(typeof b.text === 'string' ? b.text : '', lang);
  if (!text) return json({ error: 'empty_text' }, 400);
  if (!await ttsBudget(env.DB, ttsDailyChars(env)).consume(text.length)) return json({ error: 'tts_quota' }, 429);

  const voice = voiceFor(env, lang);
  let res: Response;
  try {
    res = await fetcher(`https://${env.AZURE_SPEECH_REGION!.trim()}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY!,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'globabox-globa',
      },
      body: buildSsml(text, voice, lang),
    });
  } catch {
    return json({ error: 'tts_failed' }, 502);
  }
  if (res.status === 401 || res.status === 403) return json({ error: 'tts_auth' }, 502);
  if (res.status === 429) return json({ error: 'tts_quota' }, 429);
  if (!res.ok || !res.body) return json({ error: 'tts_failed' }, 502);
  return new Response(res.body, { status: 200, headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Globa-Voice': voice.name } });
}
