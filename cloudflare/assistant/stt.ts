/**
 * Server-side speech-to-text for GLOBA (Workers AI Whisper).
 *
 * Privacy: the audio is only held in memory for the duration of the request; it is
 * never written to D1, logs, KV or R2. Only a per-day request counter is stored.
 * Cost control: a separate daily cap (default 100 transcriptions) and a clip size cap.
 */
import { d1Quota, type AssistantEnv } from './index';

export const DEFAULT_STT_MODEL = '@cf/openai/whisper-large-v3-turbo';
export const MAX_AUDIO_BYTES = 1_500_000; // ≈ 45 s of browser Opus/AAC, far above a normal spoken request
const DEFAULT_STT_DAILY_LIMIT = 100;

export interface SttEnv extends AssistantEnv {
  ASSISTANT_STT_ENABLED?: string;
  ASSISTANT_STT_MODEL?: string;
  ASSISTANT_STT_DAILY_LIMIT?: string;
}

export function sttDailyLimit(env: SttEnv): number {
  const n = Number(env.ASSISTANT_STT_DAILY_LIMIT);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? n : DEFAULT_STT_DAILY_LIMIT;
}

export function sttAvailable(env: SttEnv): boolean {
  return env.ASSISTANT_STT_ENABLED !== 'false' && !!env.AI && typeof env.AI.run === 'function';
}

export const sttQuota = (env: SttEnv) => d1Quota(env.DB, sttDailyLimit(env), 'stt:');

const AUDIO_TYPE = /^(audio\/[a-z0-9.+-]+|video\/webm|video\/mp4|application\/octet-stream)(;.*)?$/i;

/** Typical Whisper outputs on silence / background noise (YouTube-subtitle artefacts). */
const HALLUCINATIONS = [
  'thank you', 'thanks for watching', 'thank you for watching', 'you', 'bye', 'merci', 'merci d avoir regarde',
  'sous titres realises par la communaute d amara org', 'sous titrage st 501', 'sous titrage societe radio canada',
  'شكرا', 'شكرا على المشاهدة', 'شكرا لكم', 'اشتركوا في القناة', 'ترجمة نانسي قنقر', 'موسيقى',
];
const BANNED_FRAGMENTS = ['amara.org', 'نانسي قنقر', 'subscribe', 'abonnez-vous', 'اشتركوا'];

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u0652]/g, '')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

export function cleanTranscript(text: string): string {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const n = norm(t);
  if (!n || HALLUCINATIONS.includes(n)) return '';
  const lower = t.toLowerCase();
  if (BANNED_FRAGMENTS.some(f => lower.includes(f))) return '';
  // Repetition loops ("بغيت بغيت بغيت …") are a Whisper failure mode on noise.
  const words = n.split(' ');
  if (words.length >= 6 && new Set(words).size <= 2) return '';
  return t.slice(0, 500);
}

/**
 * Vocabulary hints for Whisper (initial_prompt). They bias recognition towards Moroccan Darija,
 * Moroccan French and the store's words without forcing a language: mixed Darija/French stays possible.
 */
export const STT_PROMPTS: Record<'ar' | 'fr' | 'en' | 'auto', string> = {
  ar: 'السلام عليكم، بغيت شي صاك كحل. شحال الثمن؟ واش كاين المقاس 40؟ عافاك، زيدو فالسلة. گلوبا بوكس.',
  fr: 'Bonjour, je cherche un sac noir et un parfum pour homme. C’est combien ? Vous avez la taille 40 ? Globabox.',
  en: 'Hello, I am looking for a black bag and a men’s perfume. How much is it? Do you have size 40? Globabox.',
  auto: 'السلام، بغيت شي صاك كحل، شحال الثمن؟ Bonjour, je cherche un parfum, c’est combien ? Globabox.',
};
const SUPPORTED_SPOKEN = new Set(['ar', 'fr', 'en']);

