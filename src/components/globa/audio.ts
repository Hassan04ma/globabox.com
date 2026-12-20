/**
 * Microphone helpers shared by GLOBA voice messages and live calls.
 * Privacy: audio only leaves the device for transcription (POST /api/assistant/transcribe),
 * is processed in memory by the server and is never stored. Every stream is stopped as
 * soon as recording ends, so the browser's microphone indicator turns off.
 */

export type MicErrorCode = 'denied' | 'no-device' | 'busy' | 'insecure' | 'unsupported' | 'unknown';
export type SttErrorCode = 'quota' | 'rate' | 'unavailable' | 'too_long' | 'unreadable' | 'network' | 'failed';
export type SttLang = 'ar' | 'fr' | 'en' | undefined;

export class SttError extends Error {
  constructor(public code: SttErrorCode) { super(code); this.name = 'SttError'; }
}

export const isIOS = () => typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1));

export const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export function canRecord(): boolean {
  return typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof (window as any).MediaRecorder !== 'undefined';
}

export function pickMime(): string {
  const MR = (window as any).MediaRecorder as typeof MediaRecorder | undefined;
  if (!MR?.isTypeSupported) return '';
  // Opus/WebM (Chrome, Edge, Firefox, Android) then AAC/MP4 (Safari iPhone/Mac).
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac']) {
    try { if (MR.isTypeSupported(m)) return m; } catch { /* */ }
  }
  return '';
}

export function micErrorCode(e: unknown): MicErrorCode {
  if (typeof window !== 'undefined' && !window.isSecureContext) return 'insecure';
  const name = (e as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'no-device';
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy';
  if (name === 'TypeError') return 'unsupported';
  return 'unknown';
}

/** Opens the microphone with echo cancellation / noise suppression (helps against GLOBA hearing herself). */
export async function openMic(): Promise<MediaStream> {
  if (!canRecord()) throw Object.assign(new Error('unsupported'), { name: 'TypeError' });
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach(t => { try { t.stop(); } catch { /* */ } });
}

/** Must be called synchronously inside the user's tap (Safari only unlocks audio in a gesture). */
export function createAudioContext(): AudioContext | null {
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  try { const ctx: AudioContext = new AC(); ctx.resume?.().catch(() => {}); return ctx; } catch { return null; }
}

/** RMS level (0..1) of the live microphone, read from an AnalyserNode that is never connected to the speakers. */
export class LevelMeter {
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private data: Uint8Array<ArrayBuffer> = new Uint8Array(1024);
  constructor(stream: MediaStream, private ctx: AudioContext | null) {
    if (!ctx) return;
    try {
      this.source = ctx.createMediaStreamSource(stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.data = new Uint8Array(this.analyser.fftSize);
      this.source.connect(this.analyser);
      ctx.resume?.().catch(() => {});
    } catch { this.analyser = null; }
  }
  get ok() { return !!this.analyser; }
  level(): number {
    if (!this.analyser) return 0;
    this.analyser.getByteTimeDomainData(this.data);
    let sum = 0;
    for (let i = 0; i < this.data.length; i++) { const v = (this.data[i] - 128) / 128; sum += v * v; }
    return Math.sqrt(sum / this.data.length);
  }
  close() { try { this.source?.disconnect(); } catch { /* */ } this.source = null; this.analyser = null; }
}

/** Display bar height (0.08..1) for a raw RMS level. */
export const barFor = (rms: number) => Math.max(0.08, Math.min(1, Math.sqrt(rms * 9)));

export function downsample(levels: number[], bars = 32): number[] {
  if (!levels.length) return Array(bars).fill(0.08);
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    const a = Math.floor((i / bars) * levels.length), b = Math.max(a + 1, Math.floor(((i + 1) / bars) * levels.length));
    out.push(Math.max(...levels.slice(a, b)));
  }
  const peak = Math.max(...out, 0.0001);
  return out.map(v => Math.max(0.08, Math.min(1, v / peak)));
}

export async function transcribe(blob: Blob, lang: SttLang, signal?: AbortSignal): Promise<{ text: string; language: string | null }> {
  const type = (blob.type || 'audio/webm').split(';')[0];
  let res: Response;
  try {
    res = await fetch('/api/assistant/transcribe' + (lang ? `?lang=${lang}` : ''), {
      method: 'POST', body: blob, signal, headers: { 'Content-Type': type, Accept: 'application/json' },
    });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new SttError('network');
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* */ }
  if (res.ok) return { text: String(data?.text || '').trim(), language: data?.language ?? null };
  const err = String(data?.error || '');
  if (res.status === 429) throw new SttError(err === 'stt_quota' ? 'quota' : 'rate');
  if (res.status === 503) throw new SttError('unavailable');
  if (res.status === 413) throw new SttError('too_long');
  if (res.status === 415 || res.status === 422) throw new SttError('unreadable');
  throw new SttError('failed');
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
