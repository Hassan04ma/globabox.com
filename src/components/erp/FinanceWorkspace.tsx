import { useMemo, useState } from 'react';
import { Download, FileUp, Plus, Trash2, Wallet } from 'lucide-react';
import { api, Badge, btnDanger, btnGhost, btnPrimary, Card, errorText, Field, fmtDate, input, L, mad, Notice, Refresh, Shell, Stat, Table, Tabs, Td, useLoad, type Lang, type Me } from './kit';

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);
const catLabel = (lang: Lang, c: string) => ({
  advertising: L(lang, 'Publicité', 'الإشهار', 'Advertising'), packaging: L(lang, 'Emballage', 'التغليف', 'Packaging'), salaries: L(lang, 'Salaires', 'الأجور', 'Salaries'),
  rent: L(lang, 'Loyer', 'الكراء', 'Rent'), software: L(lang, 'Logiciels et abonnements', 'البرامج والاشتراكات', 'Software & subscriptions'),
  shipping_other: L(lang, 'Livraison (autre)', 'التوصيل (أخرى)', 'Shipping (other)'), fees: L(lang, 'Frais bancaires', 'مصاريف بنكية', 'Bank fees'),
  stock_purchase: L(lang, 'Achat de stock', 'شراء السلعة', 'Stock purchase'), other: L(lang, 'Autre', 'أخرى', 'Other'),
} as Record<string, string>)[c] || c;
const pctTxt = (v: number | null) => v === null ? '—' : `${v.toLocaleString('fr-FR')} %`;

export default function FinanceWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const can = (p: string) => me.permissions.includes(p);
  const tabs: Array<['overview' | 'expenses' | 'cod' | 'settlements', string]> = [];
  if (can('finance.view')) tabs.push(['overview', L(lang, 'Vue financière', 'نظرة مالية', 'Overview')], ['expenses', L(lang, 'Dépenses', 'المصاريف', 'Expenses')]);
  if (can('cod.view')) tabs.push(['cod', L(lang, 'COD à encaisser', 'الفلوس عند شركات التوصيل', 'COD outstanding')], ['settlements', L(lang, 'Règlements COD', 'التسويات', 'COD settlements')]);
  const [tab, setTab] = useState(tabs[0]?.[0] || 'overview');
  const [from, setFrom] = useState(daysAgo(29)), [to, setTo] = useState(today());
  return <Shell lang={lang}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <Tabs value={tab} onChange={setTab} items={tabs} />
      {(tab === 'overview' || tab === 'expenses') && <div className="flex flex-wrap items-end gap-2">
        <Field label={L(lang, 'Du', 'من', 'From')}><input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></Field>
        <Field label={L(lang, 'Au', 'حتى', 'To')}><input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className={input} /></Field>
        {[[7, '7 j'], [30, '30 j'], [90, '90 j']].map(([n, t]) => <button key={n} type="button" className={btnGhost} onClick={() => { setFrom(daysAgo(Number(n) - 1)); setTo(today()); }}>{t}</button>)}
      </div>}
    </div>
    {tab === 'overview' && <Overview lang={lang} from={from} to={to} canExport={can('finance.export')} />}
    {tab === 'expenses' && <Expenses lang={lang} from={from} to={to} canEdit={can('finance.edit')} canExport={can('finance.export')} />}
    {tab === 'cod' && <Cod lang={lang} canEdit={can('cod.edit')} canImport={can('cod.import')} canExport={can('finance.export')} />}
    {tab === 'settlements' && <Settlements lang={lang} />}
  </Shell>;
}

const exportUrl = (type: string, from = '', to = '') => `/api/admin/finance/export?${new URLSearchParams({ type, ...(from ? { from } : {}), ...(to ? { to } : {}) })}`;

