import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Home, Menu, X } from 'lucide-react';
import type { Language } from '../types';
import type { MenuEntry, MenuLink, StoreMenu, Target } from '../navigation';
import { plainClick } from './Breadcrumbs';

interface Props { language: Language; menu: StoreMenu; current: Target; onNavigate: (t: Target) => void; onHome: () => void }
const isCurrent = (a: Target, b: Target) => (a.gender || '') === (b.gender || '') && (a.category || '') === (b.category || '') && (a.subcategory || '') === (b.subcategory || '');

/** Barre de navigation : menus déroulants au survol, au clavier ou au toucher ; volet accordéon sur téléphone. */
export default function StoreNav({ language, menu, current, onNavigate, onHome }: Props) {
  const L = (fr: string, ar: string, en: string) => language === 'ar' ? ar : language === 'en' ? en : fr;
  const rtl = language === 'ar', all = L('Toutes les catégories', 'جميع الأقسام', 'All categories');
  const entries = [...menu.genders, ...menu.categories];
  const bar = useRef<HTMLElement>(null), timer = useRef(0), touch = useRef(false);
  const [open, setOpen] = useState<{ key: string; at: number } | null>(null), [drawer, setDrawer] = useState(false);
  const entry = entries.find(e => e.key === open?.key);
  const show = (e: MenuEntry, from: HTMLElement) => {
    window.clearTimeout(timer.current);
    if (!e.children.length || !bar.current || window.innerWidth < 1024) return setOpen(null);
    const b = bar.current.getBoundingClientRect(), r = from.getBoundingClientRect(), width = e.target.category ? 300 : 560;
    const at = rtl ? b.right - r.right : r.left - b.left;
    setOpen({ key: e.key, at: Math.max(12, Math.min(at, b.width - width - 12)) });
  };
  const hide = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(null), 160); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); }, away = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener('keydown', key); document.addEventListener('pointerdown', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', away); };
  }, [open]);
  const go = (e: MouseEvent, t: Target) => { if (!plainClick(e)) return; e.preventDefault(); setOpen(null); setDrawer(false); onNavigate(t); };
  const active = (e: MenuEntry) => isCurrent(e.target, current) || (!!e.target.category && !!current.gender && e.target.category === current.category);

  return <>
    <nav ref={bar} aria-label={all} className="gb-fashion-nav relative border-y" onPointerLeave={e => { if (e.pointerType === 'mouse') hide(); }}>
      <div className="no-scrollbar flex min-h-[52px] w-full items-center overflow-x-auto px-3 py-1.5 text-[12px] font-semibold sm:px-6 lg:px-4 lg:text-[11.5px] xl:px-10 xl:text-[12px] min-[1400px]:text-[13px] 2xl:text-[14px]" onScroll={() => setOpen(null)}>
        {/* w-max + mx-auto: centred when it fits, scrollable from the first item when it does not. */}
        <div className="mx-auto flex w-max items-center gap-0.5 2xl:gap-1.5">
          <button type="button" onClick={() => setDrawer(true)} aria-haspopup="dialog" className="flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[#e6dccd] bg-[#F8F5EF] px-4 text-[#59483B] transition hover:border-[#B89455] lg:px-3 xl:px-4" aria-label={all}><Menu size={16} aria-hidden="true" /><span className="lg:hidden xl:inline">{all}</span></button>
          <button type="button" onClick={onHome} aria-current={!current.category && !current.gender ? 'page' : undefined} className={'flex min-h-10 shrink-0 items-center gap-1.5 border-b-2 px-2 transition ' + (!current.category && !current.gender ? 'border-[#B89455] text-[#59483B]' : 'border-transparent text-[#6f5f52] hover:text-[#8f6f3c]')}><Home size={15} aria-hidden="true" className="lg:hidden 2xl:block" />{L('Accueil', 'الرئيسية', 'Home')}</button>
          {entries.map(e => <span key={e.key} className={'flex shrink-0 items-center whitespace-nowrap border-b-2 transition ' + (active(e) || open?.key === e.key ? 'border-[#B89455] text-[#59483B]' : 'border-transparent text-[#6f5f52]')}
            onPointerEnter={ev => { if (ev.pointerType === 'mouse') show(e, ev.currentTarget); }}>
            <a href={e.href} aria-current={isCurrent(e.target, current) ? 'page' : undefined} onPointerDown={ev => { touch.current = ev.pointerType !== 'mouse'; }}
              onClick={ev => { if (touch.current && plainClick(ev) && e.children.length && window.innerWidth >= 1024 && open?.key !== e.key) { ev.preventDefault(); show(e, ev.currentTarget.parentElement!); } else go(ev, e.target); }}
              className={'flex min-h-10 items-center ps-2 lg:ps-1.5 hover:text-[#8f6f3c] ' + (e.children.length ? '' : 'pe-2 lg:pe-1.5') + (e.target.category ? '' : ' font-bold text-[#59483B]')}>{e.label}</a>
            {e.children.length > 0 && <button type="button" aria-expanded={open?.key === e.key} aria-label={L('Ouvrir le menu', 'افتح قائمة', 'Open menu') + ' ' + e.label} onClick={ev => open?.key === e.key ? setOpen(null) : show(e, ev.currentTarget.parentElement!)} className="hidden h-10 w-[18px] items-center justify-center lg:flex"><ChevronDown size={13} className={'transition-transform ' + (open?.key === e.key ? 'rotate-180' : '')} /></button>}
          </span>)}
        </div>
      </div>
      {entry && <div data-menu-panel className="absolute top-full z-50 hidden rounded-b-2xl border border-t-0 border-[#e8dfd1] bg-white p-3 shadow-[0_18px_40px_rgba(89,72,59,.16)] lg:block" style={{ insetInlineStart: open!.at, width: entry.target.category ? 300 : 560 }} onPointerEnter={() => window.clearTimeout(timer.current)}>
        <ul className={entry.target.category ? '' : 'grid grid-cols-2 gap-x-4'}>{entry.children.map(x => <li key={x.key + x.label}><Row link={x} on={isCurrent(x.target, current) && x.target.gender === current.gender} go={go} strong={!!entry.target.category && !x.target.gender} /></li>)}</ul>
        {!entry.target.category && <div className="mt-2 border-t border-[#f0e9de] pt-2"><Row link={{ ...entry, label: L(`Tout voir : ${entry.label}`, `عرض الكل: ${entry.label}`, `View all: ${entry.label}`) }} go={go} strong /></div>}
      </div>}
    </nav>
    {drawer && <Drawer language={language} title={all} entries={entries} current={current} go={go} onClose={() => setDrawer(false)} everything={{ key: 'tout', label: L('Tous les produits', 'جميع المنتجات', 'All products'), href: '/', target: {}, count: 0 }} />}
  </>;
}

