/** Small shared UI kit for the ERP admin screens (GLOBABOX brand: ivory, champagne gold, warm brown). */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

export type Lang = 'fr' | 'ar' | 'en';
export interface Me { id: string; username: string; name: string; isOwner: boolean; permissions: string[] }
/** Inline translation: L(lang, 'Français', 'عربية', 'English'). */
export const L = (lang: Lang, fr: string, ar: string, en: string) => (lang === 'ar' ? ar : lang === 'en' ? en : fr);

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(path, { method, credentials: 'same-origin', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d?.error || 'error', r.status);
  return d as T;
}
/** Loads data and exposes reload(); errors become a readable message. */
export function useLoad<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError('');
    try { setData(await api<T>(path)); } catch (e) { setError(e instanceof ApiError ? e.message : 'error'); } finally { setLoading(false); }
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, [reload, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, setData, error, loading, reload };
}

export const btn = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40';
export const btnPrimary = `${btn} border-[#59483B] bg-[#59483B] text-white hover:bg-[#4a3b30]`;
export const btnGhost = `${btn} border-[#e8dfd1] bg-white text-[#59483B] hover:border-[#B89455]`;
export const btnDanger = `${btn} border-red-200 bg-white text-red-700 hover:bg-red-50`;
export const input = 'mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#59483B] outline-none focus:border-[#B89455] disabled:bg-slate-50';
export const mad = (n: unknown, lang: Lang = 'fr') => `${(Number(n) || 0).toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${lang === 'ar' ? 'د.م' : 'MAD'}`;
export const fmtDate = (s: string | null | undefined, lang: Lang, time = false) => {
  if (!s) return '—';
  const d = new Date(/T|Z|[+-]\d\d:\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z');
  if (isNaN(+d)) return s;
  return time ? d.toLocaleString(lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR') : d.toLocaleDateString(lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR');
};

export function Shell({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <div dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} className="space-y-4">{children}</div>;
}
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: Array<[T, string, number?]> }) {
  return <div className="flex flex-wrap gap-2" role="tablist">{items.map(([id, label, n]) => (
    <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
      className={`${btn} ${value === id ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}>{label}{n !== undefined ? <span className="opacity-70">({n})</span> : null}</button>))}</div>;
}
export function Card({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; key?: string }) {
  return <section className={`rounded-2xl border border-[#e8dfd1] bg-white p-4 shadow-sm ${className}`}>
    {(title || actions) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">{title && <h3 className="text-sm font-black text-[#59483B]">{title}</h3>}{actions}</div>}
    {children}</section>;
}
export function Field({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string; key?: string }) {
  return <label className={`block text-xs font-bold text-[#59483B] ${className}`}>{label}{children}</label>;
}
export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'ok' | 'warn'; children: ReactNode }) {
  const cls = kind === 'error' ? 'bg-red-50 text-red-800' : kind === 'ok' ? 'bg-[#f3f8f2] text-[#3f5a3b]' : kind === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-[#F7F3ED] text-[#59483B]';
  return <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl px-3 py-2.5 text-xs leading-5 ${cls}`}>{children}</p>;
}
export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'gold'; children: ReactNode; key?: string }) {
  const cls = { neutral: 'bg-slate-100 text-slate-600', ok: 'bg-[#eef6ec] text-[#3f5a3b]', warn: 'bg-amber-50 text-amber-800', bad: 'bg-red-50 text-red-700', gold: 'bg-[#F7F3ED] text-[#7f6334]' }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>{children}</span>;
}
export function Refresh({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  return <button type="button" onClick={onClick} className={btnGhost} aria-label="Refresh">{loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}</button>;
}
export function Table({ head, children, empty, minWidth = 760 }: { head: ReactNode[]; children: ReactNode; empty?: ReactNode; minWidth?: number }) {
  return <div className="overflow-x-auto rounded-2xl border border-[#e8dfd1] bg-white">
    <table className="w-full text-xs text-[#59483B]" style={{ minWidth }}>
      <thead className="bg-[#F7F3ED] text-[11px] uppercase tracking-wide text-[#7f6334]"><tr>{head.map((h, i) => <th key={i} className="p-3 text-start font-bold">{h}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
    {empty}
  </div>;
}
export const Td = ({ children, className = '' }: { children?: ReactNode; className?: string }) => <td className={`border-t border-[#f2ece2] p-3 align-top ${className}`}>{children}</td>;
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'ok' | 'bad'; key?: string }) {
  return <div className="rounded-2xl border border-[#e8dfd1] bg-white p-4">
    <p className="text-[11px] font-bold uppercase tracking-wide text-[#7f6334]">{label}</p>
    <p className={`mt-1 text-xl font-black ${tone === 'bad' ? 'text-red-700' : tone === 'ok' ? 'text-[#3f5a3b]' : 'text-[#59483B]'}`}>{value}</p>
    {hint && <p className="mt-1 text-[11px] leading-4 text-slate-500">{hint}</p>}
  </div>;
}
export const errorText = (lang: Lang, code: string) => ({
  Forbidden: L(lang, 'Action non autorisée pour votre compte.', 'هاد العملية ما مسموحاش ليك.', 'Not allowed for your account.'),
  Unauthorized: L(lang, 'Session expirée : reconnectez-vous.', 'السيشن سالات: عاود دخل.', 'Session expired: sign in again.'),
} as Record<string, string>)[code] || L(lang, 'Action impossible : ', 'ما نجحش: ', 'Action failed: ') + code;
