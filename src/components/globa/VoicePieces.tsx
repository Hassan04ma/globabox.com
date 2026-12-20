import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Send, Square, Trash2, RotateCw } from 'lucide-react';
import { barFor, fmtDuration } from './audio';
import type { Clip, RecState } from './useVoiceRecorder';
import type { VoiceCopy } from './voiceCopy';

/** Static waveform with playback progress. */
function Bars({ bars, progress, light }: { bars: number[]; progress: number; light?: boolean }) {
  return (
    <span className="flex h-7 min-w-0 flex-1 items-center gap-[2px]" aria-hidden="true">
      {bars.map((b, i) => (
        <span key={i} className={`w-[3px] shrink-0 rounded-full transition-colors ${i / bars.length < progress
          ? (light ? 'bg-white' : 'bg-[#8F6F3C]') : (light ? 'bg-white/45' : 'bg-[#d9c7a8]')}`}
          style={{ height: `${Math.round(b * 100)}%` }} />
      ))}
    </span>
  );
}

/** Small audio player used in the preview and in chat bubbles (the clip only lives in memory). */
export function VoicePlayer({ url, duration, bars, light, t }: { url?: string; duration: number; bars: number[]; light?: boolean; t: VoiceCopy }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  useEffect(() => () => { audio.current?.pause(); }, []);
  const toggle = () => {
    if (!url) return;
    if (!audio.current) {
      const a = new Audio(url);
      a.ontimeupdate = () => setPos(a.currentTime);
      a.onended = () => { setPlaying(false); setPos(0); };
      a.onpause = () => setPlaying(false);
      a.onplay = () => setPlaying(true);
      audio.current = a;
    }
    if (audio.current.paused) void audio.current.play().catch(() => setPlaying(false)); else audio.current.pause();
  };
  const progress = duration ? Math.min(1, pos / duration) : 0;
  return (
    <span className="flex min-w-[170px] items-center gap-2">
      <button type="button" onClick={toggle} disabled={!url} aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455] ${light ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-[#F7F3ED] text-[#59483B] hover:bg-[#efe5d5]'}`}>
        {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} className="ms-0.5 rtl:-scale-x-100" aria-hidden="true" />}
      </button>
      <Bars bars={bars} progress={progress} light={light} />
      <span className={`shrink-0 text-[11px] tabular-nums ${light ? 'text-white/80' : 'text-[#7d6c5e]'}`}>{fmtDuration(playing || pos ? pos : duration)}</span>
    </span>
  );
}

/** WhatsApp-style recording / preview bar that replaces the composer row. */
export function RecorderBar({ state, elapsed, live, clip, maxSeconds, t, onStop, onCancel, onSend }: {
  state: RecState; elapsed: number; live: number[]; clip: Clip | null; maxSeconds: number; t: VoiceCopy;
  onStop: () => void; onCancel: () => void; onSend: () => void;
}) {
  const btn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F6F3C]';
  const bars = [...Array(Math.max(0, 40 - live.length)).fill(0), ...live].map(barFor);
  return (
    <div className="flex items-center gap-2" role="group" aria-label={t.voiceMsg}>
      <button type="button" onClick={onCancel} aria-label={t.deleteRec} title={t.deleteRec} className={`${btn} border border-[#e8dfd1] bg-white text-[#a0522d] hover:border-[#a0522d]`}>
        <Trash2 size={17} aria-hidden="true" />
      </button>
      <div className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[#e8dfd1] bg-[#FBF8F3] px-3">
        {state === 'preview' && clip ? (
          <VoicePlayer url={clip.url} duration={clip.duration} bars={clip.bars} t={t} />
        ) : (
          <>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#c0392b] motion-safe:animate-pulse" aria-hidden="true" />
            <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-[#59483B]" role="timer" aria-label={t.recording}>{fmtDuration(elapsed)}</span>
            <span className="flex h-7 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden="true">
              {bars.map((b, i) => <span key={i} className="w-[3px] shrink-0 rounded-full bg-[#B89455] transition-[height] duration-100" style={{ height: `${Math.round(b * 100)}%` }} />)}
            </span>
            {elapsed > maxSeconds - 10 && <span className="shrink-0 text-[10px] font-semibold text-[#a0522d]">{fmtDuration(maxSeconds - elapsed)}</span>}
          </>
        )}
      </div>
      {state === 'recording' && (
        <button type="button" onClick={onStop} aria-label={t.stopRec} title={t.stopRec} className={`${btn} border border-[#e3d4bc] bg-white text-[#59483B] hover:border-[#B89455]`}>
          <Square size={15} fill="currentColor" aria-hidden="true" />
        </button>
      )}
      <button type="button" onClick={onSend} disabled={state === 'starting'} aria-label={t.sendVoice} title={t.sendVoice} className={`${btn} bg-[#59483B] text-white hover:bg-[#4a3c31] disabled:opacity-40`}>
        <Send size={17} className="rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </div>
  );
}

export function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="mt-1 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#e3d4bc] bg-white px-3 text-[11.5px] font-semibold text-[#59483B] hover:border-[#B89455] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89455]">
      <RotateCw size={13} aria-hidden="true" />{label}
    </button>
  );
}
