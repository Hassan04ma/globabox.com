import { itemDetails } from '../../variants/model';
import { useState } from 'react';
import { ArrowLeft, Download, MessageCircle, Phone, Search, ShieldAlert } from 'lucide-react';
import { STATUS_LABELS } from '../../orderStatuses';
import { api, Badge, btnDanger, btnGhost, btnPrimary, Card, errorText, Field, fmtDate, input, L, mad, Notice, Refresh, Shell, Stat, Table, Tabs, Td, useLoad, type Lang, type Me } from './kit';

const segLabel = (lang: Lang, s: string) => ({
  new: L(lang, 'Nouveau', 'جديد', 'New'), repeat: L(lang, 'Fidèle', 'وفي', 'Repeat'), vip: 'VIP', at_risk: L(lang, 'À relancer', 'خاصو تذكير', 'Win-back'),
  risky: L(lang, 'Retours fréquents', 'كيرجع بزاف', 'Frequent returns'), blocked: L(lang, 'Bloqué', 'محظور', 'Blocked'),
} as Record<string, string>)[s] || s;
const segTone = (s: string) => (s === 'vip' ? 'gold' : s === 'repeat' ? 'ok' : s === 'risky' || s === 'blocked' ? 'bad' : s === 'at_risk' ? 'warn' : 'neutral') as any;
const wa = (phone: string) => `https://wa.me/212${phone.replace(/^0/, '')}`;

export default function CrmWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const [open, setOpen] = useState<string | null>(null);
  return <Shell lang={lang}>{open ? <Detail lang={lang} me={me} phone={open} back={() => setOpen(null)} /> : <List lang={lang} me={me} onOpen={setOpen} />}</Shell>;
}

