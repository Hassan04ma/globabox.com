import { useMemo, useState } from 'react';
import { Download, PackageCheck, Plus, Search, Trash2 } from 'lucide-react';
import { api, Badge, btnDanger, btnGhost, btnPrimary, Card, errorText, Field, fmtDate, input, L, mad, Notice, Refresh, Shell, Stat, Table, Tabs, Td, useLoad, type Lang, type Me } from './kit';

type Tab = 'stock' | 'suppliers' | 'po' | 'movements';
const mvLabel = (lang: Lang, t: string) => ({
  reserve: L(lang, 'Réservé (commande confirmée)', 'محجوز (طلبية مؤكدة)', 'Reserved (confirmed order)'), release: L(lang, 'Réservation libérée', 'تحرر الحجز', 'Reservation released'),
  ship_out: L(lang, 'Sorti (remis au transporteur)', 'خرج (عند شركة التوصيل)', 'Shipped out'), return_in: L(lang, 'Retour en stock', 'رجع للستوك', 'Returned to stock'),
  purchase_receipt: L(lang, 'Réception fournisseur', 'توصل من المورد', 'Supplier receipt'), adjustment: L(lang, 'Ajustement manuel', 'تعديل يدوي', 'Manual adjustment'),
} as Record<string, string>)[t] || t;
const reasons = (lang: Lang): Array<[string, string]> => [['count', L(lang, 'Inventaire physique', 'جرد', 'Stock count')], ['initial', L(lang, 'Stock initial', 'ستوك البداية', 'Initial stock')],
  ['damaged', L(lang, 'Endommagé', 'مخسر', 'Damaged')], ['lost', L(lang, 'Perdu', 'ضاع', 'Lost')], ['gift', L(lang, 'Cadeau / échantillon', 'هدية', 'Gift / sample')], ['found', L(lang, 'Retrouvé', 'تلقى', 'Found')], ['other', L(lang, 'Autre (note obligatoire)', 'أخرى (ملاحظة ضرورية)', 'Other (note required)')]];
const poStatus = (lang: Lang, s: string) => ({ draft: L(lang, 'Brouillon', 'مسودة', 'Draft'), ordered: L(lang, 'Commandé', 'مطلوب', 'Ordered'), partially_received: L(lang, 'Reçu en partie', 'توصل جزء', 'Partially received'),
  received: L(lang, 'Reçu', 'توصل', 'Received'), cancelled: L(lang, 'Annulé', 'ملغى', 'Cancelled') } as Record<string, string>)[s] || s;

export default function InventoryWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const can = (p: string) => me.permissions.includes(p);
  const tabs: Array<[Tab, string]> = [];
  if (can('inventory.view')) tabs.push(['stock', L(lang, 'Stock', 'الستوك', 'Stock')], ['movements', L(lang, 'Mouvements', 'الحركات', 'Movements')]);
  if (can('suppliers.view') || can('inventory.adjust')) tabs.push(['po', L(lang, 'Bons de commande', 'طلبات الشراء', 'Purchase orders')]);
  if (can('suppliers.view')) tabs.push(['suppliers', L(lang, 'Fournisseurs', 'الموردين', 'Suppliers')]);
  const [tab, setTab] = useState<Tab>(tabs[0]?.[0] || 'stock');
  return <Shell lang={lang}>
    <Tabs value={tab} onChange={setTab} items={tabs} />
    {tab === 'stock' && <Stock lang={lang} can={can} />}
    {tab === 'movements' && <Movements lang={lang} />}
    {tab === 'po' && <PurchaseOrders lang={lang} can={can} />}
    {tab === 'suppliers' && <Suppliers lang={lang} can={can} />}
  </Shell>;
}

