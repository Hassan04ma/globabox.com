import { useEffect, useState } from 'react';
import { Star, Quote } from 'lucide-react';
import type { Language, Product } from '../types';

interface CustomerReviewsProps {
  language: Language;
  products: Product[];
}

interface ReviewEntry {
  id: string;
  name: string;
  rating: number;
  comment: string;
  productName: string;
}

export default function CustomerReviews({ language, products }: CustomerReviewsProps) {
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const reviewProductsJson = JSON.stringify(products.filter(product => product.isActive !== false && product.reviewsCount > 0).slice(0, 24).map(product => ({ id: product.id, name: product.name })));

  useEffect(() => {
    let active = true;
    const eligible = JSON.parse(reviewProductsJson) as Array<{id:string;name:{fr:string;ar:string;en:string}}>;
    if (!eligible.length) {
      setReviews([]);
      return () => { active = false; };
    }

    Promise.all(eligible.map(async product => {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(product.id)}/reviews`);
        if (!response.ok) return [];
        const data: any = await response.json();
        if (!Array.isArray(data?.reviews)) return [];
        return data.reviews
          .filter((review: any) => review?.verified === true && Number(review.rating) >= 4 && typeof review.comment === 'string' && review.comment.trim())
          .map((review: any) => ({
            id: String(review.id),
            name: String(review.name || ''),
            rating: Number(review.rating),
            comment: String(review.comment),
            productName: product.name[language] || product.name.fr
          }));
      } catch {
        return [];
      }
    })).then(groups => {
      if (active) setReviews(groups.flat().slice(0, 4));
    });

    return () => { active = false; };
  }, [reviewProductsJson, language]);

  if (!reviews.length) return null;

  return (
    <section id="customer-reviews-section" dir={language === 'ar' ? 'rtl' : 'ltr'} className="w-full max-w-none px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#f97316]">
            {language === 'ar' ? 'تجارب زبناء مؤكدة' : language === 'en' ? 'Verified customer feedback' : 'Avis clients vérifiés'}
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-[#171717] sm:text-3xl">
            {language === 'ar' ? 'آراء زبناء جلوبابوكس' : language === 'en' ? 'What customers say' : 'Les avis de nos clients'}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            {language === 'ar' ? 'تعليقات حقيقية منشورة بعد التحقق من عملية الشراء.' : language === 'en' ? 'Real feedback shown after purchase verification.' : 'Des retours réels affichés après vérification de l’achat.'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {reviews.map(review => (
            <article key={review.id} className="flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_4px_18px_rgba(0,0,0,.04)]">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1" aria-label={`${review.rating} / 5`}>
                  {[1,2,3,4,5].map(star => <Star key={star} size={14} className={star <= review.rating ? 'fill-[#f97316] text-[#f97316]' : 'text-stone-300'} />)}
                </div>
                <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[9px] font-bold text-[#9a3412]">
                  {language === 'ar' ? 'شراء مؤكد' : language === 'en' ? 'Verified purchase' : 'Achat vérifié'}
                </span>
              </div>
              <Quote size={20} className="mb-2 text-orange-300" />
              <p className="flex-1 text-sm leading-6 text-stone-700">{review.comment}</p>
              <div className="mt-4 border-t border-stone-100 pt-3">
                <p className="text-xs font-extrabold text-[#171717]">{review.name || (language === 'ar' ? 'زبون' : language === 'en' ? 'Customer' : 'Client')}</p>
                <p className="mt-1 text-[10px] text-slate-500">{review.productName}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