/** Whisper sometimes returns its own prompt on silence: never send that back as the customer's words. */
export function isPromptEcho(text: string, prompt: string): boolean {
  const t = norm(text), p = norm(prompt);
  // Only long chunks of the prompt count: a real short request may share a few words with it.
  return !!t && t.length >= Math.max(12, p.length * 0.5) && p.includes(t);
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

type SttResult = { status: number; data: Record<string, unknown> };

export async function transcribeRequest(request: Request, env: SttEnv, lang: string | null): Promise<SttResult> {
  if (!sttAvailable(env)) return { status: 503, data: { error: 'stt_unavailable' } };
  const type = request.headers.get('content-type') || '';
  if (!AUDIO_TYPE.test(type)) return { status: 415, data: { error: 'unsupported_audio' } };
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_AUDIO_BYTES) return { status: 413, data: { error: 'audio_too_long' } };
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength > MAX_AUDIO_BYTES) return { status: 413, data: { error: 'audio_too_long' } };
  if (buf.byteLength < 1200) return { status: 200, data: { text: '', empty: true } }; // too short to hold speech

  const quota = sttQuota(env);
  if (!await quota.consume()) return { status: 429, data: { error: 'stt_quota' } };

  const language = lang && /^(ar|fr|en)$/.test(lang) ? lang : undefined;
  const model = env.ASSISTANT_STT_MODEL && /^@cf\/[a-z0-9._/-]+$/i.test(env.ASSISTANT_STT_MODEL) ? env.ASSISTANT_STT_MODEL : DEFAULT_STT_MODEL;
  const audio = toBase64(buf);
  let usePrompt = true;
  const run = async (lng: string | undefined) => {
    const prompt = STT_PROMPTS[(lng as 'ar' | 'fr' | 'en') || 'auto'];
    const input = { audio, task: 'transcribe', vad_filter: true, ...(lng ? { language: lng } : {}), ...(usePrompt ? { initial_prompt: prompt } : {}) };
    try { return { out: await env.AI!.run(model, input) as any, prompt }; }
    catch (e) {
      // A model version without initial_prompt support: retry once without the hint.
      if (usePrompt && /initial_prompt|schema|unexpected|additional prop|5006|oneOf|not met/i.test(e instanceof Error ? e.message : String(e))) {
        usePrompt = false;
        const { initial_prompt: _drop, ...plain } = input as Record<string, unknown>;
        return { out: await env.AI!.run(model, plain) as any, prompt: '' };
      }
      throw e;
    }
  };
  const read = (r: { out: any; prompt: string }) => {
    const info = r.out?.transcription_info || {};
    const speech = typeof info.duration_after_vad === 'number' ? info.duration_after_vad : null;
    let text = speech === 0 ? '' : cleanTranscript(String(r.out?.text || ''));
    if (text && r.prompt && isPromptEcho(text, r.prompt)) text = '';
    return { text, info, detected: typeof info.language === 'string' ? info.language : null };
  };
  try {
    let res = read(await run(language));
    // Auto mode: Moroccan Darija is often mis-detected (Persian, Urdu, Portuguese, Spanish…).
    // Anything outside Arabic/French/English is transcribed again as Arabic, once.
    if (!language && res.detected && !SUPPORTED_SPOKEN.has(res.detected)) {
      const again = read(await run('ar'));
      if (again.text) res = { ...again, detected: 'ar' };
    }
    const { text, info } = res;
    return { status: 200, data: { text, empty: !text, language: res.detected ?? language ?? null, duration: typeof info.duration === 'number' ? Math.round(info.duration * 10) / 10 : null } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/neuron|quota|limit|4006|capacity/i.test(msg)) { try { await quota.exhaust(); } catch { /* */ } return { status: 429, data: { error: 'stt_quota' } }; }
    if (/decode|audio|format|invalid/i.test(msg)) return { status: 422, data: { error: 'audio_unreadable' } };
    return { status: 502, data: { error: 'stt_failed' } };
  }
}
