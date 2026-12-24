import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Loader2 } from 'lucide-react';
import type { Lang, Me } from './kit';

const AttributesWorkspace = lazy(() => import('./AttributesWorkspace'));
const ShippingWorkspace = lazy(() => import('./ShippingWorkspace'));
const FinanceWorkspace = lazy(() => import('./FinanceWorkspace'));
const InventoryWorkspace = lazy(() => import('./InventoryWorkspace'));
const CrmWorkspace = lazy(() => import('./CrmWorkspace'));
const ReportsWorkspace = lazy(() => import('./ReportsWorkspace'));
const SECTIONS: Record<string, LazyExoticComponent<ComponentType<{ language: Lang; me: Me }>>> = {
  attributes: AttributesWorkspace,
  shipping: ShippingWorkspace,
  finance: FinanceWorkspace,
  inventory: InventoryWorkspace,
  customers: CrmWorkspace,
  reports: ReportsWorkspace,
};
/** Renders the ERP workspace for the active tab (lazy-loaded so the main admin bundle stays small). */
export default function ErpSections({ tab, language, me }: { tab: string; language: Lang; me: Me }) {
  const C = SECTIONS[tab];
  if (!C) return null;
  return <Suspense fallback={<div className="flex justify-center p-10 text-[#B89455]"><Loader2 className="animate-spin" /></div>}><C language={language} me={me} /></Suspense>;
}