function Overview({ lang, from, to, canExport }: { lang: Lang; from: string; to: string; canExport: boolean }) {
  const { data: d, error, loading, reload } = useLoad<any>(`/api/admin/finance/summary?from=${from}&to=${to}`, [from, to]);
  const maxDay = useMemo(() => Math.max(1, ...(d?.daily || []).map((x: any) => x.value)), [d]);
  if (error) return <Notice kind="error">{errorText(lang, error)}</Notice>;
  if (!d) return <p className="p-6 text-center text-xs text-slate-500">…</p>;
  return <>
    <div className="flex flex-wrap justify-end gap-2"><Refresh onClick={reload} loading={loading} />
      {canExport && <a className={btnGhost} href={exportUrl('orders', from, to)}><Download size={14} />{L(lang, 'Commandes (CSV)', 'الطلبات CSV', 'Orders (CSV)')}</a>}</div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={L(lang, 'Chiffre d’affaires livré', 'رقم المعاملات الموصل', 'Delivered revenue')} value={mad(d.revenue.delivered, lang)} hint={`${d.orders.delivered} ${L(lang, 'commandes livrées', 'طلبية موصلة', 'delivered orders')}`} />
      <Stat label={L(lang, 'Bénéfice brut', 'الربح الخام', 'Gross profit')} value={mad(d.profit.gross, lang)} tone={d.profit.gross < 0 ? 'bad' : 'ok'} hint={`${L(lang, 'Marge', 'الهامش', 'Margin')} ${pctTxt(d.profit.grossMarginPct)}`} />
      <Stat label={L(lang, 'Bénéfice net estimé', 'الربح الصافي التقديري', 'Estimated net profit')} value={mad(d.profit.net, lang)} tone={d.profit.net < 0 ? 'bad' : 'ok'} hint={`${L(lang, 'Marge', 'الهامش', 'Margin')} ${pctTxt(d.profit.netMarginPct)}`} />
      <Stat label={L(lang, 'COD chez les transporteurs', 'الفلوس عند شركات التوصيل', 'COD held by carriers')} value={mad(d.cod.outstanding, lang)} hint={`${d.cod.outstandingParcels} ${L(lang, 'colis livrés non réglés', 'طرد موصل ما تخلصش', 'delivered parcels not settled')}`} />
    </div>
    {d.costs.itemsWithoutCost > 0 && <Notice kind="warn">{L(lang, `${d.costs.itemsWithoutCost} article(s) livrés n’ont pas de prix d’achat : le coût des marchandises et le bénéfice sont surestimés. Renseignez le prix d’achat dans Produits.`, `${d.costs.itemsWithoutCost} منتج موصل ما عندوش ثمن الشراء: الربح مبالغ فيه. زيد ثمن الشراء فالمنتجات.`, `${d.costs.itemsWithoutCost} delivered item(s) have no purchase price: profit is overstated. Add purchase prices in Products.`)}</Notice>}
    {d.costs.deliveryEstimated > 0 && <Notice>{L(lang, `Frais de livraison : ${mad(d.costs.deliveryActual, lang)} réels (règlements) + ${mad(d.costs.deliveryEstimated, lang)} estimés (tarifs transporteurs, en attente de règlement).`, `مصاريف التوصيل: ${mad(d.costs.deliveryActual, lang)} حقيقية + ${mad(d.costs.deliveryEstimated, lang)} تقديرية.`, `Delivery costs: ${mad(d.costs.deliveryActual, lang)} actual (settlements) + ${mad(d.costs.deliveryEstimated, lang)} estimated (carrier rates, awaiting settlement).`)}</Notice>}
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title={L(lang, 'Compte de résultat', 'الحساب ديال النتيجة', 'Profit & loss')}>
        <dl className="space-y-1.5 text-xs text-[#59483B]">{[
          [L(lang, 'Valeur des commandes (hors annulées)', 'قيمة الطلبات (بلا الملغاة)', 'Order value (excl. cancelled)'), d.revenue.gross],
          [L(lang, 'Commandes confirmées', 'الطلبات المؤكدة', 'Confirmed orders'), d.revenue.confirmed],
          [L(lang, 'Chiffre d’affaires livré', 'المبيعات الموصلة', 'Delivered revenue'), d.revenue.delivered, true],
          [L(lang, '− Coût des marchandises', '− ثمن السلعة', '− Cost of goods'), -d.costs.goods],
          [L(lang, '− Frais de livraison et retours', '− مصاريف التوصيل والرجوع', '− Delivery & return costs'), -d.costs.delivery],
          [L(lang, '= Bénéfice brut', '= الربح الخام', '= Gross profit'), d.profit.gross, true],
          ...Object.entries(d.costs.expenses).filter(([k]) => k !== 'stock_purchase').map(([k, v]) => [`− ${catLabel(lang, k)}`, -(v as number)]),
          [L(lang, '= Bénéfice net estimé', '= الربح الصافي', '= Estimated net profit'), d.profit.net, true],
        ].map(([k, v, bold], i) => <div key={i} className={`flex justify-between gap-3 ${bold ? 'border-t border-[#efe7da] pt-1.5 font-black' : ''}`}><dt>{k as string}</dt><dd dir="ltr" className={(v as number) < 0 ? 'text-red-700' : ''}>{mad(v, lang)}</dd></div>)}</dl>
        {d.costs.stockPurchases > 0 && <p className="mt-2 text-[11px] text-slate-500">{L(lang, 'Achats de stock (trésorerie, non déduits du bénéfice) : ', 'شراء السلعة (ما محسوبش فالربح): ', 'Stock purchases (cash, not deducted from profit): ')}{mad(d.costs.stockPurchases, lang)}</p>}
      </Card>
      <Card title={L(lang, 'Commandes et publicité', 'الطلبات والإشهار', 'Orders & advertising')}>
        <div className="grid grid-cols-2 gap-2 text-xs text-[#59483B]">{[
          [L(lang, 'Commandes', 'الطلبات', 'Orders'), d.orders.total], [L(lang, 'En attente', 'فالانتظار', 'Open'), d.orders.open],
          [L(lang, 'Taux de confirmation', 'نسبة التأكيد', 'Confirmation rate'), pctTxt(d.orders.confirmationRate)], [L(lang, 'Taux de livraison', 'نسبة التوصيل', 'Delivery rate'), pctTxt(d.orders.deliveryRate)],
          [L(lang, 'Taux de retour', 'نسبة الرجوع', 'Return rate'), pctTxt(d.orders.returnRate)], [L(lang, 'Panier moyen livré', 'متوسط الطلبية', 'Avg delivered order'), d.revenue.averageDeliveredOrder === null ? '—' : mad(d.revenue.averageDeliveredOrder, lang)],
          [L(lang, 'Dépenses publicitaires', 'مصاريف الإشهار', 'Ad spend'), mad(d.advertising.spend, lang)], ['ROAS', d.advertising.roas ?? '—'],
          [L(lang, 'Coût pub par commande livrée', 'تكلفة الإشهار لكل طلبية', 'Ad cost per delivered order'), d.advertising.costPerDeliveredOrder === null ? '—' : mad(d.advertising.costPerDeliveredOrder, lang)],
        ].map(([k, v], i) => <div key={i} className="rounded-xl bg-[#F7F3ED] p-2.5"><p className="text-[10px] font-bold uppercase text-[#7f6334]">{k}</p><p className="mt-0.5 text-sm font-black" dir="ltr">{String(v)}</p></div>)}</div>
      </Card>
    </div>
    <Card title={L(lang, 'Valeur des commandes par jour', 'قيمة الطلبات فاليوم', 'Order value per day')}>
      {d.daily.length ? <div className="flex h-40 items-end gap-1 overflow-x-auto" role="img" aria-label={L(lang, 'Graphique journalier', 'رسم يومي', 'Daily chart')}>
        {d.daily.map((x: any) => <div key={x.date} className="flex min-w-[14px] flex-1 flex-col items-center justify-end" title={`${x.date} · ${x.orders} · ${mad(x.value, lang)} · ${L(lang, 'livré', 'موصل', 'delivered')} ${mad(x.delivered, lang)}`}>
          <div className="relative w-full rounded-t bg-[#e8dfd1]" style={{ height: `${(x.value / maxDay) * 100}%`, minHeight: 2 }}>
            <div className="absolute bottom-0 w-full rounded-t bg-[#B89455]" style={{ height: `${x.value ? (x.delivered / x.value) * 100 : 0}%` }} /></div></div>)}
      </div> : <p className="text-xs text-slate-500">{L(lang, 'Aucune commande sur la période.', 'ما كاين حتى طلبية.', 'No orders in this period.')}</p>}
      <p className="mt-2 flex gap-3 text-[11px] text-slate-500"><span><span className="me-1 inline-block h-2 w-2 rounded bg-[#e8dfd1]" />{L(lang, 'Commandes', 'الطلبات', 'Orders')}</span><span><span className="me-1 inline-block h-2 w-2 rounded bg-[#B89455]" />{L(lang, 'dont livrées', 'منها موصلة', 'of which delivered')}</span></p>
    </Card>
    <div className="grid gap-3 lg:grid-cols-2">
      <Table minWidth={420} head={[L(lang, 'Produit', 'المنتج', 'Product'), L(lang, 'Qté livrée', 'الكمية', 'Qty'), L(lang, 'Ventes', 'المبيعات', 'Sales'), L(lang, 'Marge', 'الهامش', 'Margin')]}
        empty={!d.topProducts.length ? <p className="p-4 text-center text-xs text-slate-500">—</p> : null}>
        {d.topProducts.map((p: any) => <tr key={p.id}><Td>{p.name}</Td><Td>{p.quantity}</Td><Td>{mad(p.revenue, lang)}</Td><Td>{mad(p.margin, lang)}</Td></tr>)}
      </Table>
      <Table minWidth={420} head={[L(lang, 'Transporteur', 'الناقل', 'Carrier'), L(lang, 'Colis', 'الطرود', 'Parcels'), L(lang, 'Livrés', 'موصلة', 'Delivered'), L(lang, 'Retours', 'راجعة', 'Returned'), L(lang, 'Frais', 'المصاريف', 'Fees')]}
        empty={!d.carriers.length ? <p className="p-4 text-center text-xs text-slate-500">—</p> : null}>
        {d.carriers.map((c: any) => <tr key={c.id}><Td>{c.name}</Td><Td>{c.shipments}</Td><Td>{c.delivered}</Td><Td>{c.returned}</Td><Td>{mad(c.fees, lang)}</Td></tr>)}
      </Table>
    </div>
  </>;
}

