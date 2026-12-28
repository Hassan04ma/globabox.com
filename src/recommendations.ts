/** « Vous aimerez aussi » : uniquement de vrais produits publiés du même genre, du plus proche au plus éloigné. */
import type { Product } from './types';
import { resolveGender } from './gender';
import { publishedProducts } from './navigation';

export const MAX_RECOMMENDATIONS = 20;
/** Rayons qui se portent ensemble. */
const GOES_WITH: Record<string, string[]> = {
  sacs: ['portefeuilles', 'echarpes', 'lunettes', 'chaussures'], portefeuilles: ['sacs', 'accessoires-mode', 'montres'], chaussures: ['sacs', 'accessoires-mode', 'sandales'],
  sandales: ['sacs', 'lunettes', 'chaussures'], echarpes: ['sacs', 'bijoux', 'lunettes'], lunettes: ['sacs', 'montres', 'echarpes'], montres: ['bracelets', 'portefeuilles', 'accessoires-mode', 'bijoux'],
  bracelets: ['bijoux', 'montres'], bijoux: ['bracelets', 'montres', 'echarpes', 'parfums'], parfums: ['bijoux', 'montres', 'sacs'], 'accessoires-mode': ['portefeuilles', 'chaussures', 'montres'],
};
const brandOf = (p: Product) => (p as { specs?: Array<{ attr: string; value: { fr: string } }> }).specs?.find(s => s.attr === 'marque')?.value.fr.trim().toLowerCase();
const inStock = (p: Product) => p.inStock !== false && p.stockStatus !== 'out_of_stock';

/**
 * Priorités : 1 même catégorie, 2 même sous-catégorie, 3 même marque, 4 prix proche (± 30 %), 5 rayon complémentaire,
 * 6 meilleures ventes, puis le reste du même genre. Dans chaque niveau : en stock, même sous-catégorie, prix le plus proche.
 * Un produit au genre inconnu n'est jamais proposé avec un produit Homme ou Femme, et inversement.
 */
export function recommendProducts(product: Product, all: Product[], limit = MAX_RECOMMENDATIONS): Product[] {
  const gender = resolveGender(product), brand = brandOf(product), near = GOES_WITH[product.category] || [], seen = new Set([product.id]);
  const gap = (p: Product) => Math.abs(p.price - product.price) / Math.max(product.price, 1);
  const rank = (p: Product) => p.category === product.category ? 1 : product.subcategory && p.subcategory === product.subcategory ? 2 : brand && brandOf(p) === brand ? 3 : gap(p) <= 0.3 ? 4 : near.includes(p.category) ? 5 : p.bestSeller ? 6 : 7;
  return publishedProducts(all).filter(p => p.price > 0 && resolveGender(p) === gender && !seen.has(p.id) && !!seen.add(p.id))
    .map(p => ({ p, key: [rank(p), inStock(p) ? 0 : 1, product.subcategory && p.subcategory === product.subcategory ? 0 : 1, gap(p)] }))
    .sort((a, b) => { for (let i = 0; i < a.key.length; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i]; return a.p.id.localeCompare(b.p.id); })
    .slice(0, limit).map(x => x.p);
}
