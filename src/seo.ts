/**
 * Page metadata for the storefront (title, description, canonical, Open Graph, Twitter, product JSON-LD).
 * Everything comes from the real catalogue: no invented ratings, stock, prices or delivery promises.
 */
import type { Language, Product } from './types';
import { COLOR_ATTR, SIZE_ATTRS, type SpecValue } from './variants/types';
import { mediaFor, valueOf, variantById, variantsOf } from './variants/model';

const SITE = 'https://globabox.com';
const DEFAULT_IMAGE = SITE + '/campaign/globabox-hero-v3.jpg';
const BRAND = 'GLOBABOX';

type L3 = Record<Language, string>;

export const HOME_META: { title: L3; description: L3 } = {
  title: {
    fr: 'GLOBABOX — Mode & accessoires au Maroc | Paiement à la livraison',
    ar: 'GLOBABOX — أزياء وإكسسوارات في المغرب | الدفع عند الاستلام',
    en: 'GLOBABOX — Fashion & accessories in Morocco | Cash on delivery',
  },
  description: {
    fr: 'Sacs, chaussures, sandales, foulards, lunettes, montres, portefeuilles, bijoux et parfums pour femme et homme. Boutique à Agadir, livraison partout au Maroc, paiement à la livraison.',
    ar: 'حقائب، أحذية، صنادل، فولارات، نظارات، ساعات، محافظ، مجوهرات وعطور للنساء والرجال. متجر في أكادير، التوصيل لجميع مدن المغرب والدفع عند الاستلام.',
    en: 'Bags, shoes, sandals, scarves, sunglasses, watches, wallets, jewellery and perfumes for women and men. Store in Agadir, delivery across Morocco, cash on delivery.',
  },
};

/** One entry per storefront department (ids from storefrontDepartments.ts). */
export const CATEGORY_META: Record<string, { name: L3; description: L3 }> = {
  women: { name: { fr: 'Mode femme', ar: 'أزياء نسائية', en: 'Women' },
    description: { fr: 'Sacs, chaussures, sandales, foulards, bijoux et parfums pour femme. Livraison partout au Maroc et paiement à la livraison.', ar: 'حقائب، أحذية، صنادل، فولارات، مجوهرات وعطور نسائية. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Women’s bags, shoes, sandals, scarves, jewellery and perfumes. Delivery across Morocco, cash on delivery.' } },
  men: { name: { fr: 'Mode homme', ar: 'أزياء رجالية', en: 'Men' },
    description: { fr: 'Chaussures, montres, portefeuilles, lunettes, sacs et parfums pour homme. Livraison partout au Maroc et paiement à la livraison.', ar: 'أحذية، ساعات، محافظ، نظارات، حقائب وعطور رجالية. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Men’s shoes, watches, wallets, sunglasses, bags and perfumes. Delivery across Morocco, cash on delivery.' } },
  sacs: { name: { fr: 'Sacs', ar: 'الحقائب', en: 'Bags' },
    description: { fr: 'Sacs à main, sacs bandoulière, cabas et sacs pour homme. Prix en dirhams, livraison au Maroc, paiement à la livraison.', ar: 'حقائب يد، حقائب كتف، حقائب كبيرة وحقائب رجالية. الأثمنة بالدرهم، التوصيل داخل المغرب والدفع عند الاستلام.', en: 'Handbags, crossbody bags, totes and men’s bags. Prices in dirhams, delivery in Morocco, cash on delivery.' } },
  chaussures: { name: { fr: 'Chaussures', ar: 'الأحذية', en: 'Shoes' },
    description: { fr: 'Chaussures, sabots, mocassins et baskets pour femme et homme. Choisissez votre pointure, livraison au Maroc, paiement à la livraison.', ar: 'أحذية، سابو، موكاسان وأحذية رياضية للنساء والرجال. اختار المقاس ديالك، التوصيل داخل المغرب والدفع عند الاستلام.', en: 'Shoes, clogs, loafers and sneakers for women and men. Pick your size, delivery in Morocco, cash on delivery.' } },
  sandales: { name: { fr: 'Sandales', ar: 'الصنادل', en: 'Sandals' },
    description: { fr: 'Sandales plates, à talon et compensées pour femme et homme. Livraison partout au Maroc, paiement à la livraison.', ar: 'صنادل مسطحة، بالكعب وبالكعب العريض للنساء والرجال. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Flat, heeled and wedge sandals for women and men. Delivery across Morocco, cash on delivery.' } },
  echarpes: { name: { fr: 'Foulards', ar: 'الأوشحة والفولارات', en: 'Scarves' },
    description: { fr: 'Foulards, écharpes et carrés de soie. Livraison partout au Maroc, paiement à la livraison.', ar: 'فولارات، أوشحة ومربعات حريرية. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Scarves, wraps and silk squares. Delivery across Morocco, cash on delivery.' } },
  lunettes: { name: { fr: 'Lunettes de soleil', ar: 'النظارات الشمسية', en: 'Sunglasses' },
    description: { fr: 'Lunettes de soleil pour femme et homme. Livraison partout au Maroc, paiement à la livraison.', ar: 'نظارات شمسية للنساء والرجال. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Sunglasses for women and men. Delivery across Morocco, cash on delivery.' } },
  montres: { name: { fr: 'Montres', ar: 'الساعات', en: 'Watches' },
    description: { fr: 'Montres pour femme et homme. Livraison partout au Maroc, paiement à la livraison.', ar: 'ساعات للنساء والرجال. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Watches for women and men. Delivery across Morocco, cash on delivery.' } },
  portefeuilles: { name: { fr: 'Portefeuilles', ar: 'المحافظ', en: 'Wallets' },
    description: { fr: 'Portefeuilles et porte-cartes pour homme et femme. Livraison partout au Maroc, paiement à la livraison.', ar: 'محافظ وحاملات بطاقات للرجال والنساء. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Wallets and card holders for men and women. Delivery across Morocco, cash on delivery.' } },
  bijoux: { name: { fr: 'Bijoux', ar: 'المجوهرات', en: 'Jewellery' },
    description: { fr: 'Colliers, bracelets, boucles d’oreilles et bagues. Livraison partout au Maroc, paiement à la livraison.', ar: 'سلاسل، أساور، أقراط وخواتم. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Necklaces, bracelets, earrings and rings. Delivery across Morocco, cash on delivery.' } },
  parfums: { name: { fr: 'Parfums', ar: 'العطور', en: 'Perfumes' },
    description: { fr: 'Parfums pour femme et homme. Livraison partout au Maroc, paiement à la livraison.', ar: 'عطور نسائية ورجالية. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Perfumes for women and men. Delivery across Morocco, cash on delivery.' } },
  'accessoires-mode': { name: { fr: 'Accessoires', ar: 'الإكسسوارات', en: 'Accessories' },
    description: { fr: 'Ceintures, accessoires et petite maroquinerie. Livraison partout au Maroc, paiement à la livraison.', ar: 'أحزمة، إكسسوارات ومنتجات جلدية صغيرة. التوصيل لجميع مدن المغرب والدفع عند الاستلام.', en: 'Belts, accessories and small leather goods. Delivery across Morocco, cash on delivery.' } },
};