function Stock({ lang, can }: { lang: Lang; can: (p: string) => boolean }) {
  const { data, error, loading, reload } = useLoad<any>('/api/admin/inventory');
  const sups = useLoad<any>(can('suppliers.view') ? '/api/admin/suppliers' : null);
  const [q, setQ] = useState(''), [only, setOnly] = useState<'all' | 'tracked' | 'alerts'>('all');
  const [edit, setEdit] = useState<any>(null), [adj, setAdj] = useState<any>(null), [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null);
  const items = useMemo(() => (data?.items || []).filter((i: any) => (!q || `${i.name} ${i.sku} ${i.productId}`.toLowerCase().includes(q.toLowerCase()))
    && (only === 'all' || (only === 'tracked' ? i.tracked : !!i.alert))), [data, q, only]);
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  if (!data) return <p className="p-6 text-center text-xs text-slate-500">…</p>;
  const s = data.summary;
  const saveEdit = async () => {
    try { await api(`/api/admin/inventory/${encodeURIComponent(edit.productId)}`, 'PUT', { reorderLevel: Number(edit.reorderLevel), location: edit.location, supplierId: edit.supplierId || null, syncStorefront: edit.syncStorefront, sku: edit.sku });
      setMsg({ k: 'ok', t: L(lang, 'Fiche stock enregistrée.', 'تسجلات.', 'Saved.') }); setEdit(null); void reload(); }
    catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); }
  };
  const untrack = async (i: any) => {
    try { await api(`/api/admin/inventory/${encodeURIComponent(i.productId)}`, 'PUT', { tracked: false }); void reload(); }
    catch (e: any) { setMsg({ k: 'error', t: e.message === 'stock_not_empty' ? L(lang, 'Mettez d’abord le stock à 0.', 'رجع الستوك ل 0 أولا.', 'Set stock to 0 first.') : errorText(lang, e.message) }); }
  };
  const saveAdj = async () => {
    try { const r: any = await api(`/api/admin/inventory/${encodeURIComponent(adj.productId)}/adjust`, 'POST', { mode: adj.mode, quantity: Number(adj.quantity), reason: adj.reason, note: adj.note });
      setMsg(r.warning ? { k: 'warn', t: L(lang, 'Stock inférieur aux réservations : des commandes confirmées risquent de manquer.', 'الستوك قل من المحجوز.', 'Stock is below reservations.') } : { k: 'ok', t: L(lang, 'Stock ajusté.', 'تعدل الستوك.', 'Stock adjusted.') });
      setAdj(null); void reload(); }
    catch (e: any) { setMsg({ k: 'error', t: ({ insufficient_stock: L(lang, 'Stock insuffisant.', 'الستوك ما كافيش.', 'Not enough stock.'), note_required: L(lang, 'Ajoutez une note.', 'زيد ملاحظة.', 'Add a note.') } as any)[e.message] || errorText(lang, e.message) }); }
  };
  return <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={L(lang, 'Produits suivis', 'المنتجات المتبعة', 'Tracked products')} value={`${s.tracked} / ${s.products}`} />
      <Stat label={L(lang, 'Unités en stock', 'القطع فالستوك', 'Units on hand')} value={s.units} hint={`${s.reserved} ${L(lang, 'réservées', 'محجوزة', 'reserved')}`} />
      <Stat label={L(lang, 'Valeur du stock (coût)', 'قيمة الستوك', 'Stock value (cost)')} value={mad(s.stockValue, lang)} hint={s.missingCost ? `${s.missingCost} ${L(lang, 'sans prix d’achat', 'بلا ثمن الشراء', 'without cost')}` : undefined} />
      <Stat label={L(lang, 'Alertes', 'تنبيهات', 'Alerts')} value={`${s.out} / ${s.low}`} hint={L(lang, 'ruptures / stock faible', 'نفاد / ستوك قليل', 'out / low')} tone={s.out ? 'bad' : undefined} />
    </div>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <Notice>{L(lang, 'Le suivi est activé produit par produit : les commandes confirmées réservent le stock, la remise au transporteur le déduit, les annulations libèrent et les retours réintègrent. « Synchroniser la boutique » met à jour la disponibilité affichée aux clients.',
      'التتبع كيتفعل منتج بمنتج: الطلبية المؤكدة كتحجز، التسليم لشركة التوصيل كينقص، الإلغاء كيحرر والرجوع كيرجع للستوك.', 'Tracking is enabled per product: confirmed orders reserve stock, carrier hand-over deducts it, cancellations release and returns restock.')}</Notice>
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <Field label={L(lang, 'Rechercher', 'قلب', 'Search')}><div className="relative"><Search size={14} className="absolute start-3 top-4 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} className={`${input} ps-8`} /></div></Field>
        <Tabs value={only} onChange={setOnly} items={[['all', L(lang, 'Tous', 'الكل', 'All')], ['tracked', L(lang, 'Suivis', 'متبعين', 'Tracked')], ['alerts', L(lang, 'Alertes', 'تنبيهات', 'Alerts'), s.out + s.low]]} />
      </div>
      <div className="flex gap-2"><Refresh onClick={reload} loading={loading} /><a className={btnGhost} href="/api/admin/inventory/export"><Download size={14} />CSV</a></div>
    </div>
    {edit && <Card title={`${L(lang, 'Fiche stock', 'بطاقة الستوك', 'Stock settings')} — ${edit.name}`}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="SKU"><input value={edit.sku} onChange={e => setEdit({ ...edit, sku: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Seuil d’alerte', 'حد التنبيه', 'Reorder level')}><input type="number" min={0} value={edit.reorderLevel} onChange={e => setEdit({ ...edit, reorderLevel: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Emplacement', 'المكان', 'Location')}><input value={edit.location} onChange={e => setEdit({ ...edit, location: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Fournisseur', 'المورد', 'Supplier')}><select value={edit.supplierId || ''} onChange={e => setEdit({ ...edit, supplierId: e.target.value })} className={input}>
          <option value="">—</option>{(sups.data?.suppliers || []).map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <label className="mt-6 flex items-center gap-2 text-xs font-bold text-[#59483B]"><input type="checkbox" checked={edit.syncStorefront} onChange={e => setEdit({ ...edit, syncStorefront: e.target.checked })} />{L(lang, 'Synchroniser la boutique', 'زامن مع المتجر', 'Sync storefront')}</label>
      </div>
      <div className="mt-3 flex gap-2"><button type="button" className={btnPrimary} onClick={saveEdit}>{L(lang, 'Enregistrer', 'سجل', 'Save')}</button><button type="button" className={btnGhost} onClick={() => setEdit(null)}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>
    </Card>}
    {adj && <Card title={`${L(lang, 'Ajuster le stock', 'عدل الستوك', 'Adjust stock')} — ${adj.name} (${adj.onHand})`}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={L(lang, 'Opération', 'العملية', 'Operation')}><select value={adj.mode} onChange={e => setAdj({ ...adj, mode: e.target.value })} className={input}>
          <option value="add">{L(lang, 'Ajouter', 'زيد', 'Add')}</option><option value="remove">{L(lang, 'Retirer', 'نقص', 'Remove')}</option><option value="set">{L(lang, 'Fixer la quantité comptée', 'حدد الكمية', 'Set counted quantity')}</option></select></Field>
        <Field label={L(lang, 'Quantité', 'الكمية', 'Quantity')}><input type="number" min={0} value={adj.quantity} onChange={e => setAdj({ ...adj, quantity: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Motif', 'السبب', 'Reason')}><select value={adj.reason} onChange={e => setAdj({ ...adj, reason: e.target.value })} className={input}>{reasons(lang).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
        <Field label={L(lang, 'Note', 'ملاحظة', 'Note')}><input value={adj.note} onChange={e => setAdj({ ...adj, note: e.target.value })} className={input} /></Field>
      </div>
      <div className="mt-3 flex gap-2"><button type="button" className={btnPrimary} onClick={saveAdj}>{L(lang, 'Valider', 'أكد', 'Confirm')}</button><button type="button" className={btnGhost} onClick={() => setAdj(null)}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>
    </Card>}
    <Table head={[L(lang, 'Produit', 'المنتج', 'Product'), 'SKU', L(lang, 'En stock', 'فالستوك', 'On hand'), L(lang, 'Réservé', 'محجوز', 'Reserved'), L(lang, 'Disponible', 'متوفر', 'Available'), L(lang, 'Fournisseur', 'المورد', 'Supplier'), L(lang, 'Boutique', 'المتجر', 'Storefront'), '']}
      empty={!items.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun produit.', 'ما كاين حتى منتج.', 'No product.')}</p> : null}>
      {items.map((i: any) => <tr key={i.productId}>
        <Td><div className="flex items-center gap-2">{i.image && <img src={i.image} alt="" loading="lazy" className="h-9 w-9 rounded-lg object-cover" />}<div><p className="font-bold">{i.name}</p>{i.location && <p className="text-[11px] text-slate-500">{i.location}</p>}</div></div></Td>
        <Td>{i.sku || '—'}</Td>
        <Td>{i.tracked ? i.onHand : <Badge>{L(lang, 'Non suivi', 'ما متبعش', 'Not tracked')}</Badge>}</Td>
        <Td>{i.tracked ? i.reserved : '—'}</Td>
        <Td>{i.tracked ? <Badge tone={i.alert === 'out' ? 'bad' : i.alert === 'low' ? 'warn' : 'ok'}>{i.available}</Badge> : '—'}</Td>
        <Td>{i.supplierName || '—'}</Td>
        <Td><Badge tone={i.stockStatus === 'out_of_stock' ? 'bad' : i.stockStatus === 'limited' ? 'warn' : 'ok'}>{i.stockStatus === 'out_of_stock' ? L(lang, 'Rupture', 'نفد', 'Out') : i.stockStatus === 'limited' ? L(lang, 'Limité', 'قليل', 'Limited') : L(lang, 'En stock', 'متوفر', 'In stock')}</Badge>{i.syncStorefront && <span className="ms-1 text-[10px] text-slate-500">sync</span>}</Td>
        <Td><div className="flex flex-wrap gap-1.5">
          {can('inventory.edit') && <button type="button" className={btnGhost} onClick={() => setEdit({ ...i, reorderLevel: i.reorderLevel ?? 2, syncStorefront: i.tracked ? i.syncStorefront : false })}>{i.tracked ? L(lang, 'Paramètres', 'الإعدادات', 'Settings') : L(lang, 'Suivre', 'تبع', 'Track')}</button>}
          {i.tracked && can('inventory.adjust') && <button type="button" className={btnGhost} onClick={() => setAdj({ ...i, mode: 'add', quantity: 1, reason: 'count', note: '' })}>{L(lang, 'Ajuster', 'عدل', 'Adjust')}</button>}
          {i.tracked && can('inventory.edit') && i.onHand === 0 && i.reserved === 0 && <button type="button" className={btnDanger} onClick={() => untrack(i)} aria-label="untrack"><Trash2 size={13} /></button>}
        </div></Td>
      </tr>)}
    </Table>
  </>;
}

function Movements({ lang }: { lang: Lang }) {
  const { data, error, loading, reload } = useLoad<any>('/api/admin/inventory/movements?limit=300');
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  return <>
    <div className="flex justify-end"><Refresh onClick={reload} loading={loading} /></div>
    <Table head={[L(lang, 'Date', 'التاريخ', 'Date'), L(lang, 'Produit', 'المنتج', 'Product'), L(lang, 'Mouvement', 'الحركة', 'Movement'), L(lang, 'Qté', 'الكمية', 'Qty'), L(lang, 'Stock après', 'الستوك من بعد', 'Stock after'), L(lang, 'Référence', 'المرجع', 'Reference'), L(lang, 'Par', 'من طرف', 'By')]}
      empty={data && !data.movements.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun mouvement.', 'ما كاين حتى حركة.', 'No movement.')}</p> : null}>
      {(data?.movements || []).map((m: any) => <tr key={m.id}>
        <Td>{fmtDate(m.created_at, lang, true)}</Td><Td>{m.name || m.product_id}</Td><Td>{mvLabel(lang, m.type)}{m.reason ? ` · ${m.reason}` : ''}{m.note ? <p className="text-[11px] text-slate-500">{m.note}</p> : null}</Td>
        <Td className={m.quantity < 0 ? 'text-red-700' : 'text-[#3f5a3b]'}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</Td><Td>{m.on_hand_after} <span className="text-slate-400">({m.reserved_after} {L(lang, 'rés.', 'محجوز', 'res.')})</span></Td>
        <Td className="font-mono text-[11px]">{m.reference || '—'}</Td><Td>{m.actor}</Td></tr>)}
    </Table>
  </>;
}

function PurchaseOrders({ lang, can }: { lang: Lang; can: (p: string) => boolean }) {
  const { data, error, loading, reload } = useLoad<any>('/api/admin/purchase-orders');
  const sups = useLoad<any>(can('suppliers.view') ? '/api/admin/suppliers' : null);
  const inv = useLoad<any>(can('inventory.view') || can('products.view') ? '/api/admin/inventory' : null);
  const [draft, setDraft] = useState<any>(null), [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null);
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  const create = async () => {
    try { const r: any = await api('/api/admin/purchase-orders', 'POST', { ...draft, items: draft.items.filter((i: any) => i.productId).map((i: any) => ({ productId: i.productId, quantity: Number(i.quantity), unitCost: Number(i.unitCost) })) });
      setMsg({ k: 'ok', t: `${L(lang, 'Bon de commande créé', 'تصاوب طلب الشراء', 'Purchase order created')} : ${r.reference}` }); setDraft(null); void reload(); }
    catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); }
  };
  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg({ k: 'ok', t: ok }); void reload(); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } };
  const products = inv.data?.items || [];
  return <>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <div className="flex justify-end gap-2"><Refresh onClick={reload} loading={loading} />
      {can('suppliers.create') && !draft && <button type="button" className={btnPrimary} onClick={() => setDraft({ supplierId: '', status: 'ordered', expectedDate: '', notes: '', items: [{ productId: '', quantity: 1, unitCost: '' }] })}><Plus size={14} />{L(lang, 'Nouveau bon de commande', 'طلب شراء جديد', 'New purchase order')}</button>}</div>
    {draft && <Card title={L(lang, 'Nouveau bon de commande', 'طلب شراء جديد', 'New purchase order')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={L(lang, 'Fournisseur', 'المورد', 'Supplier')}><select value={draft.supplierId} onChange={e => setDraft({ ...draft, supplierId: e.target.value })} className={input}><option value="">—</option>{(sups.data?.suppliers || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label={L(lang, 'Livraison prévue', 'التوصيل المتوقع', 'Expected')}><input type="date" value={draft.expectedDate} onChange={e => setDraft({ ...draft, expectedDate: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Statut', 'الحالة', 'Status')}><select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })} className={input}><option value="ordered">{poStatus(lang, 'ordered')}</option><option value="draft">{poStatus(lang, 'draft')}</option></select></Field>
      </div>
      <div className="mt-3 space-y-2">{draft.items.map((it: any, n: number) => <div key={n} className="grid gap-2 sm:grid-cols-[1fr_110px_130px_40px]">
        <select aria-label="product" value={it.productId} onChange={e => { const p = products.find((x: any) => x.productId === e.target.value); const items = [...draft.items]; items[n] = { ...it, productId: e.target.value, unitCost: it.unitCost || p?.cost || '' }; setDraft({ ...draft, items }); }} className={input}>
          <option value="">{L(lang, 'Produit…', 'المنتج…', 'Product…')}</option>{products.map((p: any) => <option key={p.productId} value={p.productId}>{p.name}</option>)}</select>
        <input aria-label="quantity" type="number" min={1} value={it.quantity} onChange={e => { const items = [...draft.items]; items[n] = { ...it, quantity: e.target.value }; setDraft({ ...draft, items }); }} className={input} />
        <input aria-label="unit cost" type="number" min={0} step="0.01" placeholder={L(lang, 'Coût unitaire', 'الثمن للوحدة', 'Unit cost')} value={it.unitCost} onChange={e => { const items = [...draft.items]; items[n] = { ...it, unitCost: e.target.value }; setDraft({ ...draft, items }); }} className={input} />
        <button type="button" className={btnDanger} aria-label="remove line" onClick={() => setDraft({ ...draft, items: draft.items.filter((_: any, k: number) => k !== n) })}><Trash2 size={13} /></button>
      </div>)}</div>
      <p className="mt-2 text-xs font-bold text-[#59483B]">Total : {mad(draft.items.reduce((a: number, i: any) => a + (Number(i.quantity) || 0) * (Number(i.unitCost) || 0), 0), lang)}</p>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={btnGhost} onClick={() => setDraft({ ...draft, items: [...draft.items, { productId: '', quantity: 1, unitCost: '' }] })}><Plus size={14} />{L(lang, 'Ligne', 'سطر', 'Line')}</button>
        <button type="button" className={btnPrimary} onClick={create}>{L(lang, 'Créer', 'صاوب', 'Create')}</button><button type="button" className={btnGhost} onClick={() => setDraft(null)}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>
    </Card>}
    <Table head={[L(lang, 'Référence', 'المرجع', 'Reference'), L(lang, 'Fournisseur', 'المورد', 'Supplier'), L(lang, 'Articles', 'المنتجات', 'Items'), 'Total', L(lang, 'Statut', 'الحالة', 'Status'), L(lang, 'Prévu', 'متوقع', 'Expected'), '']}
      empty={data && !data.purchaseOrders.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun bon de commande.', 'ما كاين حتى طلب شراء.', 'No purchase order.')}</p> : null}>
      {(data?.purchaseOrders || []).map((o: any) => <tr key={o.id}>
        <Td className="font-mono">{o.reference}<p className="text-[11px] text-slate-500">{fmtDate(o.createdAt, lang)}</p></Td><Td>{o.supplierName}</Td>
        <Td>{o.items.map((i: any) => <p key={i.productId}>{i.name} — {i.received}/{i.quantity}</p>)}</Td><Td>{mad(o.total, lang)}</Td>
        <Td><Badge tone={o.status === 'received' ? 'ok' : o.status === 'cancelled' ? 'bad' : o.status === 'partially_received' ? 'warn' : 'gold'}>{poStatus(lang, o.status)}</Badge></Td><Td>{o.expectedDate || '—'}</Td>
        <Td><div className="flex flex-wrap gap-1.5">
          {can('inventory.adjust') && ['ordered', 'partially_received', 'draft'].includes(o.status) && <button type="button" className={btnPrimary} onClick={() => act(() => api(`/api/admin/purchase-orders/${o.id}/receive`, 'POST', { recordExpense: can('finance.edit') }), L(lang, 'Réception enregistrée, stock mis à jour.', 'تسجل الاستلام وتزاد الستوك.', 'Receipt recorded, stock updated.'))}><PackageCheck size={14} />{L(lang, 'Tout réceptionner', 'استلم الكل', 'Receive all')}</button>}
          {can('suppliers.edit') && o.status === 'draft' && <button type="button" className={btnGhost} onClick={() => act(() => api(`/api/admin/purchase-orders/${o.id}`, 'PUT', { status: 'ordered' }), poStatus(lang, 'ordered'))}>{L(lang, 'Marquer commandé', 'دير مطلوب', 'Mark ordered')}</button>}
          {can('suppliers.edit') && ['draft', 'ordered'].includes(o.status) && <button type="button" className={btnDanger} onClick={() => act(() => api(`/api/admin/purchase-orders/${o.id}`, 'PUT', { status: 'cancelled' }), poStatus(lang, 'cancelled'))}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button>}
        </div></Td></tr>)}
    </Table>
  </>;
}

function Suppliers({ lang, can }: { lang: Lang; can: (p: string) => boolean }) {
  const { data, error, loading, reload } = useLoad<any>('/api/admin/suppliers');
  const [form, setForm] = useState<any>(null), [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null);
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  const save = async () => {
    try { await api(form.id ? `/api/admin/suppliers/${form.id}` : '/api/admin/suppliers', form.id ? 'PUT' : 'POST', { ...form, leadDays: Number(form.leadDays) || 0 });
      setMsg({ k: 'ok', t: L(lang, 'Fournisseur enregistré.', 'تسجل المورد.', 'Supplier saved.') }); setForm(null); void reload(); }
    catch (e: any) { setMsg({ k: 'error', t: e.message === 'name_required' ? L(lang, 'Le nom est obligatoire.', 'الاسم ضروري.', 'Name is required.') : errorText(lang, e.message) }); }
  };
  const remove = async (id: string) => { try { await api(`/api/admin/suppliers/${id}`, 'DELETE'); void reload(); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } };
  const F = (k: string, label: string, type = 'text') => <Field key={k} label={label}><input type={type} value={form[k] ?? ''} onChange={e => setForm({ ...form, [k]: e.target.value })} className={input} /></Field>;
  return <>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    <div className="flex justify-end gap-2"><Refresh onClick={reload} loading={loading} />{can('suppliers.create') && !form && <button type="button" className={btnPrimary} onClick={() => setForm({ name: '', contact: '', phone: '', email: '', city: '', website: '', leadDays: 0, notes: '' })}><Plus size={14} />{L(lang, 'Nouveau fournisseur', 'مورد جديد', 'New supplier')}</button>}</div>
    {form && <Card title={form.id ? form.name : L(lang, 'Nouveau fournisseur', 'مورد جديد', 'New supplier')}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {F('name', L(lang, 'Nom *', 'الاسم *', 'Name *'))}{F('contact', L(lang, 'Contact', 'الشخص', 'Contact'))}{F('phone', L(lang, 'Téléphone', 'الهاتف', 'Phone'), 'tel')}{F('email', 'Email', 'email')}
        {F('city', L(lang, 'Ville', 'المدينة', 'City'))}{F('website', L(lang, 'Site / boutique', 'الموقع', 'Website'), 'url')}{F('leadDays', L(lang, 'Délai (jours)', 'المدة (أيام)', 'Lead time (days)'), 'number')}{F('notes', L(lang, 'Notes', 'ملاحظات', 'Notes'))}
      </div>
      <div className="mt-3 flex gap-2"><button type="button" className={btnPrimary} onClick={save}>{L(lang, 'Enregistrer', 'سجل', 'Save')}</button><button type="button" className={btnGhost} onClick={() => setForm(null)}>{L(lang, 'Annuler', 'إلغاء', 'Cancel')}</button></div>
    </Card>}
    <Table head={[L(lang, 'Fournisseur', 'المورد', 'Supplier'), L(lang, 'Contact', 'الاتصال', 'Contact'), L(lang, 'Ville', 'المدينة', 'City'), L(lang, 'Délai', 'المدة', 'Lead'), L(lang, 'Produits', 'المنتجات', 'Products'), L(lang, 'Achats', 'المشتريات', 'Purchased'), '']}
      empty={data && !data.suppliers.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun fournisseur.', 'ما كاين حتى مورد.', 'No supplier.')}</p> : null}>
      {(data?.suppliers || []).map((s: any) => <tr key={s.id}>
        <Td><p className="font-bold">{s.name}</p>{s.website && <a href={s.website} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#B89455] underline">{s.website.replace(/^https?:\/\//, '').slice(0, 40)}</a>}</Td>
        <Td>{s.contact}<p className="text-[11px] text-slate-500">{s.phone} {s.email}</p></Td><Td>{s.city || '—'}</Td><Td>{s.lead_days ? `${s.lead_days} j` : '—'}</Td>
        <Td>{s.products}{s.open_orders ? <Badge tone="gold">{s.open_orders} {L(lang, 'en cours', 'جارية', 'open')}</Badge> : null}</Td><Td>{mad(s.purchased, lang)}</Td>
        <Td><div className="flex gap-1.5">{can('suppliers.edit') && <button type="button" className={btnGhost} onClick={() => setForm({ ...s, leadDays: s.lead_days })}>{L(lang, 'Modifier', 'عدل', 'Edit')}</button>}
          {can('suppliers.delete') && <button type="button" className={btnDanger} aria-label="delete" onClick={() => { if (window.confirm(L(lang, 'Supprimer ce fournisseur ?', 'تمسح هاد المورد؟', 'Delete this supplier?'))) void remove(s.id); }}><Trash2 size={13} /></button>}</div></Td></tr>)}
    </Table>
  </>;
}
