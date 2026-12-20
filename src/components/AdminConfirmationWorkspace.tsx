import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Check, ChevronDown, History, Loader2, MapPin, MessageSquareText, Phone, RefreshCw, UserCheck, X } from 'lucide-react';
import WhatsAppIcon from './WhatsAppIcon';
import { buildCustomerWhatsAppUrl } from '../contactConfig';
import { CALL_OUTCOMES, CALL_OUTCOME_LABELS, CANCEL_REASONS, CANCEL_REASON_LABELS, STATUS_LABELS, type OrderStatus } from '../orderStatuses';

type Lang = 'fr' | 'ar' | 'en';
interface Me { id: string; username: string; isOwner: boolean; permissions: string[] }
type Scope = 'new' | 'mine' | 'callbacks' | 'all';

const T = {
  fr: { scopes: { new: 'Nouvelles', mine: 'Mes commandes', callbacks: 'Rappels', all: 'Toutes' }, take: 'Prendre', assignTo: 'Assigner à', nobody: 'Personne', call: 'Appeler', whatsapp: 'WhatsApp', outcome: 'Résultat de l’appel', note: 'Note (facultatif)', save: 'Enregistrer l’appel', callbackAt: 'Rappeler le',
    confirm: 'Confirmer la commande', cancel: 'Annuler', cancelReason: 'Motif d’annulation', doCancel: 'Annuler la commande', history: 'Historique', addNote: 'Ajouter une note', duplicate: 'Commande(s) récente(s) avec le même numéro :', attempts: 'appel(s)', assigned: 'Assignée à', items: 'Articles', total: 'Total',
    empty: 'Aucune commande ici.', stats: 'Mes résultats (30 jours)', confirmedN: 'confirmées', cancelledN: 'annulées', rate: 'taux', pending: 'en attente', error: 'Action impossible. Actualisez et réessayez.', forbidden: 'Cette commande ne vous est pas assignée.', due: 'à rappeler', waMsg: (n: string, r: string) => `Bonjour ${n}, ici GLOBABOX. Nous vous contactons au sujet de votre commande ${r} pour la confirmer.`,
    types: { assignment: 'Assignation', call: 'Appel', status: 'Statut', note: 'Note', shipping: 'Livraison' } },
  ar: { scopes: { new: 'جديدة', mine: 'الطلبات ديالي', callbacks: 'إعادة الاتصال', all: 'الكل' }, take: 'خد الطلبية', assignTo: 'عين لـ', nobody: 'حتى واحد', call: 'عيط', whatsapp: 'واتساب', outcome: 'نتيجة المكالمة', note: 'ملاحظة (اختياري)', save: 'سجل المكالمة', callbackAt: 'عاود عيط نهار',
    confirm: 'أكد الطلبية', cancel: 'إلغاء', cancelReason: 'سبب الإلغاء', doCancel: 'لغي الطلبية', history: 'السجل', addNote: 'زيد ملاحظة', duplicate: 'طلبيات جديدة بنفس الرقم:', attempts: 'مكالمة', assigned: 'معينة لـ', items: 'المنتجات', total: 'المجموع',
    empty: 'ما كاين حتى طلبية هنا.', stats: 'النتائج ديالي (30 يوم)', confirmedN: 'مؤكدة', cancelledN: 'ملغاة', rate: 'النسبة', pending: 'فالانتظار', error: 'ما نجحش. حدث وعاود.', forbidden: 'هاد الطلبية ماشي معينة ليك.', due: 'خاصو يتعاود الاتصال', waMsg: (n: string, r: string) => `السلام ${n}، معاك GLOBABOX. كنتاصلو بيك على الطلبية ديالك ${r} باش نأكدوها.`,
    types: { assignment: 'تعيين', call: 'مكالمة', status: 'الحالة', note: 'ملاحظة', shipping: 'التوصيل' } },
  en: { scopes: { new: 'New', mine: 'My orders', callbacks: 'Callbacks', all: 'All' }, take: 'Take', assignTo: 'Assign to', nobody: 'Nobody', call: 'Call', whatsapp: 'WhatsApp', outcome: 'Call outcome', note: 'Note (optional)', save: 'Save call', callbackAt: 'Call back on',
    confirm: 'Confirm order', cancel: 'Cancel', cancelReason: 'Cancellation reason', doCancel: 'Cancel order', history: 'History', addNote: 'Add a note', duplicate: 'Recent order(s) with the same phone:', attempts: 'call(s)', assigned: 'Assigned to', items: 'Items', total: 'Total',
    empty: 'No orders here.', stats: 'My results (30 days)', confirmedN: 'confirmed', cancelledN: 'cancelled', rate: 'rate', pending: 'pending', error: 'Action failed. Refresh and retry.', forbidden: 'This order is not assigned to you.', due: 'due', waMsg: (n: string, r: string) => `Hello ${n}, this is GLOBABOX. We are contacting you to confirm your order ${r}.`,
    types: { assignment: 'Assignment', call: 'Call', status: 'Status', note: 'Note', shipping: 'Shipping' } },
} as const;

