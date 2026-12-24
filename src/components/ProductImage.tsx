import React, { useState, useEffect } from 'react';
import { Language } from '../types';

interface ProductImageProps {
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  language?: Language;
  onError?: () => void;
  onClick?: () => void;
}

export default function ProductImage({
  src,
  fallbackSrc,
  alt = '',
  className = 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out',
  containerClassName = 'aspect-[4/3] w-full overflow-hidden bg-[#F7F3ED] relative',
  loading = 'lazy',
  language = 'fr',
  onError,
  onClick
}: ProductImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [hasError, setHasError] = useState(!src);

  useEffect(() => {
    setCurrentSrc(src);
    setIsUsingFallback(false);
    setHasError(!src);
  }, [src]);

  const handleImageError = () => {
    if (!isUsingFallback && fallbackSrc) {
      setIsUsingFallback(true);
      setCurrentSrc(fallbackSrc);
    } else {
      setHasError(true);
      if (onError) {
        onError();
      }
    }
  };

  const getTranslation = () => {
    if (language === 'ar') {
      return {
        brand: 'جلوبابوكس',
        status: 'الصورة ستتوفر قريباً'
      };
    }
    if (language === 'en') {
      return {
        brand: 'Globabox',
        status: 'Image available soon'
      };
    }
    return {
      brand: 'Globabox',
      status: 'Image bientôt disponible'
    };
  };

  const t = getTranslation();

  if (hasError) {
    return (
      <div
        className={`${containerClassName} h-full w-full flex flex-col items-center justify-center gap-2 p-4 text-center select-none bg-[#F7F3ED] text-[#59483B]`}
      >
        <img src="/brand/globabox-mark.svg" alt="" aria-hidden="true" className="h-11 w-11 opacity-90" />
        <span className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#7f6334]">{t.brand}</span>
        <span className="max-w-[180px] text-[11px] leading-snug text-[#7d6c5e]">{t.status}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      onError={handleImageError}
      className={className}
      referrerPolicy="no-referrer"
      onClick={onClick}
      onKeyDown={onClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } } : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? alt : undefined}
    />
  );
}