function List({ lang, me, onOpen }: { lang: Lang; me: Me; onOpen: (p: string) => void }) {
  const [q, setQ] = useState(''), [seg, setSeg] = useState(''), [applied, setApplied] = useState('');
  const { data, error, loading, reload } = useLoad<any>(`/api/admin/crm/customers?${new URLSearchParams({ q: applied, segment: seg })}`, [applied, seg]);
  const canExport = me.permissions.includes('crm.export') || me.permissions.includes('customers.export');
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  const s = data?.summary;
  return <>
    {s && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={L(lang, 'Clients', 'الزبناء', 'Customers')} value={s.customers} hint={`${s.buyers} ${L(lang, 'avec au moins une livraison', 'عندهم توصيلة وحدة على الأقل', 'with a delivery')}`} />
      <Stat label={L(lang, 'Taux de réachat', 'نسبة الشراء من جديد', 'Repeat rate')} value={s.repeatRate === null ? '—' : `${s.repeatRate} %`} />
      <Stat label={L(lang, 'Valeur client moyenne', 'متوسط قيمة الزبون', 'Avg. customer value')} value={s.avgLifetimeValue === null ? '—' : mad(s.avgLifetimeValue, lang)} />
      <Stat label="VIP" value={s.segments.vip} hint={`${s.segments.at_risk} ${L(lang, 'à relancer', 'خاصهم تذكير', 'to win back')} · ${s.segments.risky} ${L(lang, 'retours fréquents', 'كيرجعو بزاف', 'frequent returns')}`} />
    </div>}
    <Notice>{L(lang, 'Fiches construites à partir des vraies commandes (un client = un numéro de téléphone, tous formats confondus). Segments automatiques : VIP (≥ 2 000 MAD livrés ou ≥ 4 livraisons), fidèle (≥ 2 livraisons), à relancer (aucune commande depuis 90 jours), retours fréquents (≥ 2 retours et ≥ 50 %).',
      'الفيشات مبنية على الطلبيات الحقيقية (زبون = رقم هاتف).', 'Profiles are built from real orders (one customer = one phone number, any format).')}</Notice>
    <div className="flex flex-wrap items-end justify-between gap-2">
      <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); setApplied(q); }}>
        <Field label={L(lang, 'Nom, téléphone ou ville', 'الاسم، الهاتف أو المدينة', 'Name, phone or city')}><div className="relative"><Search size={14} className="absolute start-3 top-4 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} className={`${input} ps-8`} /></div></Field>
        <button type="submit" className={btnPrimary}>{L(lang, 'Rechercher', 'قلب', 'Search')}</button>
      </form>
      <div className="flex gap-2"><Refresh onClick={reload} loading={loading} />{canExport && <a className={btnGhost} href="/api/admin/crm/export"><Download size={14} />CSV</a>}</div>
    </div>
    <Tabs value={seg} onChange={setSeg} items={[['', L(lang, 'Tous', 'الكل', 'All')], ...(['vip', 'repeat', 'new', 'at_risk', 'risky', 'blocked'].map(x => [x, segLabel(lang, x), s?.segments[x]]) as any)]} />
    <Table head={[L(lang, 'Client', 'الزبون', 'Customer'), L(lang, 'Téléphone', 'الهاتف', 'Phone'), L(lang, 'Ville', 'المدينة', 'City'), L(lang, 'Commandes', 'الطلبيات', 'Orders'), L(lang, 'Total livré', 'المجموع الموصل', 'Delivered'), L(lang, 'Retours', 'الرجوع', 'Returns'), L(lang, 'Dernière', 'الأخيرة', 'Last'), '']}
      empty={data && !data.customers.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun client correspondant.', 'ما كاين حتى زبون.', 'No matching customer.')}</p> : null}>
      {(data?.customers || []).map((c: any) => <tr key={c.phone} className="cursor-pointer hover:bg-[#fbf8f3]" onClick={() => onOpen(c.phone)}>
        <Td><p className="font-bold">{c.name || '—'}</p><div className="mt-1 flex flex-wrap gap-1">{c.segments.map((x: string) => <Badge key={x} tone={segTone(x)}>{segLabel(lang, x)}</Badge>)}{c.tags.map((t: string) => <Badge key={t}>#{t}</Badge>)}</div></Td>
        <Td className="font-mono">{c.phone}</Td><Td>{c.city || '—'}</Td><Td>{c.orders} <span className="text-slate-400">({c.delivered} ✓)</span></Td><Td>{mad(c.spent, lang)}</Td>
        <Td>{c.returned ? <Badge tone={c.returnRate >= 50 ? 'bad' : 'warn'}>{c.returned} · {c.returnRate} %</Badge> : '—'}</Td><Td>{fmtDate(c.last, lang)}</Td>
        <Td><button type="button" className={btnGhost} onClick={e => { e.stopPropagation(); onOpen(c.phone); }}>{L(lang, 'Fiche', 'الفيشة', 'Open')}</button></Td></tr>)}
    </Table>
    {data && data.total > data.customers.length && <Notice>{L(lang, `${data.customers.length} premiers résultats sur ${data.total} : affinez la recherche.`, `${data.customers.length} من ${data.total}`, `First ${data.customers.length} of ${data.total}: refine the search.`)}</Notice>}
  </>;
}

function Detail({ lang, me, phone, back }: { lang: Lang; me: Me; phone: string; back: () => void }) {
  const { data, error, reload } = useLoad<any>(`/api/admin/crm/customers/${encodeURIComponent(phone)}`);
  const canEdit = me.permissions.includes('crm.edit');
  const [note, setNote] = useState(''), [tags, setTags] = useState<string | null>(null), [reason, setReason] = useState(''), [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null);
  if (error) return <><button type="button" className={btnGhost} onClick={back}><ArrowLeft size={14} /></button><Notice kind="error">{errorText(lang, error)}</Notice></>;
  if (!data) return <p className="p-6 text-center text-xs text-slate-500">…</p>;
  const c = data.customer;
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg({ k: 'ok', t: ok }); await reload(); } catch (e: any) { setMsg({ k: 'error', t: e.message === 'block_reason_required' ? L(lang, 'Indiquez le motif du blocage.', 'كتب السبب.', 'Give a reason.') : errorText(lang, e.message) }); } };
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className={btnGhost} onClick={back}><ArrowLeft size={14} />{L(lang, 'Clients', 'الزبناء', 'Customers')}</button>
      <div className="flex gap-2"><a className={btnGhost} href={`tel:${c.phone}`}><Phone size={14} />{c.phone}</a><a className={btnGhost} href={wa(c.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} />WhatsApp</a></div>
    </div>
    <Card title={<span className="flex flex-wrap items-center gap-2">{c.name || c.phone}{c.segments.map((x: string) => <Badge key={x} tone={segTone(x)}>{segLabel(lang, x)}</Badge>)}</span>}>
      {c.blocked && <Notice kind="error"><ShieldAlert size={13} className="inline" /> {L(lang, 'Client bloqué', 'زبون محظور', 'Blocked customer')} : {c.blockReason}</Notice>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={L(lang, 'Commandes', 'الطلبيات', 'Orders')} value={c.orders} /><Stat label={L(lang, 'Livrées', 'موصلة', 'Delivered')} value={c.delivered} />
        <Stat label={L(lang, 'Total livré', 'المجموع', 'Delivered total')} value={mad(c.spent, lang)} /><Stat label={L(lang, 'Panier moyen', 'متوسط السلة', 'Avg. basket')} value={c.avgBasket === null ? '—' : mad(c.avgBasket, lang)} />
        <Stat label={L(lang, 'Taux de retour', 'نسبة الرجوع', 'Return rate')} value={c.returnRate === null ? '—' : `${c.returnRate} %`} tone={c.returnRate >= 50 ? 'bad' : undefined} />
      </div>
      <p className="mt-2 text-[11px] text-slate-500">{c.city} · {L(lang, 'client depuis', 'زبون من', 'customer since')} {fmtDate(c.first, lang)}</p>
    </Card>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
      <Table minWidth={560} head={[L(lang, 'Commande', 'الطلبية', 'Order'), L(lang, 'Articles', 'المنتجات', 'Items'), 'Total', L(lang, 'Statut', 'الحالة', 'Status')]}>
        {data.orders.map((o: any) => <tr key={o.id}><Td className="font-mono">{o.reference}<p className="text-[11px] text-slate-500">{fmtDate(o.createdAt, lang)}</p></Td>
          <Td>{o.items.map((i: any, n: number) => <p key={n}>{i.quantity}× {i.name}{itemDetails({ options: i.options, selectedColor: i.color, selectedSize: i.size, sku: i.sku }, lang)}</p>)}</Td><Td>{mad(o.total, lang)}</Td>
          <Td><Badge tone={o.status === 'delivered' ? 'ok' : ['returned', 'refused', 'cancelled'].includes(o.status) ? 'bad' : 'gold'}>{(STATUS_LABELS as any)[o.status]?.[lang] || o.status}</Badge></Td></tr>)}
      </Table>
      <div className="space-y-3">
        {canEdit && <Card title={L(lang, 'Tags et blocage', 'التاگات والحظر', 'Tags & blocking')}>
          <Field label={L(lang, 'Tags (séparés par des virgules)', 'تاگات (مفرقين بفاصلة)', 'Tags (comma-separated)')}><input value={tags ?? c.tags.join(', ')} onChange={e => setTags(e.target.value)} className={input} /></Field>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => run(() => api(`/api/admin/crm/customers/${c.phone}`, 'PUT', { tags: (tags ?? c.tags.join(',')).split(',').map(t => t.trim()).filter(Boolean) }), L(lang, 'Tags enregistrés.', 'تسجلو.', 'Tags saved.'))}>{L(lang, 'Enregistrer', 'سجل', 'Save')}</button>
            {c.blocked ? <button type="button" className={btnGhost} onClick={() => run(() => api(`/api/admin/crm/customers/${c.phone}`, 'PUT', { blocked: false }), L(lang, 'Client débloqué.', 'تحيد الحظر.', 'Unblocked.'))}>{L(lang, 'Débloquer', 'حيد الحظر', 'Unblock')}</button> : null}
          </div>
          {!c.blocked && <div className="mt-3 flex items-end gap-2"><Field className="flex-1" label={L(lang, 'Motif de blocage', 'سبب الحظر', 'Block reason')}><input value={reason} onChange={e => setReason(e.target.value)} className={input} /></Field>
            <button type="button" className={btnDanger} onClick={() => run(() => api(`/api/admin/crm/customers/${c.phone}`, 'PUT', { blocked: true, blockReason: reason }), L(lang, 'Client bloqué.', 'تحظر.', 'Blocked.'))}>{L(lang, 'Bloquer', 'احظر', 'Block')}</button></div>}
        </Card>}
        <Card title={L(lang, 'Notes internes', 'ملاحظات داخلية', 'Internal notes')}>
          {canEdit && <form className="mb-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (note.trim()) void run(async () => { await api(`/api/admin/crm/customers/${c.phone}/notes`, 'POST', { body: note }); setNote(''); }, L(lang, 'Note ajoutée.', 'تزادت.', 'Note added.')); }}>
            <input value={note} onChange={e => setNote(e.target.value)} className={input} aria-label="note" /><button type="submit" className={btnPrimary}>+</button></form>}
          {data.notes.length ? data.notes.map((n: any) => <div key={n.id} className="border-t border-[#f2ece2] py-2 text-xs text-[#59483B]"><p>{n.body}</p><p className="text-[11px] text-slate-500">{n.author} · {fmtDate(n.created_at, lang, true)}</p></div>)
            : <p className="text-xs text-slate-500">{L(lang, 'Aucune note.', 'ما كاين حتى ملاحظة.', 'No note.')}</p>}
        </Card>
      </div>
    </div>
  </>;
}
