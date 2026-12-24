import { useEffect, useState } from 'react';
import type { Language, Product } from '../types';
import ProductDetailModal from './ProductDetailModal';

const LANGUAGES: Array<[Language, string]> = [['fr', 'Français'], ['ar', 'العربية'], ['en', 'English']];
const none = () => {};

/** Vraie fiche produit, avec les données d'un brouillon ou de modifications en attente. */
export default function ProductPreview({ token }: { token: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const [language, setLanguage] = useState<Language>('fr');
  useEffect(() => {
    fetch(`/api/mcp/preview/${token}/data`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Product>; })
      .then(setProduct).catch(() => setFailed(true));
  }, [token]);
  useEffect(() => { document.documentElement.lang = language; document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'; }, [language]);

  return (
    <div className="min-h-screen bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8dfd1] bg-[#f7f2e9] px-4 py-2 text-sm text-[#59483B]">
        <span className="font-semibold">Aperçu privé</span>
        <div className="flex gap-1">
          {LANGUAGES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={language === id} onClick={() => setLanguage(id)}
              className={`min-h-11 rounded-lg px-3 ${language === id ? 'bg-[#59483B] font-semibold text-white' : 'hover:bg-white'}`}>{label}</button>
          ))}
        </div>
      </div>
      {failed && <p role="alert" className="p-6 text-[#59483B]">Ce lien n’est plus valable. Demandez un nouvel aperçu dans ChatGPT.</p>}
      {product && <ProductDetailModal preview product={product} language={language} onClose={none} onAddToCart={none} onInstantCheckout={none} />}
    </div>
  );
}
