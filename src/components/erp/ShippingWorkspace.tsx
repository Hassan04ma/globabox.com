import { useState } from 'react';
import { ExternalLink, KeyRound, Plug, Plus, Printer, Truck, X } from 'lucide-react';
import { api, Badge, btnDanger, btnGhost, btnPrimary, Card, errorText, Field, fmtDate, input, L, mad, Notice, Refresh, Shell, Table, Tabs, Td, useLoad, type Lang, type Me } from './kit';

const STATUSES = ['created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned', 'cancelled'] as const;
export const shipLabel = (lang: Lang, s: string) => ({
  created: L(lang, 'Créée', 'مصاوبة', 'Created'), picked_up: L(lang, 'Ramassée', 'تهزات', 'Picked up'), in_transit: L(lang, 'En transit', 'فالطريق', 'In transit'),
  out_for_delivery: L(lang, 'En livraison', 'خارجة للتوصيل', 'Out for delivery'), delivered: L(lang, 'Livrée', 'توصلات', 'Delivered'),
  delivery_failed: L(lang, 'Échec de livraison', 'التوصيل فشل', 'Delivery failed'), returned: L(lang, 'Retournée', 'رجعات', 'Returned'), cancelled: L(lang, 'Annulée', 'ملغاة', 'Cancelled'),
} as Record<string, string>)[s] || s;
const tone = (s: string) => s === 'delivered' ? 'ok' : s === 'delivery_failed' || s === 'returned' ? 'bad' : s === 'cancelled' ? 'neutral' : 'gold';

export default function ShippingWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const can = (p: string) => me.permissions.includes(p);
  const [tab, setTab] = useState<'shipments' | 'integrations' | 'errors'>(can('shipping.view') ? 'shipments' : 'integrations');
  const tabs: Array<['shipments' | 'integrations' | 'errors', string]> = [];
  if (can('shipping.view')) tabs.push(['shipments', L(lang, 'Expéditions', 'الإرساليات', 'Shipments')]);
  if (can('integrations.view')) tabs.push(['integrations', L(lang, 'Transporteurs et intégrations', 'شركات التوصيل والربط', 'Carriers & integrations')], ['errors', L(lang, 'Erreurs d’intégration', 'أخطاء الربط', 'Integration errors')]);
  return <Shell lang={lang}>
    <Tabs value={tab} onChange={setTab} items={tabs} />
    {tab === 'shipments' && <Shipments lang={lang} can={can} />}
    {tab === 'integrations' && <Integrations lang={lang} can={can} />}
    {tab === 'errors' && <Errors lang={lang} />}
  </Shell>;
}