function Row({ link, go, on, strong, tall }: { link: MenuLink; go: (e: MouseEvent, t: Target) => void; on?: boolean; strong?: boolean; tall?: boolean; key?: string }) {
  return <a href={link.href} onClick={e => go(e, link.target)} aria-current={on ? 'page' : undefined} className={`flex items-center justify-between gap-3 rounded-lg px-3 text-[13px] transition hover:bg-[#F8F5EF] hover:text-[#8f6f3c] ${tall ? 'min-h-12' : 'min-h-10'} ${strong || on ? 'font-bold text-[#59483B]' : 'text-[#6b5a4c]'}`}><span>{link.label}</span>{link.count > 0 && <span className="text-[11px] font-normal tabular-nums text-[#8a7a6c]">{link.count}</span>}</a>;
}

function Drawer({ language, title, entries, current, go, onClose, everything }: { language: Language; title: string; entries: MenuEntry[]; current: Target; go: (e: MouseEvent, t: Target) => void; onClose: () => void; everything: MenuLink }) {
  const box = useRef<HTMLDivElement>(null), rtl = language === 'ar';
  const [open, setOpen] = useState<string | null>(() => entries.find(e => e.children.length && (current.gender ? e.target.gender === current.gender && !e.target.category : e.target.category === current.category))?.key ?? null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; box.current?.querySelector<HTMLElement>('button')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('a,button')].filter(x => x.offsetParent), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = overflow; before?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className="fixed inset-0 z-[70]" dir={rtl ? 'rtl' : 'ltr'}>
    <div className="absolute inset-0 bg-[#3a2f26]/45" onClick={onClose} aria-hidden="true" />
    <div ref={box} role="dialog" aria-modal="true" aria-label={title} data-menu-drawer className="absolute inset-y-0 start-0 flex w-[min(88vw,380px)] flex-col bg-white text-[#59483B] shadow-2xl">
      <div className="flex min-h-14 items-center justify-between border-b border-[#efe8de] ps-5 pe-2"><strong className="text-sm">{title}</strong><button type="button" onClick={onClose} aria-label={language === 'ar' ? 'إغلاق' : language === 'en' ? 'Close' : 'Fermer'} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F8F5EF]"><X size={21} /></button></div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        <Row link={everything} go={go} strong tall />
        <ul>{entries.map((e, i) => <li key={e.key} className={'border-t border-[#f3ede3] ' + (i === 2 ? 'mt-2 border-t-[#dccfb9]' : '')}>
          {!e.children.length ? <Row link={e} go={go} on={isCurrent(e.target, current)} tall /> : <>
            <button type="button" aria-expanded={open === e.key} onClick={() => setOpen(open === e.key ? null : e.key)} className={'flex min-h-12 w-full items-center justify-between px-3 text-start text-[14px] ' + (e.target.category ? 'font-semibold' : 'font-bold')}>{e.label}<ChevronDown size={17} className={'text-[#8f6f3c] transition-transform motion-reduce:transition-none ' + (open === e.key ? 'rotate-180' : '')} /></button>
            {open === e.key && <div className="mb-2 ms-3 border-s border-[#e8dfd1] ps-1">
              {!e.target.category && <Row link={{ ...e, label: language === 'ar' ? `عرض الكل: ${e.label}` : language === 'en' ? `View all: ${e.label}` : `Tout voir : ${e.label}` }} go={go} strong tall />}
              {e.children.map(x => <Row key={x.key + x.label} link={x} go={go} on={isCurrent(x.target, current)} strong={!!e.target.category && !x.target.gender} tall />)}</div>}</>}
        </li>)}</ul>
      </div>
    </div>
  </div>, document.body);
}
