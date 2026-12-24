import {lazy, StrictMode, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

/** Aperçu privé d'une fiche non publiée (lien envoyé par ChatGPT). Ni panier, ni statistiques. */
const previewToken = new URLSearchParams(window.location.search).get('preview') || '';
const ProductPreview = lazy(() => import('./components/ProductPreview'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/^[a-f0-9]{64}$/.test(previewToken) ? <Suspense fallback={null}><ProductPreview token={previewToken} /></Suspense> : <App />}
  </StrictMode>,
);
