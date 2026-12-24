/** Aperçu dans un cadre isolé : les règles d'affichage mobile et ordinateur s'appliquent à la largeur du cadre. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export default function PreviewFrame({ width, height, dir, title, children }: { width: number; height: number; dir: 'rtl' | 'ltr'; title: string; children: ReactNode; key?: string }) {
  const frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null), [body, setBody] = useState<HTMLElement | null>(null), [scale, setScale] = useState(1);
  useEffect(() => {
    const doc = frame.current?.contentDocument; if (!doc) return;
    doc.open(); doc.write('<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#fff"></body></html>'); doc.close();
    document.querySelectorAll('link[rel="stylesheet"],style').forEach(n => doc.head.appendChild(doc.importNode(n, true)));
    setBody(doc.body);
  }, []);
  useEffect(() => { if (body) body.ownerDocument.documentElement.dir = dir; }, [body, dir]);
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / width))); o.observe(el); return () => o.disconnect(); }, [width]);
  return <div ref={box} className="w-full overflow-hidden" style={{ height: height * scale }}><div dir="ltr" className="mx-auto" style={{ width: width * scale }}>
    <iframe ref={frame} title={title} style={{ width, height, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left' }} />{body && createPortal(children, body)}</div></div>;
}
