import { useCallback, useEffect, useState } from 'react';

const KEY = 'gb-wishlist-v1';
const read = (): string[] => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 200) : [];
  } catch { return []; }
};

/** Per-browser wishlist (product ids only — no personal data, nothing sent to the server). */
export function useWishlist() {
  const [ids, setIds] = useState<string[]>(() => (typeof window === 'undefined' ? [] : read()));
  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage unavailable: keep in memory */ }
  }, [ids]);
  const toggle = useCallback((id: string) => setIds(list => (list.includes(id) ? list.filter(x => x !== id) : [id, ...list])), []);
  const has = useCallback((id: string) => ids.includes(id), [ids]);
  return { ids, toggle, has };
}