function Shipments({ lang, can }: { lang: Lang; can: (p: string) => boolean }) {
  const [status, setStatus] = useState(''), [q, setQ] = useState('');
  const { data, error, loading, reload } = useLoad<any>(`/api/admin/shipments?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) })}`, [status, q]);
  const carriers = useLoad<any>('/api/admin/carriers');
  const [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const enabled = (carriers.data?.carriers || []).filter((c: any) => c.enabled);
  const run = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg({ k: 'ok', t: ok }); await reload(); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } };

  return <>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    {error && <Notice kind="error">{errorText(lang, error)}</Notice>}
    {can('shipping.create') && !!data?.readyToShip?.length && <Card title={<span className="flex items-center gap-2"><Truck size={16} className="text-[#B89455]" />{L(lang, 'Commandes prêtes à expédier', 'طلبات واجدة للإرسال', 'Orders ready to ship')} ({data.readyToShip.length})</span>}>
      {!enabled.length && <Notice kind="warn">{L(lang, 'Activez au moins un transporteur dans « Transporteurs et intégrations ».', 'فعّل على الأقل شركة توصيل وحدة.', 'Enable at least one carrier in “Carriers & integrations”.')}</Notice>}
      <ul className="divide-y divide-[#f2ece2]">{data.readyToShip.map((o: any) => <CreateRow key={o.id} lang={lang} order={o} carriers={enabled}
        onCreate={(b: any) => run(() => api('/api/admin/shipments', 'POST', b), L(lang, 'Expédition créée.', 'الإرسالية تصاوبات.', 'Shipment created.'))} />)}</ul>
    </Card>}
    <div className="flex flex-wrap items-end gap-2">
      <Field label={L(lang, 'Statut', 'الحالة', 'Status')}><select value={status} onChange={e => setStatus(e.target.value)} className={input}><option value="">{L(lang, 'Tous', 'الكل', 'All')}</option>{STATUSES.map(s => <option key={s} value={s}>{shipLabel(lang, s)}</option>)}</select></Field>
      <Field label={L(lang, 'Recherche (référence ou suivi)', 'البحث (المرجع ولا رقم التتبع)', 'Search (reference or tracking)')}><input dir="ltr" value={q} onChange={e => setQ(e.target.value)} className={input} /></Field>
      <Refresh onClick={reload} loading={loading} />
    </div>
    <Table head={[L(lang, 'Commande', 'الطلبية', 'Order'), L(lang, 'Client', 'الزبون', 'Customer'), L(lang, 'Transporteur', 'الناقل', 'Carrier'), L(lang, 'N° de suivi', 'رقم التتبع', 'Tracking'), L(lang, 'Statut', 'الحالة', 'Status'), L(lang, 'Contre-remboursement', 'المبلغ عند الاستلام', 'COD'), L(lang, 'Frais', 'المصاريف', 'Fee'), '']}
      empty={data && !data.shipments.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucune expédition.', 'ما كاين حتى إرسالية.', 'No shipments.')}</p> : null}>
      {data?.shipments.map((s: any) => <ShipmentRow key={s.id} s={s} lang={lang} can={can} open={open === s.id} toggle={() => setOpen(open === s.id ? null : s.id)} run={run} />)}
    </Table>
  </>;
}

