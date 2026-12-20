import React, { useEffect, useState } from 'react';
import { ChevronDown, Maximize2, Mic, MicOff, PhoneOff, Volume2, VolumeX, Hand } from 'lucide-react';
import GlobaCharacter, { type GlobaState } from './GlobaCharacter';
import { fmtDuration } from './audio';
import type { useLiveCall } from './useLiveCall';
import type { VoiceCopy } from './voiceCopy';

type Call = ReturnType<typeof useLiveCall>;
export type CallLang = 'auto' | 'ar' | 'fr' | 'en';

const charStateFor = (p: Call['phase']): GlobaState =>
  p === 'listening' || p === 'hearing' ? 'listening' : p === 'transcribing' || p === 'thinking' ? 'thinking'
    : p === 'speaking' ? 'speaking' : p === 'connecting' ? 'welcome' : 'idle';

function useElapsed(since: number, on: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!on) return; const i = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(i); }, [on]);
  return since ? (now - since) / 1000 : 0;
}

function useCharSize() {
  const get = () => Math.round(Math.max(150, Math.min(290, window.innerHeight * 0.34, window.innerWidth * 0.68)));
  const [s, setS] = useState(get);
  useEffect(() => { const f = () => setS(get()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return s;
}

export default function GlobaCall({ call, t, rtl, lite, wordTick, level, compact, onCompact, lang, onLang, errorText }: {
  call: Call; t: VoiceCopy; rtl: boolean; lite: boolean; wordTick: number; level: number | null;
  compact: boolean; onCompact: (c: boolean) => void; lang: CallLang; onLang: (l: CallLang) => void; errorText: string;
}) {
  const elapsed = useElapsed(call.startedAt, call.active);
  const size = useCharSize();
  const status = t.ph[call.phase];
  const notice = call.notice ? t.notice[call.notice] : '';
  const ring = 1 + Math.min(0.28, call.level * 3.2);
  const listeningish = call.phase === 'listening' || call.phase === 'hearing';
  const round = 'flex items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F6F3C]';

  const micBtn = (cls: string, icon: number) => (
    <button type="button" onClick={call.toggleMic} aria-pressed={call.micMuted} aria-label={call.micMuted ? t.micOn : t.micOff} title={call.micMuted ? t.micOn : t.micOff}
      className={`${round} ${cls} ${call.micMuted ? 'bg-[#59483B] text-white' : 'border border-[#e3d4bc] bg-white text-[#59483B] hover:border-[#B89455]'}`}>
      {call.micMuted ? <MicOff size={icon} aria-hidden="true" /> : <Mic size={icon} aria-hidden="true" />}
    </button>
  );
  const hangBtn = (cls: string, icon: number) => (
    <button type="button" onClick={call.end} aria-label={t.hangUp} title={t.hangUp}
      className={`${round} ${cls} bg-[#c0392b] text-white shadow-[0_8px_22px_rgba(192,57,43,.35)] hover:bg-[#a93226]`}>
      <PhoneOff size={icon} aria-hidden="true" />
    </button>
  );

  if (compact) {
    return (
      <div dir={rtl ? 'rtl' : 'ltr'} role="region" aria-label={t.callTitle}
        className="globa-fade fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-[120] flex items-center gap-3 rounded-2xl border border-[#eadfce] bg-white/95 p-2.5 shadow-[0_14px_36px_rgba(89,72,59,.22)] backdrop-blur sm:inset-x-auto sm:end-5 sm:w-[380px]">
        <button type="button" onClick={() => onCompact(false)} aria-label={t.expand} className="relative h-12 w-12 shrink-0 rounded-full">
          <span className="absolute inset-0 rounded-full bg-[#efe3cf] transition-transform duration-100" style={{ transform: `scale(${listeningish ? ring : 1})` }} aria-hidden="true" />
          <img src="/globa/globa-avatar-112.webp" alt="" className="relative h-12 w-12 rounded-full border-2 border-[#e3d4bc] object-cover" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold text-[#59483B]">{t.callTitle} · <span className="tabular-nums font-medium text-[#7d6c5e]">{fmtDuration(elapsed)}</span></p>
          <p className="truncate text-[12px] text-[#7d6c5e]" aria-live="polite">{notice || status}</p>
        </div>
        {micBtn('h-10 w-10', 17)}
        <button type="button" onClick={() => onCompact(false)} aria-label={t.expand} title={t.expand} className={`${round} h-10 w-10 border border-[#e3d4bc] bg-white text-[#59483B]`}><Maximize2 size={16} aria-hidden="true" /></button>
        {hangBtn('h-10 w-10', 17)}
      </div>
    );
  }

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={t.callTitle}
      className="globa-panel fixed inset-0 z-[120] flex flex-col bg-gradient-to-b from-[#fffdf9] via-[#F7F3ED] to-[#efe3cf] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] text-[#59483B]">
      <header className="mx-auto flex w-full max-w-xl items-center gap-3">
        <button type="button" onClick={() => onCompact(true)} aria-label={t.minimize} title={t.minimize} className={`${round} h-10 w-10 text-[#59483B] hover:bg-white/70`}><ChevronDown size={22} aria-hidden="true" /></button>
        <div className="min-w-0 flex-1 text-center">
          <h2 className="text-[15px] font-bold tracking-wide">{t.callTitle}</h2>
          <p className="text-[12px] tabular-nums text-[#7d6c5e]">{fmtDuration(elapsed)} · {call.engine === 'server' ? t.engineServer : t.engineBrowser}</p>
        </div>
        <span className="h-10 w-10" aria-hidden="true" />
      </header>

      <div className="mx-auto mt-2 flex gap-1.5" role="group" aria-label={t.langLabel}>
        {([['auto', t.autoLang], ['ar', 'الدارجة'], ['fr', 'FR'], ['en', 'EN']] as const).map(([code, label]) => (
          <button key={code} type="button" aria-pressed={lang === code} onClick={() => onLang(code)}
            className={`min-h-8 rounded-full border px-3 text-[12px] font-semibold transition ${lang === code ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e3d4bc] bg-white/80 text-[#59483B] hover:border-[#B89455]'}`}>{label}</button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
        <button type="button" onClick={call.phase === 'speaking' ? call.interrupt : undefined} aria-label={call.phase === 'speaking' ? t.interrupt : t.globa}
          className="relative flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B89455]"
          style={{ width: size, height: size, cursor: call.phase === 'speaking' ? 'pointer' : 'default' }}>
          <span className="absolute inset-[6%] rounded-full bg-[#efe1c9]/80 transition-transform duration-100 ease-out" style={{ transform: `scale(${listeningish ? ring : 1})` }} aria-hidden="true" />
          {call.phase === 'speaking' && <span className="absolute inset-[6%] rounded-full border-2 border-[#B89455]/60 motion-safe:animate-ping [animation-duration:1.8s]" aria-hidden="true" />}
          <span className="absolute inset-[6%] overflow-hidden rounded-full border border-[#e3d4bc] bg-gradient-to-b from-white to-[#f3e8d6]" aria-hidden="true" />
          <span className="relative">
            <GlobaCharacter size={Math.round(size * 0.92)} state={charStateFor(call.phase)} wordTick={wordTick} level={level} lite={lite} label={t.globa} />
          </span>
        </button>

        <p className="min-h-[1.5em] text-center text-[16px] font-semibold" role="status" aria-live="polite">{status}</p>

        <div className="w-full max-w-xl space-y-2 text-[14px] leading-relaxed">
          {(call.interim || call.userText) && (
            <p dir="auto" className="rounded-2xl bg-white/70 px-4 py-2 text-[#4a3c31]"><span className="font-semibold text-[#8F6F3C]">{t.you} : </span>{call.interim || call.userText}</p>
          )}
          {call.replyText && (
            <p dir="auto" className="max-h-[22vh] overflow-y-auto rounded-2xl border border-[#eadfce] bg-white px-4 py-2 text-[#4a3c31]"><span className="font-semibold text-[#8F6F3C]">{t.globa} : </span>{call.replyText}</p>
          )}
          {(notice || errorText) && <p role="alert" className="rounded-2xl bg-[#fbeee6] px-4 py-2 text-[12.5px] font-medium text-[#8a3d1f]">{errorText || notice}</p>}
        </div>
      </div>

      {call.phase === 'speaking' && (
        <button type="button" onClick={call.interrupt} className="mx-auto mb-3 inline-flex min-h-10 items-center gap-2 rounded-full border border-[#e3d4bc] bg-white px-4 text-[13px] font-semibold text-[#59483B] hover:border-[#B89455]">
          <Hand size={16} aria-hidden="true" />{t.interrupt}
        </button>
      )}
      <div className="mx-auto flex items-center gap-6">
        {micBtn('h-14 w-14', 22)}
        {hangBtn('h-[68px] w-[68px]', 26)}
        <button type="button" onClick={call.toggleSpeaker} aria-pressed={!call.speakerOn} aria-label={call.speakerOn ? t.spkOff : t.spkOn} title={call.speakerOn ? t.spkOff : t.spkOn}
          className={`${round} h-14 w-14 ${!call.speakerOn ? 'bg-[#59483B] text-white' : 'border border-[#e3d4bc] bg-white text-[#59483B] hover:border-[#B89455]'}`}>
          {call.speakerOn ? <Volume2 size={22} aria-hidden="true" /> : <VolumeX size={22} aria-hidden="true" />}
        </button>
      </div>
      {call.bargeIn && call.phase !== 'connecting' && <p className="mt-3 text-center text-[11px] text-[#8a7a6c]">{t.bargeHint}</p>}
    </div>
  );
}
