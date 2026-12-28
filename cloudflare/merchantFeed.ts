/** Flux Google Merchant Center : une entrée par variante disponible au public, regroupées par item_group_id. */
import { COLOR_ATTR, SIZE_ATTRS } from '../src/variants/types';
import { mediaFor, valueOf, variantsOf } from '../src/variants/model';

const esc = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function merchantFeed(products: any[], origin: string): Response {
  const site = /^https:\/\/(www\.)?globabox\.com$/.test(origin) ? 'https://globabox.com' : origin;
  const abs = (u?: string) => !u ? '' : u.startsWith('/') ? site + u : u;
  const tag = (k: string, v: unknown) => v === undefined || v === '' || v === null ? '' : `<g:${k}>${esc(v)}</g:${k}>`;
  const items = products.flatMap(p => {
    const pv = variantsOf(p), link = `${site}/?product=${encodeURIComponent(p.id)}`, spec = (id: string) => p.specs?.find((s: any) => s.attr === id)?.value.fr;
    const genders: Record<string, string> = { Femme: 'female', Homme: 'male', Mixte: 'unisex' };
    const common = [tag('description', String(p.description?.fr || p.name.fr).slice(0, 5000)), tag('brand', spec('marque') || 'GLOBABOX'), tag('condition', 'new'), tag('product_type', p.category), tag('gender', genders[spec('genre')] || ({ men: 'male', women: 'female' } as Record<string, string>)[p.gender]), tag('material', spec('matiere'))].join('');
    const one = (o: { id: string; title: string; url: string; image?: string; more?: string[]; price: number; original?: number; ok: boolean; gtin?: string; extra?: string }) => o.image && o.price > 0 ? [`<item>${tag('id', o.id)}${tag('title', o.title.slice(0, 150))}${tag('link', o.url)}${tag('image_link', abs(o.image))}${(o.more || []).slice(0, 10).map(m => tag('additional_image_link', abs(m))).join('')}${tag('availability', o.ok ? 'in_stock' : 'out_of_stock')}${o.original ? tag('price', o.original.toFixed(2) + ' MAD') + tag('sale_price', o.price.toFixed(2) + ' MAD') : tag('price', o.price.toFixed(2) + ' MAD')}${o.gtin ? tag('gtin', o.gtin) : tag('identifier_exists', 'no')}${o.extra || ''}${common}</item>`] : [];
    if (!pv) return one({ id: p.id, title: p.name.fr, url: link, image: p.image, more: (p.images || []).slice(1), price: p.price, original: p.originalPrice > p.price ? p.originalPrice : undefined, ok: p.inStock !== false && p.stockStatus !== 'out_of_stock', gtin: /^\d{8,14}$/.test(p.barcode || '') ? p.barcode : undefined });
    return pv.items.flatMap(v => {
      const imgs = mediaFor(pv, v.options[COLOR_ATTR], v), color = valueOf(pv, COLOR_ATTR, v.options[COLOR_ATTR])?.label.fr, sizeAttr = SIZE_ATTRS.find(a => v.options[a]), size = sizeAttr && valueOf(pv, sizeAttr, v.options[sizeAttr])?.label.fr;
      return one({ id: v.id, title: [p.name.fr, color, size].filter(Boolean).join(' - '), url: `${link}&variant=${v.id}`, image: imgs.images[0]?.url || (imgs.colorScoped ? undefined : p.image), more: imgs.images.slice(1).map(i => i.url), price: v.price, original: v.originalPrice, ok: v.available, gtin: v.barcode, extra: tag('item_group_id', p.id) + tag('color', color) + tag('size', size) });
    });
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>GLOBABOX</title><link>${esc(site)}</link><description>Catalogue GLOBABOX</description>\n${items.join('\n')}\n</channel></rss>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' } });
}