const SUFFIX: L3 = { fr: 'GLOBABOX Maroc', ar: 'GLOBABOX المغرب', en: 'GLOBABOX Morocco' };

const clip = (s: string, n: number) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 20)).replace(/[,;:.\s]+$/, '') + '…';
};
const absolute = (url: string | undefined) => {
  if (!url) return DEFAULT_IMAGE;
  if (/^https:\/\//.test(url)) return url;
  if (url.startsWith('/')) return SITE + url;
  return DEFAULT_IMAGE;
};

export interface PageMeta { title: string; description: string; canonical: string; image: string; type: 'website' | 'product'; jsonLd: object | null }

export function buildPageMeta(opts: { language: Language; product?: Product | null; variantId?: string; category?: string; categoryName?: string }): PageMeta {
  const { language: lang, product, category } = opts;
  if (product) {
    const name = product.name?.[lang] || product.name?.fr || '';
    const desc = product.description?.[lang] || product.description?.fr || '';
    const price = Number(product.price) || 0;
    const tail = { fr: `${price} DH · Livraison au Maroc, paiement à la livraison.`, ar: `${price} درهم · التوصيل داخل المغرب والدفع عند الاستلام.`, en: `${price} MAD · Delivery in Morocco, cash on delivery.` }[lang];
    const canonical = `${SITE}/?product=${encodeURIComponent(product.id)}`;
    const images = [product.image, ...(product.images || []), ...(product.additionalImages || [])].filter((u): u is string => typeof u === 'string' && /^(https:\/\/|\/)/.test(u) && !/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u));
    const outOfStock = product.inStock === false || product.stockStatus === 'out_of_stock';
    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org', '@type': 'Product', '@id': canonical + '#product',
      name: product.name?.fr || name, description: clip(product.description?.fr || desc, 500),
      image: [...new Set(images.map(absolute))].slice(0, 6), sku: product.sku || product.id,
      brand: { '@type': 'Brand', name: (product as { specs?: SpecValue[] }).specs?.find(s => s.attr === 'marque')?.value.fr || BRAND }, category: opts.categoryName || product.category,
      offers: {
        '@type': 'Offer', url: canonical, priceCurrency: 'MAD', price: price.toFixed(2),
        availability: outOfStock ? 'https://schema.org/OutOfStock' : product.stockStatus === 'limited' ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition', seller: { '@id': SITE + '/#store' },
      },
    };
    if (product.barcode && /^\d{8,14}$/.test(product.barcode)) jsonLd.gtin = product.barcode;
    // Product sold in variants: one ProductGroup, one Product (own SKU, price, photo, shareable URL) per variant.
    const pv = variantsOf(product);
    if (pv) {
      const attrs = pv.axes.map(a => a.attr === COLOR_ATTR ? 'https://schema.org/color' : SIZE_ATTRS.includes(a.attr) ? 'https://schema.org/size' : '').filter(Boolean);
      const { offers, sku: _s, gtin: _g, ...group } = jsonLd as Record<string, any>;
      for (const k of Object.keys(jsonLd)) delete jsonLd[k];
      Object.assign(jsonLd, group, { '@type': 'ProductGroup', productGroupID: product.id, url: canonical, ...(attrs.length ? { variesBy: attrs } : {}),
        hasVariant: pv.items.map(v => {
          const imgs = mediaFor(pv, v.options[COLOR_ATTR], v).images.map(i => absolute(i.url)), color = valueOf(pv, COLOR_ATTR, v.options[COLOR_ATTR])?.label.fr, sizeAttr = SIZE_ATTRS.find(a => v.options[a]);
          const size = sizeAttr && valueOf(pv, sizeAttr, v.options[sizeAttr])?.label.fr;
          return { '@type': 'Product', sku: v.sku, name: [product.name?.fr || name, color, size].filter(Boolean).join(' - '), ...(imgs.length ? { image: imgs.slice(0, 6) } : {}), ...(color ? { color } : {}), ...(size ? { size } : {}), ...(v.barcode ? { gtin: v.barcode } : {}),
            offers: { ...offers, url: `${canonical}&variant=${encodeURIComponent(v.id)}`, price: v.price.toFixed(2), availability: `https://schema.org/${!v.available ? 'OutOfStock' : v.low ? 'LimitedAvailability' : 'InStock'}` } };
        }) });
    }
    // Ratings only when real, verified reviews exist.
    if (Number(product.reviewsCount) > 0 && Number(product.rating) > 0)
      jsonLd.aggregateRating = { '@type': 'AggregateRating', ratingValue: Number(product.rating).toFixed(1), reviewCount: Number(product.reviewsCount) };
    return {
      title: clip(product.seoTitle || `${name} | ${SUFFIX[lang]}`, 70),
      description: clip(product.seoDescription || (desc ? `${clip(desc, 120)} ${tail}` : tail), 160),
      canonical, image: absolute((pv && opts.variantId && mediaFor(pv, variantById(pv, opts.variantId)?.options[COLOR_ATTR]).images[0]?.url) || images[0]), type: 'product', jsonLd,
    };
  }
  if (category) {
    const meta = CATEGORY_META[category];
    const name = meta?.name[lang] || opts.categoryName || category.replace(/[_-]+/g, ' ');
    return {
      title: `${name} | ${SUFFIX[lang]}`, description: meta?.description[lang] || HOME_META.description[lang],
      canonical: `${SITE}/?category=${encodeURIComponent(category)}`, image: DEFAULT_IMAGE, type: 'website', jsonLd: null,
    };
  }
  return { title: HOME_META.title[lang], description: HOME_META.description[lang], canonical: SITE + '/', image: DEFAULT_IMAGE, type: 'website', jsonLd: null };
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Applies the metadata to the document head (SPA navigation). */
export function applyPageMeta(m: PageMeta, lang: Language) {
  document.title = m.title;
  setMeta('name', 'description', m.description);
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
  canonical.href = m.canonical;
  setMeta('property', 'og:title', m.title);
  setMeta('property', 'og:description', m.description);
  setMeta('property', 'og:url', m.canonical);
  setMeta('property', 'og:image', m.image);
  setMeta('property', 'og:type', m.type === 'product' ? 'product' : 'website');
  setMeta('property', 'og:locale', lang === 'ar' ? 'ar_MA' : lang === 'en' ? 'en_US' : 'fr_MA');
  setMeta('name', 'twitter:title', m.title);
  setMeta('name', 'twitter:description', m.description);
  setMeta('name', 'twitter:image', m.image);
  const old = document.getElementById('gb-page-jsonld');
  if (m.jsonLd) {
    const s = old || Object.assign(document.createElement('script'), { id: 'gb-page-jsonld', type: 'application/ld+json' });
    s.textContent = JSON.stringify(m.jsonLd);
    if (!old) document.head.appendChild(s);
  } else old?.remove();
}