function Expenses({ lang, from, to, canEdit, canExport }: { lang: Lang; from: string; to: string; canEdit: boolean; canExport: boolean }) {
  const { data, error, reload } = useLoad<any>(`/api/admin/expenses?from=${from}&to=${to}`, [from, to]);
  const [f, setF] = useState({ date: today(), category: 'advertising', channel: 'facebook', amount: '', description: '', reference: '' });
  const [msg, setMsg] = useState<{ k: 'ok' | 'error'; t: string } | null>(null);
  const total = (data?.expenses || []).reduce((a: number, e: any) => a + e.amount, 0);
  const add = async () => { setMsg(null); try { await api('/api/admin/expenses', 'POST', { ...f, amount: Number(f.amount) }); setF({ ...f, amount: '', description: '', reference: '' }); setMsg({ k: 'ok', t: L(lang, 'Dépense enregistrée.', 'المصروف تسجل.', 'Expense saved.') }); await reload(); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } };
  return <>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    {error && <Notice kind="error">{errorText(lang, error)}</Notice>}
    {canEdit && <Card title={<span className="flex items-center gap-2"><Wallet size={15} className="text-[#B89455]" />{L(lang, 'Nouvelle dépense', 'مصروف جديد', 'New expense')}</span>}>
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Field label={L(lang, 'Date', 'التاريخ', 'Date')}><input type="date" value={f.date} max={today()} onChange={e => setF({ ...f, date: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Catégorie', 'النوع', 'Category')}><select value={f.category} onChange={e => setF({ ...f, category: e.target.value })} className={input}>{(data?.categories || []).map((c: string) => <option key={c} value={c}>{catLabel(lang, c)}</option>)}</select></Field>
        {f.category === 'advertising' && <Field label={L(lang, 'Canal', 'القناة', 'Channel')}><select value={f.channel} onChange={e => setF({ ...f, channel: e.target.value })} className={input}>{(data?.channels || []).map((c: string) => <option key={c} value={c}>{c}</option>)}</select></Field>}
        <Field label={L(lang, 'Montant (MAD)', 'المبلغ', 'Amount (MAD)')}><input type="number" min="0.01" step="0.01" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'Description', 'الوصف', 'Description')}><input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} className={input} /></Field>
        <Field label={L(lang, 'N° de pièce', 'رقم الوصل', 'Receipt no.')}><input value={f.reference} onChange={e => setF({ ...f, reference: e.target.value })} className={input} /></Field>
      </div>
      <button type="button" disabled={!(Number(f.amount) > 0)} onClick={add} className={`${btnPrimary} mt-3`}><Plus size={14} />{L(lang, 'Enregistrer', 'سجل', 'Save')}</button>
    </Card>}
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-black text-[#59483B]">{L(lang, 'Total de la période', 'مجموع المدة', 'Period total')} : {mad(total, lang)}</p>
      {canExport && <a className={btnGhost} href={exportUrl('expenses', from, to)}><Download size={14} />CSV</a>}</div>
    <Table minWidth={640} head={[L(lang, 'Date', 'التاريخ', 'Date'), L(lang, 'Catégorie', 'النوع', 'Category'), L(lang, 'Montant', 'المبلغ', 'Amount'), L(lang, 'Description', 'الوصف', 'Description'), L(lang, 'Saisi par', 'سجلو', 'By'), '']}
      empty={data && !data.expenses.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucune dépense sur la période.', 'ما كاين حتى مصروف.', 'No expenses in this period.')}</p> : null}>
      {data?.expenses.map((e: any) => <tr key={e.id}><Td>{e.date}</Td><Td>{catLabel(lang, e.category)}{e.channel ? <> · <Badge>{e.channel}</Badge></> : null}</Td><Td>{mad(e.amount, lang)}</Td><Td>{e.description}{e.reference ? <span className="text-slate-500"> · {e.reference}</span> : null}</Td><Td>{e.created_by}</Td>
        <Td>{canEdit && <button type="button" aria-label={L(lang, 'Supprimer', 'مسح', 'Delete')} onClick={async () => { if (window.confirm(L(lang, 'Supprimer cette dépense ?', 'نمسحو هاد المصروف؟', 'Delete this expense?'))) { await api(`/api/admin/expenses/${e.id}`, 'DELETE').catch(() => {}); await reload(); } }} className={btnDanger}><Trash2 size={14} /></button>}</Td></tr>)}
    </Table>
  </>;
}

function Cod({ lang, canEdit, canImport, canExport }: { lang: Lang; canEdit: boolean; canImport: boolean; canExport: boolean }) {
  const [carrierId, setCarrierId] = useState('');
  const { data, error, reload, loading } = useLoad<any>(`/api/admin/cod/outstanding${carrierId ? `?carrierId=${carrierId}` : ''}`, [carrierId]);
  const [sel, setSel] = useState<Record<string, { collected: string; fee: string }>>({});
  const [receivedAt, setReceivedAt] = useState(today()), [reference, setReference] = useState('');
  const [csvText, setCsvText] = useState(''), [preview, setPreview] = useState<any>(null);
  const [msg, setMsg] = useState<{ k: 'ok' | 'error' | 'warn'; t: string } | null>(null);
  const selected = Object.entries(sel) as Array<[string, { collected: string; fee: string }]>;
  const submit = async (lines: any[]) => {
    setMsg(null);
    try {
      const r = await api('/api/admin/cod/settlements', 'POST', { carrierId, receivedAt, reference, lines });
      setMsg({ k: 'ok', t: L(lang, `Règlement enregistré : ${r.parcels} colis, net ${mad(r.net, lang)}${r.discrepancies ? `, ${r.discrepancies} écart(s)` : ''}.`, `التسوية تسجلات: ${r.parcels} طرد، الصافي ${mad(r.net, lang)}.`, `Settlement saved: ${r.parcels} parcels, net ${mad(r.net, lang)}${r.discrepancies ? `, ${r.discrepancies} discrepancy(ies)` : ''}.`) });
      setSel({}); setPreview(null); setCsvText(''); await reload();
    } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); }
  };
  return <>
    <Notice>{L(lang, 'Les colis livrés dont l’argent n’a pas encore été versé par le transporteur. Saisissez un règlement en cochant les colis, ou importez le relevé CSV du transporteur (aperçu avant validation). Un règlement n’est enregistré que si toutes les lignes correspondent à des colis livrés non réglés.', 'الطرود اللي توصلات وباقي الفلوس ديالها عند شركة التوصيل. سجل التسوية بتحديد الطرود ولا استورد ملف CSV ديال الشركة.', 'Delivered parcels whose cash the carrier has not paid yet. Record a settlement by ticking parcels, or import the carrier’s CSV statement (previewed before saving). A settlement is only recorded when every line matches a delivered, unsettled parcel.')}</Notice>
    {msg && <Notice kind={msg.k}>{msg.t}</Notice>}
    {error && <Notice kind="error">{errorText(lang, error)}</Notice>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label={L(lang, 'Total à encaisser', 'المجموع', 'Total outstanding')} value={mad(data?.outstanding, lang)} hint={`${data?.outstandingParcels ?? 0} ${L(lang, 'colis', 'طرد', 'parcels')}`} />
      {(data?.byCarrier || []).map((c: any) => <Stat key={c.carrierId} label={c.carrier} value={mad(c.amount, lang)} hint={`${c.parcels} ${L(lang, 'colis · depuis', 'طرد · من', 'parcels · since')} ${fmtDate(c.oldestDelivery, lang)}`} />)}
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <Field label={L(lang, 'Transporteur', 'الناقل', 'Carrier')}><select value={carrierId} onChange={e => { setCarrierId(e.target.value); setSel({}); setPreview(null); }} className={input}>
        <option value="">{L(lang, 'Tous', 'الكل', 'All')}</option>{(data?.byCarrier || []).map((c: any) => <option key={c.carrierId} value={c.carrierId}>{c.carrier}</option>)}</select></Field>
      <Refresh onClick={reload} loading={loading} />
      {canExport && <a className={btnGhost} href={exportUrl('cod_outstanding')}><Download size={14} />CSV</a>}
    </div>
    {(canEdit || canImport) && !carrierId && <Notice kind="warn">{L(lang, 'Choisissez un transporteur pour saisir ou importer un règlement.', 'ختار شركة التوصيل باش تسجل التسوية.', 'Choose a carrier to record or import a settlement.')}</Notice>}
    {carrierId && (canEdit || canImport) && <Card title={L(lang, 'Règlement reçu', 'التسوية', 'Settlement received')}>
      <div className="flex flex-wrap items-end gap-2">
        <Field label={L(lang, 'Date de réception', 'تاريخ التوصل', 'Date received')}><input type="date" value={receivedAt} max={today()} onChange={e => setReceivedAt(e.target.value)} className={input} /></Field>
        <Field label={L(lang, 'Référence (virement, relevé)', 'المرجع', 'Reference (transfer, statement)')}><input value={reference} onChange={e => setReference(e.target.value)} className={input} /></Field>
        {canEdit && <button type="button" disabled={!selected.length} onClick={() => submit(selected.map(([shipmentId, v]) => ({ shipmentId, collected: Number(v.collected), fee: Number(v.fee || 0) })))} className={btnPrimary}>{L(lang, `Valider ${selected.length} colis cochés`, `أكد ${selected.length} طرد`, `Confirm ${selected.length} ticked parcels`)}</button>}
      </div>
      {canImport && <div className="mt-3 border-t border-[#efe7da] pt-3">
        <p className="mb-1 text-[11px] text-slate-500">{L(lang, 'Import CSV : colonnes acceptées — suivi/tracking/code, référence/commande, montant/encaissé/crbt, frais/fee.', 'أعمدة CSV: رقم التتبع، المرجع، المبلغ، المصاريف.', 'CSV import: accepted columns — tracking/code, reference/order, amount/collected/crbt, fee/frais.')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={btnGhost}><FileUp size={14} />{L(lang, 'Choisir un fichier', 'ختار ملف', 'Choose a file')}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={async e => { const file = e.target.files?.[0]; if (file) setCsvText(await file.text()); }} /></label>
          <button type="button" disabled={!csvText} onClick={async () => { try { setPreview(await api('/api/admin/cod/import', 'POST', { carrierId, csv: csvText })); } catch (e: any) { setMsg({ k: 'error', t: errorText(lang, e.message) }); } }} className={btnGhost}>{L(lang, 'Aperçu', 'معاينة', 'Preview')}</button>
        </div>
        {preview && <div className="mt-2 space-y-2 text-xs">
          <p className="font-bold text-[#59483B]">{L(lang, 'Correspondances', 'المطابقة', 'Matches')} : {preview.totals.parcels} · {L(lang, 'encaissé', 'المحصل', 'collected')} {mad(preview.totals.collected, lang)} · {L(lang, 'frais', 'المصاريف', 'fees')} {mad(preview.totals.fees, lang)} · {L(lang, 'attendu', 'المتوقع', 'expected')} {mad(preview.totals.expected, lang)}</p>
          {preview.totals.discrepancies > 0 && <Notice kind="warn">{preview.totals.discrepancies} {L(lang, 'écart(s) entre montant encaissé et montant attendu.', 'فرق بين المبلغ المحصل والمتوقع.', 'difference(s) between collected and expected amounts.')}</Notice>}
          {(preview.problems.length > 0 || preview.invalidRows.length > 0) && <Notice kind="error">{L(lang, 'Lignes non rapprochées (à corriger avant validation) : ', 'سطور ما تطابقاتش: ', 'Unmatched lines (fix before saving): ')}{preview.problems.map((p: any) => `#${p.line} ${p.key} (${p.problem})`).join(', ')}{preview.invalidRows.length ? ` · ${L(lang, 'lignes invalides', 'سطور غالطة', 'invalid rows')} ${preview.invalidRows.join(', ')}` : ''}</Notice>}
          {canEdit && <button type="button" disabled={!preview.matched.length || preview.problems.length > 0 || preview.invalidRows.length > 0} onClick={() => submit(preview.matched.map((m: any) => ({ shipmentId: m.shipmentId, collected: m.collected, fee: m.fee })))} className={btnPrimary}>{L(lang, 'Valider le relevé importé', 'أكد الملف', 'Confirm imported statement')}</button>}
        </div>}
      </div>}
    </Card>}
    <Table minWidth={720} head={['', L(lang, 'Commande', 'الطلبية', 'Order'), L(lang, 'N° suivi', 'رقم التتبع', 'Tracking'), L(lang, 'Transporteur', 'الناقل', 'Carrier'), L(lang, 'Montant COD', 'المبلغ', 'COD'), L(lang, 'Livrée le', 'توصلات', 'Delivered'), L(lang, 'Encaissé / frais réels', 'المحصل / المصاريف', 'Collected / actual fee')]}
      empty={data && !data.parcels.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun montant en attente.', 'ما كاين والو.', 'Nothing outstanding.')}</p> : null}>
      {data?.parcels.map((p: any) => { const s = sel[p.shipmentId]; return <tr key={p.shipmentId}>
        <Td>{carrierId && canEdit && <input type="checkbox" aria-label={p.orderRef} checked={!!s} onChange={e => { const n = { ...sel }; if (e.target.checked) n[p.shipmentId] = { collected: String(p.codAmount), fee: String(p.estimatedFee) }; else delete n[p.shipmentId]; setSel(n); }} />}</Td>
        <Td><span dir="ltr">{p.orderRef}</span></Td><Td><span dir="ltr" className="font-mono">{p.trackingNumber || '—'}</span></Td><Td>{p.carrier}</Td><Td>{mad(p.codAmount, lang)}</Td><Td>{fmtDate(p.deliveredAt, lang)}</Td>
        <Td>{s ? <div className="flex gap-1"><input aria-label="collected" type="number" min="0" step="0.01" value={s.collected} onChange={e => setSel({ ...sel, [p.shipmentId]: { ...s, collected: e.target.value } })} className={`${input} mt-0 w-24`} />
          <input aria-label="fee" type="number" min="0" step="0.01" value={s.fee} onChange={e => setSel({ ...sel, [p.shipmentId]: { ...s, fee: e.target.value } })} className={`${input} mt-0 w-20`} /></div> : <span className="text-slate-400">{L(lang, 'frais estimés', 'مصاريف تقديرية', 'est. fee')} {mad(p.estimatedFee, lang)}</span>}</Td>
      </tr>; })}
    </Table>
  </>;
}

function Settlements({ lang }: { lang: Lang }) {
  const { data, reload, loading } = useLoad<any>('/api/admin/cod/settlements');
  const [open, setOpen] = useState<any>(null);
  return <>
    <div className="flex justify-end"><Refresh onClick={reload} loading={loading} /></div>
    <Table minWidth={720} head={[L(lang, 'Date', 'التاريخ', 'Date'), L(lang, 'Transporteur', 'الناقل', 'Carrier'), L(lang, 'Référence', 'المرجع', 'Reference'), L(lang, 'Colis', 'الطرود', 'Parcels'), L(lang, 'Encaissé', 'المحصل', 'Collected'), L(lang, 'Frais', 'المصاريف', 'Fees'), L(lang, 'Net reçu', 'الصافي', 'Net'), '']}
      empty={data && !data.settlements.length ? <p className="p-6 text-center text-xs text-slate-500">{L(lang, 'Aucun règlement.', 'ما كاين حتى تسوية.', 'No settlements yet.')}</p> : null}>
      {data?.settlements.map((s: any) => <tr key={s.id}><Td>{s.received_at}</Td><Td>{s.carrier}</Td><Td>{s.reference || '—'}</Td><Td>{s.parcels}{s.discrepancies ? <> <Badge tone="warn">{s.discrepancies} {L(lang, 'écart(s)', 'فرق', 'diff.')}</Badge></> : null}</Td>
        <Td>{mad(s.gross_collected, lang)}</Td><Td>{mad(s.carrier_fees, lang)}</Td><Td><b>{mad(s.net_amount, lang)}</b></Td>
        <Td><button type="button" className={btnGhost} onClick={async () => setOpen(open?.settlement.id === s.id ? null : await api(`/api/admin/cod/settlements/${s.id}`))}>{L(lang, 'Détail', 'التفاصيل', 'Details')}</button></Td></tr>)}
    </Table>
    {open && <Card title={`${L(lang, 'Détail du règlement', 'تفاصيل التسوية', 'Settlement detail')} ${open.settlement.reference || ''}`}>
      <ul className="space-y-1 text-xs">{open.lines.map((l: any) => <li key={l.id} dir="ltr">{l.order_ref} · {l.tracking_number || '—'} · COD {mad(l.cod_amount, lang)} · {mad(l.collected_amount, lang)} − {mad(l.carrier_fee, lang)}{Math.abs(l.collected_amount - l.cod_amount) >= 0.01 ? ' ⚠' : ''}</li>)}</ul>
    </Card>}
  </>;
}
