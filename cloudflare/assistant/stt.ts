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
  try {
    const out: any = await env.AI!.run(model, { audio: toBase64(buf), task: 'transcribe', vad_filter: true, ...(language ? { language } : {}) });
    const info = out?.transcription_info || {};
    const speech = typeof info.duration_after_vad === 'number' ? info.duration_after_vad : null;
    const text = speech === 0 ? '' : cleanTranscript(String(out?.text || ''));
    return { status: 200, data: { text, empty: !text, language: typeof info.language === 'string' ? info.language : language ?? null, duration: typeof info.duration === 'number' ? Math.round(info.duration * 10) / 10 : null } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/neuron|quota|limit|4006|capacity/i.test(msg)) { try { await quota.exhaust(); } catch { /* */ } return { status: 429, data: { error: 'stt_quota' } }; }
    if (/decode|audio|format|invalid/i.test(msg)) return { status: 422, data: { error: 'audio_unreadable' } };
    return { status: 502, data: { error: 'stt_failed' } };
  }
}