const api = async (path: string, method = 'GET', body?: unknown) => {
  const r = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d?.error || 'error'), { status: r.status });
  return d;
};
const btn = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition disabled:opacity-40';
const input = 'min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#59483B] outline-none focus:border-[#B89455]';
const localDT = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function AdminConfirmationWorkspace({ language, me }: { language: Lang; me: Me }) {
  const t = T[language] || T.fr;
  const can = (p: string) => me.permissions.includes(p);
  const [scope, setScope] = useState<Scope>('new');
  const [orders, setOrders] = useState<any[] | null>(null);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; status: string }>>([]);
  const [stats, setStats] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    try { setOrders((await api('/api/admin/confirmation/queue?scope=' + scope)).orders); } catch { setOrders([]); setError(t.error); }
    api('/api/admin/performance?staff=' + encodeURIComponent(me.id)).then(d => setStats(d.rows.find((r: any) => r.staffId === me.id) || null)).catch(() => setStats(null));
  }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setOrders(null); void load(); }, [load]);
  useEffect(() => { if (can('orders.assign') && can('staff.view')) api('/api/admin/staff').then(d => setStaff(d.staff.filter((s: any) => s.status === 'active'))).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<any>) => {
    setError('');
    try { await fn(); await load(); } catch (e: any) { setError(e?.status === 403 ? t.forbidden : e?.message === 'cancel_reason_required' ? t.cancelReason : t.error); }
  };
  const label = (s: string) => STATUS_LABELS[s as OrderStatus]?.[language] || s;

  return (
    <div dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(t.scopes) as Scope[]).map(s => <button key={s} type="button" onClick={() => setScope(s)} aria-pressed={scope === s}
          className={`${btn} ${scope === s ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}>{t.scopes[s]}</button>)}
        <button type="button" onClick={() => { setOrders(null); void load(); }} className={`${btn} ms-auto border-[#e8dfd1] bg-white text-[#59483B]`} aria-label="Refresh"><RefreshCw size={14} /></button>
      </div>
      {stats && <p className="rounded-xl border border-[#e8dfd1] bg-white px-4 py-3 text-xs text-[#59483B]"><strong>{t.stats} :</strong> {stats.confirmed} {t.confirmedN} · {stats.cancelled} {t.cancelledN} · {t.rate} {stats.confirmationRate ?? '—'} % · {stats.pending} {t.pending}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      {orders === null && <Loader2 size={18} className="animate-spin text-[#B89455]" />}
      {orders?.length === 0 && <p className="rounded-xl border border-dashed border-[#e8dfd1] bg-white p-8 text-center text-sm text-slate-500">{t.empty}</p>}

      <ul className="space-y-3">
        {orders?.map(o => {
          const mine = o.assignedTo === me.id, isOpen = open === o.id;
          const due = o.status === 'callback_scheduled' && o.callbackAt && Date.parse(o.callbackAt) <= Date.now();
          return <li key={o.id} className={`rounded-2xl border bg-white p-4 shadow-sm ${due ? 'border-amber-300' : 'border-[#e8dfd1]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-black text-[#59483B]"><span dir="ltr">{o.reference}</span>
                  <span className="rounded-full bg-[#F7F3ED] px-2 py-0.5 text-[11px] font-bold text-[#7f6334]">{label(o.status)}</span>
                  {due && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{t.due}</span>}</p>
                <p className="mt-1 text-sm font-semibold text-[#59483B]">{o.fullName}</p>
                <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-600"><MapPin size={13} className="mt-0.5 shrink-0" />{o.city} — {o.deliveryAddress}</p>
                <p className="mt-1 text-[11px] text-slate-500">{new Date(o.createdAt || o.date).toLocaleString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR')}
                  {o.callAttempts ? ` · ${o.callAttempts} ${t.attempts}` : ''}{o.assignedToName ? ` · ${t.assigned} ${o.assignedToName}` : ''}
                  {o.callbackAt && o.status === 'callback_scheduled' ? ` · ${t.callbackAt} ${new Date(o.callbackAt).toLocaleString(language === 'ar' ? 'ar-MA' : 'fr-FR')}` : ''}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a href={'tel:' + String(o.phoneNumber || '').replace(/\s+/g, '')} dir="ltr" className={`${btn} border-[#59483B] bg-[#59483B] text-white`}><Phone size={15} />{o.phoneNumber}</a>
                <a href={buildCustomerWhatsAppUrl(o.phoneNumber, t.waMsg(String(o.fullName || '').split(' ')[0], o.reference))} target="_blank" rel="noopener noreferrer" className={`${btn} border-[#b4e3c5] bg-[#eff9f0] text-[#14613f]`}><WhatsAppIcon className="h-4 w-4" />{t.whatsapp}</a>
                {!o.assignedTo && <button type="button" onClick={() => run(() => api(`/api/admin/orders/${o.id}/assign`, 'POST', { userId: me.id }))} className={`${btn} border-[#B89455] bg-[#F7F3ED] text-[#59483B]`}><UserCheck size={15} />{t.take}</button>}
                <button type="button" onClick={() => setOpen(isOpen ? null : o.id)} aria-expanded={isOpen} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><ChevronDown size={15} className={isOpen ? 'rotate-180' : ''} /></button>
              </div>
            </div>
            {o.duplicates?.length > 0 && <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertTriangle size={14} />{t.duplicate} <span dir="ltr">{o.duplicates.join(', ')}</span></p>}
            <div className="mt-3 rounded-xl bg-[#fbf8f3] p-3 text-xs text-[#59483B]">
              <p className="mb-1 font-bold">{t.items}</p>
              <ul className="space-y-0.5">{(o.items || []).map((it: any, i: number) => <li key={i}>{it.quantity} × {it.productName || it.name || it.productId}{[it.selectedSize, it.selectedColor].filter(Boolean).length ? ` (${[it.selectedSize, it.selectedColor].filter(Boolean).join(' · ')})` : ''} — {Number(it.price) * Number(it.quantity)} DH</li>)}</ul>
              <p className="mt-1 font-bold">{t.total} : {Number(o.total || 0).toFixed(2)} DH</p>
            </div>
            {isOpen && <OrderActions t={t} language={language} order={o} mine={mine} me={me} staff={staff} canAssign={can('orders.assign')} run={run} />}
          </li>;
        })}
      </ul>
    </div>
  );
}

function OrderActions({ t, language, order, mine, me, staff, canAssign, run }: any) {
  const [outcome, setOutcome] = useState<string>('answered');
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(localDT(new Date(Date.now() + 2 * 3600_000)));
  const [reason, setReason] = useState<string>(CANCEL_REASONS[0]);
  const [events, setEvents] = useState<any[] | null>(null);
  const editable = mine || !order.assignedTo || me.permissions.includes('orders.view_all');
  return <div className="mt-3 space-y-3 border-t border-[#f2ece2] pt-3">
    {canAssign && staff.length > 0 && <label className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#59483B]">{t.assignTo}
      <select value={order.assignedTo || ''} onChange={e => run(() => api(`/api/admin/orders/${order.id}/assign`, 'POST', { userId: e.target.value || null }))} className={`${input} w-auto`}>
        <option value="">{t.nobody}</option>{staff.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    {editable && <>
      <fieldset className="space-y-2">
        <legend className="text-xs font-bold text-[#59483B]">{t.outcome}</legend>
        <div className="flex flex-wrap gap-1.5">{CALL_OUTCOMES.map(c => <button key={c} type="button" onClick={() => setOutcome(c)} aria-pressed={outcome === c}
          className={`${btn} ${outcome === c ? 'border-[#59483B] bg-[#59483B] text-white' : 'border-[#e8dfd1] bg-white text-[#59483B]'}`}>{CALL_OUTCOME_LABELS[c][language as Lang]}</button>)}</div>
        {outcome === 'callback' && <label className="block text-xs font-bold text-[#59483B]"><CalendarClock size={13} className="me-1 inline" />{t.callbackAt}<input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} className={`${input} mt-1 max-w-xs`} /></label>}
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={t.note} className={input} />
        <button type="button" onClick={() => run(async () => { await api(`/api/admin/orders/${order.id}/call`, 'POST', { outcome, note, ...(outcome === 'callback' ? { callbackAt: new Date(when).toISOString() } : {}) }); setNote(''); })}
          className={`${btn} border-[#59483B] bg-white text-[#59483B]`}><Phone size={14} />{t.save}</button>
      </fieldset>
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" onClick={() => run(() => api(`/api/orders/${order.id}`, 'PUT', { status: 'confirmed', note }))} className={`${btn} border-[#3f5a3b] bg-[#3f5a3b] text-white`}><Check size={15} />{t.confirm}</button>
        <label className="text-xs font-bold text-[#59483B]">{t.cancelReason}
          <select value={reason} onChange={e => setReason(e.target.value)} className={`${input} mt-1 w-auto`}>{CANCEL_REASONS.map(r => <option key={r} value={r}>{CANCEL_REASON_LABELS[r][language as Lang]}</option>)}</select></label>
        <button type="button" onClick={() => { if (window.confirm(t.doCancel + ' ' + order.reference + ' ?')) void run(() => api(`/api/orders/${order.id}`, 'PUT', { status: 'cancelled', cancelReason: reason, note })); }} className={`${btn} border-red-200 bg-white text-red-700`}><X size={15} />{t.doCancel}</button>
      </div>
      <div className="flex gap-2"><input id={'note-' + order.id} maxLength={1000} placeholder={t.addNote} className={input} />
        <button type="button" onClick={() => { const el = document.getElementById('note-' + order.id) as HTMLInputElement; const v = el?.value.trim(); if (v) void run(async () => { await api(`/api/admin/orders/${order.id}/note`, 'POST', { note: v }); el.value = ''; }); }} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><MessageSquareText size={14} /></button></div>
    </>}
    <button type="button" onClick={async () => setEvents(events ? null : (await api(`/api/admin/orders/${order.id}/events`)).events)} className={`${btn} border-[#e8dfd1] bg-white text-[#59483B]`}><History size={14} />{t.history}</button>
    {events && <ol className="space-y-1 rounded-xl bg-[#fbf8f3] p-3 text-[11px] text-[#59483B]">
      {events.map((e: any) => <li key={e.id}><span className="text-slate-500">{new Date(e.at.replace(' ', 'T') + 'Z').toLocaleString(language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-FR')}</span> · <strong>{e.actor}</strong> · {t.types[e.type] || e.type}
        {e.outcome ? ` · ${CALL_OUTCOME_LABELS[e.outcome as keyof typeof CALL_OUTCOME_LABELS]?.[language as Lang] || e.outcome}` : ''}{e.to && e.to !== e.from ? ` · ${STATUS_LABELS[e.to as OrderStatus]?.[language as Lang] || e.to}` : ''}{e.note ? ` — « ${e.note} »` : ''}</li>)}
    </ol>}
  </div>;
}
