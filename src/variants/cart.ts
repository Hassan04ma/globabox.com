/** Lignes de panier : identité, libellés et rafraîchissement depuis le catalogue. */
import type { CartItem } from '../types';
import type { Product } from '../data';
import { optionsText, productForVariant, variantById, variantsOf, type Lang } from './model';

export const lineKey = (i: Pick<CartItem, 'product' | 'selectedSize' | 'selectedColor' | 'variantId'>) => i.variantId ? `v:${i.variantId}` : `p:${i.product.id}|${i.selectedSize || ''}|${i.selectedColor || ''}`;
export const maxQtyOf = (i: CartItem) => i.product.variantMaxQty ?? 99;
/** « Couleur : Noir · Pointure : 39 » dans la langue du client. */
export function lineOptions(i: CartItem, lang: Lang): string {
  if (i.product.variantOptions?.length) return optionsText(i.product.variantOptions, lang);
  return [i.selectedSize && `${{ fr: 'Taille', ar: 'المقاس', en: 'Size' }[lang]} : ${i.selectedSize}`, i.selectedColor && `${{ fr: 'Couleur', ar: 'اللون', en: 'Colour' }[lang]} : ${i.selectedColor}`].filter(Boolean).join(' · ');
}
/** Bloc produit des messages WhatsApp (option choisie, SKU, prix). */
export const whatsappLine = (i: CartItem, index: number, lang: Lang) => {
  const opts = lineOptions(i, lang), sku = i.variantId && i.product.sku ? `\n   Réf: ${i.product.sku}` : '';
  return `${index + 1}. ${i.product.name[lang] || i.product.name.fr}${opts ? ` (${opts})` : ''}${sku}\n   Quantité: ${i.quantity}\n   Prix unitaire: ${i.product.price} DH\n   Total produit: ${Math.round(i.product.price * i.quantity * 100) / 100} DH`;
};
/** Relit prix, stock et photo dans un catalogue frais ; une option retirée reste visible mais marquée indisponible. */
export function refreshLine(i: CartItem, products: Product[]): CartItem {
  const fresh = products.find(p => p.id === i.product.id);
  if (!fresh || (i.variantId && !variantById(variantsOf(fresh), i.variantId))) return { ...i, product: { ...i.product, inStock: false, stockStatus: 'out_of_stock' } };
  const product = i.variantId ? productForVariant(fresh, i.variantId) : fresh;
  return { ...i, product, quantity: product.inStock ? Math.max(1, Math.min(i.quantity, product.variantMaxQty ?? 99)) : i.quantity };
}