function CreateRow({ lang, order, carriers, onCreate }: any) {
  const [carrierId, setCarrierId] = useState(carriers[0]?.id || '');
  const [tracking, setTracking] = useState(''), [fee, setFee] = useState(''), [eta, setEta] = useState('');
  const carrier = carriers.find((c: any) => c.id === carrierId);
  return <li className="flex flex-wrap items-end gap-2 py-3">
    <div className="min-w-[180px] flex-1"><p className="text-sm font-bold text-[#59483B]" dir="ltr">{order.reference}</p><p className="text-xs text-slate-500">{order.fullName} · {order.city} · {mad(order.total, lang)}</p></div>
    <Field label={L(lang, 'Transporteur', 'الناقل', 'Carrier')}><select value={carrierId} onChange={e => setCarrierId(e.target.value)} className={input}>{carriers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label={L(lang, 'N° de suivi (si connu)', 'رقم التتبع (إلا كان)', 'Tracking no. (if known)')}><input dir="ltr" value={tracking} onChange={e => setTracking(e.target.value)} className={input} /></Field>
    <Field label={L(lang, 'Frais (MAD)', 'المصاريف', 'Fee (MAD)')}><input type="number" min="0" step="0.01" placeholder={String(carrier?.defaultFee ?? '')} value={fee} onChange={e => setFee(e.target.value)} className={`${input} w-24`} /></Field>
    <Field label={L(lang, 'Livraison estimée (transporteur)', 'التوصيل المتوقع (من الناقل)', 'ETA (from carrier)')}><input type="date" value={eta} onChange={e => setEta(e.target.value)} className={input} /></Field>
    <button type="button" disabled={!carrierId} onClick={() => onCreate({ orderId: order.id, carrierId, trackingNumber: tracking, ...(fee ? { shippingFee: Number(fee) } : {}), ...(eta ? { estimatedDelivery: eta } : {}) })} className={btnPrimary}><Plus size={14} />{L(lang, 'Créer l’expédition', 'صاوب الإرسالية', 'Create shipment')}</button>
  </li>;
}

function ShipmentRow({ s, lang, can, open, toggle, run }: any) {
  const [status, setStatus] = useState('picked_up'), [loc, setLoc] = useState(''), [note, setNote] = useState(''), [tracking, setTracking] = useState(s.trackingNumber || '');
  const [events, setEvents] = useState<any[] | null>(null);
  const closed = !s.active || s.status === 'cancelled';
  return <>
    <tr>
      <Td><span dir="ltr" className="font-bold">{s.orderRef}</span><br /><span className="text-slate-500">{fmtDate(s.createdAt, lang)}</span></Td>
      <Td>{s.customerName}<br /><span className="text-slate-500">{s.city}</span></Td>
      <Td>{s.carrierName}</Td>
      <Td><span dir="ltr" className="font-mono">{s.trackingNumber || '—'}</span></Td>
      <Td><Badge tone={tone(s.status) as any}>{shipLabel(lang, s.status)}</Badge>{s.settledAt && <><br /><Badge tone="ok">{L(lang, 'Réglée', 'مخلصة', 'Settled')}</Badge></>}</Td>
      <Td>{mad(s.codAmount, lang)}</Td><Td>{mad(s.shippingFee, lang)}</Td>
      <Td><div className="flex flex-wrap gap-1">
        <a href={s.labelUrl} target="_blank" rel="noopener noreferrer" className={btnGhost} title={L(lang, 'Étiquette', 'الملصق', 'Label')}><Printer size={14} /></a>
        <button type="button" onClick={async () => { toggle(); if (!open) setEvents((await api(`/api/admin/shipments/${s.id}/events`)).events); }} className={btnGhost}>{open ? <X size={14} /> : L(lang, 'Suivi', 'التتبع', 'Track')}</button>
      </div></Td>
    </tr>
    {open && <tr><td colSpan={8} className="border-t border-[#f2ece2] bg-[#fbf8f3] p-3">
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-bold text-[#59483B]">{L(lang, 'Historique du colis', 'تاريخ الطرد', 'Parcel history')}</p>
          <ol className="space-y-1 text-[11px]">{(events || []).map(e => <li key={e.id}><span className="text-slate-500">{fmtDate(e.at, lang, true)}</span> · <b>{shipLabel(lang, e.status)}</b>{e.location ? ` · ${e.location}` : ''}{e.note ? ` — ${e.note}` : ''} <span className="text-slate-400">({e.actor || e.source})</span></li>)}</ol>
        </div>
        {!closed && can('shipping.edit') && <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <Field label={L(lang, 'Nouveau statut', 'حالة جديدة', 'New status')}><select value={status} onChange={e => setStatus(e.target.value)} className={input}>{STATUSES.filter(x => x !== 'created' && x !== 'cancelled').map(x => <option key={x} value={x}>{shipLabel(lang, x)}</option>)}</select></Field>
            <Field label={L(lang, 'Lieu', 'المكان', 'Location')}><input value={loc} onChange={e => setLoc(e.target.value)} className={input} /></Field>
          </div>
          <input value={note} onChange={e => setNote(e.target.value)} placeholder={L(lang, 'Note (facultatif)', 'ملاحظة', 'Note (optional)')} className={input} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(() => api(`/api/admin/shipments/${s.id}/events`, 'POST', { status, location: loc, note }), L(lang, 'Statut enregistré et commande mise à jour.', 'الحالة تسجلات.', 'Status saved, order updated.'))} className={btnPrimary}>{L(lang, 'Enregistrer le statut', 'سجل الحالة', 'Save status')}</button>
            {s.status === 'created' && can('shipping.delete') && <button type="button" onClick={() => { if (window.confirm(L(lang, 'Annuler cette expédition ?', 'نلغيو هاد الإرسالية؟', 'Cancel this shipment?'))) void run(() => api(`/api/admin/shipments/${s.id}/cancel`, 'POST', {}), 'OK'); }} className={btnDanger}>{L(lang, 'Annuler l’expédition', 'لغي الإرسالية', 'Cancel shipment')}</button>}
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-[#efe7da] pt-2">
            <Field label={L(lang, 'N° de suivi', 'رقم التتبع', 'Tracking no.')}><input dir="ltr" value={tracking} onChange={e => setTracking(e.target.value)} className={input} /></Field>
            <button type="button" onClick={() => run(() => api(`/api/admin/shipments/${s.id}`, 'PATCH', { trackingNumber: tracking }), 'OK')} className={btnGhost}>{L(lang, 'Mettre à jour', 'حدّث', 'Update')}</button>
          </div>
        </div>}
      </div>
    </td></tr>}
  </>;
}

function Integrations({ lang, can }: { lang: Lang; can: (p: string) => boolean }) {
  const { data, error, reload } = useLoad<any>('/api/admin/carriers');
  const [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null);
  const [name, setName] = useState('');
  const edit = can('integrations.edit');
  return <>
    <Notice>{L(lang,
      'Chaque transporteur fonctionne en mode manuel (expéditions, numéros de suivi, statuts, étiquettes GLOBABOX). Les appels API réels ne sont activés que pour une intégration vérifiée avec la documentation officielle et des identifiants valides : aujourd’hui, le bac à sable AMEEX (lecture seule). Les identifiants sont chiffrés et ne sont jamais réaffichés.',
      'كل شركة توصيل كتخدم بالطريقة اليدوية (إرساليات، أرقام التتبع، الحالات، ملصقات GLOBABOX). الربط الحقيقي بالـAPI كيتفعل غير ملي يتأكد مع الوثائق الرسمية والمفاتيح الصحيحة: دابا غير بيئة الاختبار ديال AMEEX (قراءة فقط). المفاتيح مشفرة وما كيبانوش عاوتاني.',
      'Every carrier works in manual mode (shipments, tracking numbers, statuses, GLOBABOX labels). Real API calls are only enabled for an integration verified against official documentation with valid credentials: today, the AMEEX sandbox (read-only). Credentials are encrypted and never shown again.')}</Notice>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    {error && <Notice kind="error">{errorText(lang, error)}</Notice>}
    {data && !data.canStoreCredentials && <Notice kind="warn">{L(lang, 'Le secret ADMIN_SESSION_SECRET (32+ caractères) est requis pour chiffrer les identifiants.', 'خاص السر ADMIN_SESSION_SECRET باش نشفرو المفاتيح.', 'ADMIN_SESSION_SECRET (32+ chars) is required to encrypt credentials.')}</Notice>}
    <div className="grid gap-3 xl:grid-cols-2">{data?.carriers.map((c: any) => <CarrierCard key={c.id} c={c} lang={lang} edit={edit} onDone={(k: any, t: string) => { setMsg({ k, t }); void reload(); }} />)}</div>
    {edit && <Card title={L(lang, 'Ajouter un transporteur personnalisé', 'زيد شركة توصيل أخرى', 'Add a custom carrier')}>
      <div className="flex flex-wrap gap-2"><input value={name} onChange={e => setName(e.target.value)} placeholder={L(lang, 'Nom du transporteur', 'سمية الشركة', 'Carrier name')} className={`${input} mt-0 max-w-xs`} />
        <button type="button" disabled={!name.trim()} onClick={async () => { try { await api('/api/admin/carriers', 'POST', { name }); setName(''); await reload(); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } }} className={btnPrimary}><Plus size={14} />{L(lang, 'Ajouter', 'زيد', 'Add')}</button></div>
    </Card>}
  </>;
}

function CarrierCard({ c, lang, edit, onDone }: any) {
  const [f, setF] = useState({ enabled: c.enabled, mode: c.mode, defaultFee: c.defaultFee, returnFee: c.returnFee, codCommissionPct: c.codCommissionPct, pickupAddress: c.pickupAddress, trackingUrl: c.trackingUrl, notes: c.notes });
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const apiBadge = c.apiStatus === 'sandbox_implementation' ? <Badge tone="gold">{L(lang, 'API : bac à sable AMEEX (lecture)', 'API: اختبار AMEEX', 'API: AMEEX sandbox (read)')}</Badge>
    : c.apiStatus === 'production_not_enabled' ? <Badge tone="warn">{L(lang, 'API production non activée', 'API الإنتاج ما مفعلاش', 'Production API not enabled')}</Badge>
    : <Badge>{L(lang, 'Manuel — API en attente de documentation', 'يدوي — API فانتظار الوثائق', 'Manual — API awaiting documentation')}</Badge>;
  const save = async () => {
    setBusy(true);
    try {
      const credentials = Object.fromEntries(Object.entries(creds).filter(([, v]) => v !== undefined));
      await api(`/api/admin/carriers/${c.id}`, 'PUT', { ...f, defaultFee: Number(f.defaultFee), returnFee: Number(f.returnFee), codCommissionPct: Number(f.codCommissionPct), ...(Object.keys(credentials).length ? { credentials } : {}) });
      setCreds({}); onDone('ok', `${c.name} : ${L(lang, 'enregistré', 'تسجل', 'saved')}`);
    } catch (e: any) { onDone('error', errorText(lang, e.message)); } finally { setBusy(false); }
  };
  const test = async () => { setBusy(true); try { const r = await api(`/api/admin/carriers/${c.id}/test`, 'POST', {}); onDone(r.ok ? 'ok' : r.supported ? 'error' : 'warn', `${c.name} : ${r.message}`); } catch (e: any) { onDone('error', errorText(lang, e.message)); } finally { setBusy(false); } };
  return <Card title={<span className="flex flex-wrap items-center gap-2"><Plug size={15} className="text-[#B89455]" />{c.name} {f.enabled ? <Badge tone="ok">{L(lang, 'Actif', 'مفعل', 'Enabled')}</Badge> : <Badge>{L(lang, 'Inactif', 'موقوف', 'Disabled')}</Badge>} {apiBadge}
    <Badge tone={c.mode === 'production' ? 'bad' : 'neutral'}>{c.mode === 'production' ? L(lang, 'Mode production', 'وضع الإنتاج', 'Production mode') : L(lang, 'Mode test', 'وضع الاختبار', 'Test mode')}</Badge></span>}>
    <fieldset disabled={!edit || busy} className="grid gap-2 sm:grid-cols-2">
      <label className="flex items-center gap-2 text-xs font-bold text-[#59483B]"><input type="checkbox" checked={f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} />{L(lang, 'Utiliser ce transporteur', 'استعمل هاد الناقل', 'Use this carrier')}</label>
      <Field label={L(lang, 'Mode', 'الوضع', 'Mode')}><select value={f.mode} onChange={e => setF({ ...f, mode: e.target.value })} className={input}><option value="test">{L(lang, 'Test', 'اختبار', 'Test')}</option><option value="production">{L(lang, 'Production', 'إنتاج', 'Production')}</option></select></Field>
      <Field label={L(lang, 'Frais de livraison (MAD)', 'مصاريف التوصيل', 'Delivery fee (MAD)')}><input type="number" min="0" step="0.01" value={f.defaultFee} onChange={e => setF({ ...f, defaultFee: e.target.value })} className={input} /></Field>
      <Field label={L(lang, 'Frais de retour (MAD)', 'مصاريف الرجوع', 'Return fee (MAD)')}><input type="number" min="0" step="0.01" value={f.returnFee} onChange={e => setF({ ...f, returnFee: e.target.value })} className={input} /></Field>
      <Field label={L(lang, 'Commission COD (%)', 'عمولة الدفع عند الاستلام', 'COD commission (%)')}><input type="number" min="0" max="100" step="0.01" value={f.codCommissionPct} onChange={e => setF({ ...f, codCommissionPct: e.target.value })} className={input} /></Field>
      <Field label={L(lang, 'Adresse de ramassage', 'عنوان الاستلام', 'Pickup address')}><input value={f.pickupAddress} onChange={e => setF({ ...f, pickupAddress: e.target.value })} className={input} /></Field>
      <Field label={L(lang, 'Lien de suivi public (https, avec {tracking})', 'رابط التتبع العمومي', 'Public tracking link (https, with {tracking})')} className="sm:col-span-2"><input dir="ltr" value={f.trackingUrl} placeholder="https://…?n={tracking}" onChange={e => setF({ ...f, trackingUrl: e.target.value })} className={input} /></Field>
      <div className="rounded-lg border border-dashed border-[#d9c9ad] p-2 sm:col-span-2">
        <p className="flex items-center gap-1 text-[11px] font-bold text-[#7f6334]"><KeyRound size={12} />{L(lang, 'Identifiants API (chiffrés, jamais réaffichés)', 'مفاتيح API (مشفرة)', 'API credentials (encrypted, never shown again)')}</p>
        {c.kind === 'ameex' && <p className="mt-1 text-[11px] text-slate-500">{L(lang, 'Le bac à sable AMEEX existant utilise les secrets Cloudflare AMEEX_API_ID et AMEEX_API_KEY_TEST (inchangés).', 'الاختبار ديال AMEEX كيستعمل أسرار Cloudflare.', 'The existing AMEEX sandbox uses Cloudflare secrets AMEEX_API_ID and AMEEX_API_KEY_TEST (unchanged).')}</p>}
        <div className="mt-1 grid gap-2 sm:grid-cols-2">{c.credentialFields.map((k: string) => <Field key={k} label={<>{k} {c.credentialsSet.includes(k) ? <Badge tone="ok">{L(lang, 'enregistré', 'مسجل', 'set')}</Badge> : null}</>}>
          <input type="password" autoComplete="off" dir="ltr" value={creds[k] ?? ''} placeholder={c.credentialsSet.includes(k) ? '••••••••' : ''} onChange={e => setCreds({ ...creds, [k]: e.target.value })} className={input} /></Field>)}</div>
      </div>
    </fieldset>
    {c.lastTestAt && <p className="mt-2 text-[11px] text-slate-500">{L(lang, 'Dernier test', 'آخر اختبار', 'Last test')} {fmtDate(c.lastTestAt, lang, true)} : {c.lastTestResult}</p>}
    {edit && <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={save} className={btnPrimary}>{L(lang, 'Enregistrer', 'سجل', 'Save')}</button>
      <button type="button" disabled={busy} onClick={test} className={btnGhost}><ExternalLink size={14} />{L(lang, 'Tester la connexion', 'جرب الاتصال', 'Test connection')}</button>
    </div>}
  </Card>;
}

function Errors({ lang }: { lang: Lang }) {
  const { data, reload, loading } = useLoad<any>('/api/admin/integration-errors');
  return <>
    <div className="flex justify-end"><Refresh onClick={reload} loading={loading} /></div>
    <Table head={[L(lang, 'Date', 'التاريخ', 'Date'), L(lang, 'Transporteur', 'الناقل', 'Carrier'), L(lang, 'Action', 'العملية', 'Action'), L(lang, 'Message', 'الرسالة', 'Message')]} minWidth={600}
      empty={data && !data.errors.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucune erreur.', 'ما كاين حتى خطأ.', 'No errors.')}</p> : null}>
      {data?.errors.map((e: any) => <tr key={e.id}><Td>{fmtDate(e.at, lang, true)}</Td><Td>{e.carrier_id}</Td><Td>{e.action}</Td><Td>{e.message}</Td></tr>)}
    </Table>
  </>;
}
