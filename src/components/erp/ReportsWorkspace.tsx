import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { CANCEL_REASON_LABELS } from '../../orderStatuses';
import { btnGhost, Card, errorText, Field, input, L, mad, Notice, Refresh, Shell, Stat, Table, Td, useLoad, type Lang, type Me } from './kit';

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);
const pctTxt = (v: number | null) => (v === null || v === undefined ? '—' : `${v.toLocaleString('fr-FR')} %`);
const delta = (cur: number | null, prev: number | null, points = false) => {
  if (cur === null || prev === null || cur === undefined || prev === undefined) return '';
  if (points) { const d = Math.round((cur - prev) * 10) / 10; return `${d >= 0 ? '+' : ''}${d} pts`; }
  if (!prev) return cur ? '+∞' : '';
  const d = Math.round(((cur - prev) / prev) * 1000) / 10; return `${d >= 0 ? '+' : ''}${d} %`;
};
const DAYS: Record<Lang, string[]> = { fr: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], ar: ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };

export default function ReportsWorkspace({ language: lang, me }: { language: Lang; me: Me }) {
  const [from, setFrom] = useState(daysAgo(29)), [to, setTo] = useState(today());
  const { data: d, error, loading, reload } = useLoad<any>(`/api/admin/reports/overview?from=${from}&to=${to}`, [from, to]);
  const canExport = me.permissions.includes('reports.export');
  const maxDay = useMemo(() => Math.max(1, ...(d?.daily || []).map((x: any) => x.orders)), [d]);
  const maxHeat = useMemo(() => Math.max(1, ...(d?.heat || []).flat()), [d]);
  const ex = (type: string) => `/api/admin/reports/export?type=${type}&from=${from}&to=${to}`;
  const k = d?.kpis, p = d?.previous;
  return <Shell lang={lang}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label={L(lang, 'Du', 'من', 'From')}><input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></Field>
        <Field label={L(lang, 'Au', 'حتى', 'To')}><input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className={input} /></Field>
        {[[7, '7 j'], [30, '30 j'], [90, '90 j']].map(([n, t]) => <button key={n} type="button" className={btnGhost} onClick={() => { setFrom(daysAgo(Number(n) - 1)); setTo(today()); }}>{t}</button>)}
      </div>
      <div className="flex flex-wrap gap-2"><Refresh onClick={reload} loading={loading} />
        {canExport && ['products', 'variants', 'colors', 'sizes', 'categories', 'cities', 'daily'].map(t => <a key={t} className={btnGhost} href={ex(t)}><Download size={14} />{({ products: L(lang, 'Produits', 'المنتجات', 'Products'), variants: L(lang, 'Variantes', 'الخيارات', 'Variants'), colors: L(lang, 'Couleurs', 'الألوان', 'Colours'), sizes: L(lang, 'Tailles', 'المقاسات', 'Sizes'), categories: L(lang, 'Catégories', 'الأصناف', 'Categories'), cities: L(lang, 'Villes', 'المدن', 'Cities'), daily: L(lang, 'Jours', 'الأيام', 'Days') } as any)[t]}</a>)}</div>
    </div>
    {error && <Notice kind="error">{errorText(lang, error)}</Notice>}
    {!d ? (!error && <p className="p-6 text-center text-xs text-slate-500">…</p>) : <>
      <p className="text-[11px] text-slate-500">{L(lang, 'Comparaison avec la période précédente', 'مقارنة مع الفترة اللي قبل', 'Compared with previous period')} : {d.range.prevFrom} → {d.range.prevTo}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={L(lang, 'Commandes reçues', 'الطلبيات', 'Orders')} value={k.orders} hint={delta(k.orders, p.orders)} />
        <Stat label={L(lang, 'CA livré', 'المبيعات الموصلة', 'Delivered revenue')} value={mad(k.revenue, lang)} hint={`${delta(k.revenue, p.revenue)} · ${L(lang, 'panier moyen', 'متوسط السلة', 'AOV')} ${k.aov === null ? '—' : mad(k.aov, lang)}`} />
        <Stat label={L(lang, 'Taux de confirmation', 'نسبة التأكيد', 'Confirmation rate')} value={pctTxt(k.confirmationRate)} hint={delta(k.confirmationRate, p.confirmationRate, true)} />
        <Stat label={L(lang, 'Taux de livraison', 'نسبة التوصيل', 'Delivery rate')} value={pctTxt(k.deliveryRate)} hint={`${delta(k.deliveryRate, p.deliveryRate, true)} · ${k.returned} ${L(lang, 'retours/refus', 'رجوع/رفض', 'returns/refusals')}`} tone={k.deliveryRate !== null && k.deliveryRate < 60 ? 'bad' : undefined} />
      </div>
      <Card title={L(lang, 'Entonnoir des commandes', 'مسار الطلبيات', 'Order funnel')}>
        <div className="grid gap-2 sm:grid-cols-4">{[[L(lang, 'Reçues', 'توصلات', 'Received'), k.orders], [L(lang, 'Confirmées', 'مؤكدة', 'Confirmed'), k.confirmed], [L(lang, 'Expédiées', 'تصيفطات', 'Shipped'), k.shipped], [L(lang, 'Livrées', 'توصلات للزبون', 'Delivered'), k.delivered]].map(([t, v]: any, n) =>
          <div key={n}><div className="flex justify-between text-xs font-bold text-[#59483B]"><span>{t}</span><span>{v}</span></div><div className="mt-1 h-2 rounded-full bg-[#F7F3ED]"><div className="h-2 rounded-full bg-[#B89455]" style={{ width: `${k.orders ? (v / k.orders) * 100 : 0}%` }} /></div></div>)}</div>
        <p className="mt-2 text-[11px] text-slate-500">{L(lang, 'Valeur en cours (confirmées non livrées)', 'القيمة الجارية', 'Pipeline value')} : {mad(k.pipelineValue, lang)}</p>
      </Card>
      <Card title={L(lang, 'Commandes par jour', 'الطلبيات فاليوم', 'Orders per day')}>
        <div className="flex h-36 items-end gap-[2px]" role="img" aria-label={L(lang, 'Commandes par jour', 'الطلبيات فاليوم', 'Orders per day')}>
          {d.daily.map((x: any) => <div key={x.day} className="group relative flex-1" title={`${x.day} : ${x.orders} / ${x.delivered} ✓ / ${mad(x.revenue, lang)}`}>
            <div className="w-full rounded-t bg-[#e8dfd1]" style={{ height: `${(x.orders / maxDay) * 136}px` }}><div className="absolute bottom-0 w-full rounded-t bg-[#B89455]" style={{ height: `${(x.delivered / maxDay) * 136}px` }} /></div></div>)}
        </div>
        <p className="mt-2 text-[11px] text-slate-500"><span className="inline-block h-2 w-2 rounded bg-[#e8dfd1]" /> {L(lang, 'reçues', 'توصلات', 'received')} · <span className="inline-block h-2 w-2 rounded bg-[#B89455]" /> {L(lang, 'livrées', 'موصلة', 'delivered')}</p>
      </Card>
      <div className="grid gap-3 xl:grid-cols-2">
        <Breakdown lang={lang} title={L(lang, 'Produits', 'المنتجات', 'Products')} rows={d.byProduct.map((x: any) => ({ ...x, label: x.name }))} />
        {([['byVariant', 'variants', L(lang, 'Variantes (SKU)', 'الخيارات (SKU)', 'Variants (SKU)')], ['byColor', 'colors', L(lang, 'Couleurs', 'الألوان', 'Colours')], ['bySize', 'sizes', L(lang, 'Tailles et pointures', 'المقاسات', 'Sizes')]] as const).map(([k, , title]) => d[k]?.length ? <Breakdown key={k} lang={lang} title={title} rows={d[k].map((x: any) => ({ ...x, label: x.name || x.key }))} /> : null)}
        <Breakdown lang={lang} title={L(lang, 'Villes', 'المدن', 'Cities')} rows={d.byCity.map((x: any) => ({ ...x, label: x.key }))} />
        <Breakdown lang={lang} title={L(lang, 'Catégories', 'الأصناف', 'Categories')} rows={d.byCategory.map((x: any) => ({ ...x, label: x.key }))} />
        <Card title={L(lang, 'Heures de commande', 'أوقات الطلب', 'Order times')}>
          <div className="overflow-x-auto"><table className="text-[10px] text-[#59483B]"><tbody>{d.heat.map((row: number[], w: number) => <tr key={w}><th className="pe-2 text-start font-bold">{DAYS[lang][w]}</th>
            {row.map((v, h) => <td key={h} title={`${DAYS[lang][w]} ${h}h : ${v}`} className="h-4 w-4 rounded-sm" style={{ background: v ? `rgba(184,148,85,${0.15 + 0.85 * v / maxHeat})` : '#F7F3ED' }} />)}</tr>)}
            <tr><td />{Array.from({ length: 24 }, (_, h) => <td key={h} className="text-center text-slate-400">{h % 6 === 0 ? h : ''}</td>)}</tr></tbody></table></div>
          <p className="mt-2 text-[11px] text-slate-500">{L(lang, 'Heure du Maroc. Utile pour planifier les publicités et les appels de confirmation.', 'بتوقيت المغرب.', 'Morocco time. Useful to plan ads and confirmation calls.')}</p>
        </Card>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <Table minWidth={480} head={[L(lang, 'Agent', 'الموظف', 'Agent'), L(lang, 'Appels', 'المكالمات', 'Calls'), L(lang, 'Confirmées', 'مؤكدة', 'Confirmed'), L(lang, 'Annulées', 'ملغاة', 'Cancelled'), L(lang, 'Taux', 'النسبة', 'Rate')]}
          empty={!d.agents.length ? <p className="p-4 text-center text-xs text-slate-500">{L(lang, 'Aucune activité de confirmation.', 'ما كاين حتى نشاط.', 'No confirmation activity.')}</p> : null}>
          {d.agents.map((a: any) => <tr key={a.agent}><Td className="font-bold">{a.agent}</Td><Td>{a.calls}{a.noAnswer ? <span className="text-slate-400"> ({a.noAnswer} {L(lang, 'sans rép.', 'ما جاوبش', 'no ans.')})</span> : null}</Td><Td>{a.confirmed}</Td><Td>{a.cancelled}</Td><Td>{pctTxt(a.confirmationRate)}</Td></tr>)}
        </Table>
        <Table minWidth={480} head={[L(lang, 'Transporteur', 'شركة التوصيل', 'Carrier'), L(lang, 'Colis', 'الطرود', 'Parcels'), L(lang, 'Livrés', 'موصلة', 'Delivered'), L(lang, 'Retours', 'رجوع', 'Returns'), L(lang, 'Taux', 'النسبة', 'Rate'), L(lang, 'Délai moyen', 'المدة', 'Avg. days')]}
          empty={!d.carriers.length ? <p className="p-4 text-center text-xs text-slate-500">{L(lang, 'Aucune expédition sur la période.', 'ما كاين حتى إرسالية.', 'No shipment in this period.')}</p> : null}>
          {d.carriers.map((c: any) => <tr key={c.carrier}><Td className="font-bold">{c.carrier}</Td><Td>{c.shipments}</Td><Td>{c.delivered}</Td><Td>{c.returned}</Td><Td>{pctTxt(c.deliveryRate)}</Td><Td>{c.avgDays === null ? '—' : `${c.avgDays} j`}</Td></tr>)}
        </Table>
      </div>
      {Object.keys(d.cancelReasons).length > 0 && <Card title={L(lang, 'Motifs d’annulation', 'أسباب الإلغاء', 'Cancellation reasons')}>
        <div className="flex flex-wrap gap-2">{Object.entries(d.cancelReasons).sort((a: any, b: any) => b[1] - a[1]).map(([r, n]: any) => <span key={r} className="rounded-full bg-[#F7F3ED] px-3 py-1 text-xs font-bold text-[#59483B]">{(CANCEL_REASON_LABELS as any)[r]?.[lang] || r} · {n}</span>)}</div>
      </Card>}
    </>}
  </Shell>;
}

function Breakdown({ lang, title, rows }: { lang: Lang; title: string; rows: any[]; key?: string }) {
  return <Card title={title}>
    <Table minWidth={460} head={[title, L(lang, 'Cmd', 'طلب', 'Ord.'), L(lang, 'Livrées', 'موصلة', 'Deliv.'), L(lang, 'Livraison', 'التوصيل', 'Del. rate'), L(lang, 'CA livré', 'المبيعات', 'Revenue')]}
      empty={!rows.length ? <p className="p-4 text-center text-xs text-slate-500">—</p> : null}>
      {rows.slice(0, 12).map(r => <tr key={r.key}><Td className="max-w-[220px] truncate font-bold">{r.label}</Td><Td>{r.orders}{r.units && r.units !== r.orders ? <span className="text-slate-400"> ({r.units} u.)</span> : null}</Td><Td>{r.delivered}</Td><Td>{pctTxt(r.deliveryRate)}</Td><Td>{mad(r.revenue, lang)}</Td></tr>)}
    </Table>
  </Card>;
}
