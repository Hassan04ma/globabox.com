import { Copy, Package, ChevronRight, FolderUp, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { lazy, Suspense, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { Swatch } from './variants/ColorSwatches';
import type { Product, Category } from '../types';
import { STORE_DEPARTMENTS } from '../storefrontDepartments';
import { findSubcategory } from '../storefrontSubcategories';
import { GENDER_LABEL, GENDERS, resolveGender, type Gender } from '../gender';

const ProductEditor=lazy(()=>import('./catalog/ProductEditor'));

interface Props {
 language:'ar'|'fr'|'en';
 adminProducts:Product[]; categories:Category[]; filteredProductsList:Product[];
 selectedProductIds:Set<string>; productQuery:string; setProductQuery:(v:string)=>void;
 productStatusFilter:'all'|'published'|'draft'|'outofstock'; setProductStatusFilter:(v:'all'|'published'|'draft'|'outofstock')=>void;
 productGenderFilter:'all'|Gender|'verify'; setProductGenderFilter:(v:'all'|Gender|'verify')=>void;
 handleSetGender:(ids:string[],gender:Gender)=>Promise<void>; handleDuplicateProduct:(p:Product)=>void; copyFrom:string|null;
 editingProduct:Product|null; isAddingProduct:boolean; productForm:any; setProductForm:Dispatch<SetStateAction<any>>;
 tagsInput:string; setTagsInput:(v:string)=>void;
 onProductSaved:(p:Product)=>Promise<void>; onCloseEditor:()=>void; importOnOpen:boolean; handleStartImport:()=>void; can:(perm:string)=>boolean; handleStartAddProduct:()=>void;
 handleStartEditProduct:(p:Product)=>void; handleDeleteProduct:(id:string)=>void;
 handleBulkPublishProducts:()=>void; handleBulkDeleteProducts:()=>void; clearProductSelection:()=>void;
 toggleSelectAllVisibleProducts:()=>void; toggleProductSelection:(id:string)=>void;
 exportProductsToJSON:()=>void; exportProductsToCSV:()=>void; exportProductsToExcel:()=>void;
 importProductsFromJSON:(e:ChangeEvent<HTMLInputElement>)=>void;
 importProductsFromCSV:(e:ChangeEvent<HTMLInputElement>)=>void;
 importProductsFromExcel:(e:ChangeEvent<HTMLInputElement>)=>void;
 downloadProductsExcelTemplate:()=>void;
}
export default function AdminProductsWorkspace(p:Props){
 const {language,adminProducts,categories,filteredProductsList,selectedProductIds,productQuery,setProductQuery,
 productStatusFilter,setProductStatusFilter,editingProduct,isAddingProduct,productForm,setProductForm,
 tagsInput,setTagsInput,onProductSaved,onCloseEditor,importOnOpen,handleStartImport,can,
 handleStartAddProduct,handleStartEditProduct,handleDeleteProduct,handleBulkPublishProducts,
 handleBulkDeleteProducts,clearProductSelection,toggleSelectAllVisibleProducts,toggleProductSelection,
 exportProductsToJSON,exportProductsToCSV,exportProductsToExcel,importProductsFromJSON,importProductsFromCSV,importProductsFromExcel,downloadProductsExcelTemplate,
 productGenderFilter,setProductGenderFilter,handleSetGender,handleDuplicateProduct,copyFrom}=p;
 const L=(fr:string,ar:string,en:string)=>language==='ar'?ar:language==='en'?en:fr;
 const genderCount=(g?:Gender)=>adminProducts.filter(x=>resolveGender(x)===g).length;
 const mayEdit=can('products.edit');
 const genderTabs:Array<['all'|Gender|'verify',string,number]>=[['all',L('Tous','الكل','All'),adminProducts.length],['women',L('Femme','نساء','Women'),genderCount('women')],['men',L('Homme','رجال','Men'),genderCount('men')],['verify',L('Genre à vérifier','الجنس خاصو يتأكد','Gender to verify'),genderCount()]];
 return (
<div dir={language==='ar'?'rtl':'ltr'} lang={language} className="space-y-6">

  {/* Operational backup tools stay available without crowding the product form. */}
  <details className="group overflow-hidden rounded-xl border border-[#e8dfd1] bg-white shadow-[0_2px_8px_rgba(20,55,39,.02)]">
    <summary className="flex min-h-[45px] cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#f5faf6] sm:px-5">
      <span className="inline-flex items-center gap-2"><Package size={16} className="text-[#618c75]"/>Outils du catalogue <span className="hidden font-normal text-slate-500 sm:inline">· Importer, exporter et sauvegarder</span></span>
      <ChevronRight size={16} className="text-slate-500 transition-transform group-open:rotate-90"/>
    </summary>
    <div className="flex flex-wrap items-center gap-2 border-t border-[#e7eee9] px-4 py-3 sm:px-5">
      
                      <button type="button" onClick={exportProductsToJSON} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">Exporter JSON</button>
      <button type="button" onClick={exportProductsToCSV} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">Exporter CSV</button>
      <button type="button" onClick={exportProductsToExcel} className="rounded-lg border border-[#e8dfd1] bg-[#F7F3ED] px-4 py-2.5 text-xs font-extrabold text-[#8f6f3c] hover:bg-[#F7F3ED]">Exporter Excel (.xlsx)</button>
      <label className="cursor-pointer rounded-lg border border-[#e8dfd1] bg-[#F7F3ED] px-3 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">
        Importer JSON<input type="file" accept=".json,application/json" onChange={importProductsFromJSON} className="sr-only"/>
      </label>
      <label className="cursor-pointer rounded-lg border border-[#e8dfd1] bg-[#F7F3ED] px-3 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">
        Importer CSV<input type="file" accept=".csv,text/csv" onChange={importProductsFromCSV} className="sr-only"/>
      </label>
      <button type="button" onClick={downloadProductsExcelTemplate} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#59483B] hover:bg-[#F7F3ED]">Télécharger le modèle Excel</button>
      <label className="cursor-pointer rounded-lg border border-[#e8dfd1] bg-[#F7F3ED] px-4 py-2.5 text-xs font-extrabold text-[#8f6f3c] hover:bg-[#F7F3ED]">
        Importer Excel (.xlsx)<input type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={importProductsFromExcel} className="sr-only"/>
      </label>
      <p className="basis-full text-[11px] leading-5 text-[#738a7a]">Les modifications sont sauvegardées dans Cloudflare D1. Les nouveaux produits restent en brouillon jusqu'à publication.</p>
    </div>
  </details>

  {(isAddingProduct || editingProduct) && <Suspense fallback={<div role="status" className="flex justify-center p-10 text-[#B89455]"><Loader2 className="animate-spin"/></div>}>
    <ProductEditor key={editingProduct?.id||(copyFrom?'copy-'+copyFrom:'new')} copyFrom={copyFrom} language={language} editing={editingProduct} form={productForm} setForm={setProductForm} tags={tagsInput} setTags={setTagsInput}
      categories={categories} can={can} startImport={importOnOpen} onClose={onCloseEditor} onSaved={onProductSaved}/>
  </Suspense>}

  {/* Shopify-style listing: search, status, images and clear actions. */}
  {!isAddingProduct && !editingProduct && (
  <section className="overflow-hidden rounded-[22px] border border-[#e8dfd1] bg-white shadow-sm">
    <header className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
      <div>
        <h3 className="text-lg font-black text-[#59483B]">Liste des produits</h3>
        <p className="mt-1 text-xs text-slate-500">Recherchez, modifiez et organisez votre catalogue depuis un seul endroit.</p>
      </div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={handleStartImport}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e8dfd1] bg-white px-4 text-xs font-extrabold text-[#59483B] hover:border-[#B89455]">
        <FolderUp size={17}/>{language==='ar'?'استورد مجموعة (ZIP)':language==='en'?'Import a collection (ZIP)':'Importer une collection (ZIP)'}
      </button><button type="button" onClick={handleStartAddProduct}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#59483B] px-5 text-xs font-extrabold text-white hover:bg-[#4a3b30]">
        <Plus size={17}/>{language==='ar'?'زيد منتج':language==='en'?'Add a product':'Ajouter un produit'}
      </button></div>
    </header>
    <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_210px] sm:p-5">
      <label className="relative">
        <Search size={19} className="pointer-events-none absolute start-4 top-3.5 text-slate-400"/>
        <input type="search" value={productQuery} onChange={e=>setProductQuery(e.target.value)}
          placeholder="Rechercher par nom, référence, catégorie ou tag…" aria-label="Rechercher un produit"
          className="min-h-12 w-full rounded-xl border border-slate-200 bg-[#F7F3ED] ps-12 pe-4 text-sm text-[#59483B] outline-none focus:border-[#59483B]"/>
      </label>
      <select value={productStatusFilter} onChange={e=>setProductStatusFilter(e.target.value as typeof productStatusFilter)}
        aria-label="Filtrer par statut"
        className="min-h-12 w-full rounded-xl border border-slate-200 bg-[#F7F3ED] px-4 text-xs font-bold text-[#59483B] outline-none focus:border-[#59483B]">
        <option value="all">Tous les produits ({adminProducts.length})</option>
        <option value="published">Publiés ({adminProducts.filter(p=>p.isActive===true).length})</option>
        <option value="draft">Brouillons ({adminProducts.filter(p=>p.isActive!==true).length})</option>
        <option value="outofstock">Rupture de stock ({adminProducts.filter(p=>!p.inStock||p.stockStatus==='out_of_stock').length})</option>
      </select>
    </div>
    <div role="group" aria-label={L('Filtrer par genre','فلتر حسب الجنس','Filter by gender')} className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
      {genderTabs.map(([id,label,n])=><button key={id} type="button" data-gender-filter={id} aria-pressed={productGenderFilter===id} onClick={()=>setProductGenderFilter(id)}
        className={'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold '+(productGenderFilter===id?'border-[#59483B] bg-[#59483B] text-white':id==='verify'&&n>0?'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500':'border-slate-200 bg-white text-[#59483B] hover:border-[#B89455]')}>{label}<span className="tabular-nums opacity-80">{n}</span></button>)}
    </div>
    {productGenderFilter==='verify'&&genderCount()>0&&<p className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-900">{L('Rien dans ces fiches n’indique clairement Homme ou Femme. Choisissez le genre dans la colonne « Genre » : le produit rejoint aussitôt le bon menu, sans changer d’adresse ni de statut.','هاد المنتجات ما فيهاش معلومة واضحة على الجنس. ختار رجال ولا نساء ف عمود « الجنس ».','Nothing in these products clearly states Men or Women. Pick the gender in the “Gender” column: the product joins the right menu at once, with the same address and status.')}</p>}
    <p className="border-b border-slate-100 px-5 py-3 text-xs font-semibold text-[#64796c]">{filteredProductsList.length} produit(s) correspondant à la recherche · Données du catalogue D1</p>
    {selectedProductIds.size > 0 && (
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e8dfd1] bg-[#F7F3ED] px-4 py-3 sm:px-5">
        <span className="me-2 text-xs font-extrabold text-[#59483B]">{selectedProductIds.size} sélectionné(s)</span>
        <button type="button" onClick={handleBulkPublishProducts}
          className="min-h-10 rounded-xl bg-[#59483B] px-4 text-xs font-extrabold text-white hover:bg-[#59483B]">
          Confirmer / publier
        </button>
        {mayEdit&&GENDERS.map(g=><button key={g} type="button" onClick={()=>void handleSetGender(Array.from(selectedProductIds),g)}
          className="min-h-10 rounded-xl border border-[#d9c49b] bg-white px-4 text-xs font-extrabold text-[#59483B] hover:border-[#B89455]">
          {L('Classer en','صنف ف','Set as')} {GENDER_LABEL[g][language]}
        </button>)}
        <button type="button" onClick={handleBulkDeleteProducts}
          className="min-h-10 rounded-xl border border-rose-200 bg-white px-4 text-xs font-extrabold text-rose-700 hover:bg-rose-50">
          Supprimer la sélection
        </button>
        <button type="button" onClick={clearProductSelection}
          className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50">
          Désélectionner
        </button>
      </div>
    )}
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[940px] border-collapse text-start text-xs">
        <thead className="bg-[#F7F3ED] text-[11px] font-extrabold text-[#59483B]">
          <tr>
            <th className="w-12 px-2.5 py-4 text-center">
              <input
                type="checkbox"
                checked={filteredProductsList.length > 0 && filteredProductsList.every(p => selectedProductIds.has(p.id))}
                ref={el => { if (el) el.indeterminate = filteredProductsList.some(p => selectedProductIds.has(p.id)) && !filteredProductsList.every(p => selectedProductIds.has(p.id)); }}
                onChange={toggleSelectAllVisibleProducts}
                aria-label="Sélectionner tous les produits visibles"
                className="h-4 w-4 accent-[#59483B]"
              />
            </th>
            <th className="px-5 py-4 text-start">Produit</th>
            <th className="px-2.5 py-4 text-start">Catégorie</th>
            <th className="px-2.5 py-4 text-start">{L('Genre','الجنس','Gender')}</th>
            <th className="px-2.5 py-4 text-start">Statut</th>
            <th className="px-2.5 py-4 text-start">Stock</th>
            <th className="px-2.5 py-4 text-end">Prix</th>
            <th className="px-5 py-4 text-end">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e8dfd1]">
          {filteredProductsList.map(prod=><tr key={prod.id} className={selectedProductIds.has(prod.id) ? 'bg-[#F7F3ED] hover:bg-[#F7F3ED]' : 'hover:bg-[#f9fcfa]'}>
            <td className="w-12 px-2.5 py-4 text-center">
              <input
                type="checkbox"
                checked={selectedProductIds.has(prod.id)}
                onChange={() => toggleProductSelection(prod.id)}
                aria-label={'Sélectionner '+(prod.name?.fr||prod.id)}
                className="h-4 w-4 accent-[#59483B]"
              />
            </td>
            <td className="px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e2ece5] bg-[#F7F3ED]">
                  {prod.image?<img src={prod.image} loading="lazy" alt="" className="h-full w-full object-contain"/>:<Package size={23} className="text-[#91aa9b]"/>}
                </div>
                <div className="min-w-0">
                  <p className="max-w-[330px] truncate text-sm font-extrabold text-[#59483B]">{prod.name?.fr||prod.id}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">{prod.sku||prod.id}</p>
                  {Boolean(prod.tags?.length)&&<p className="mt-1 max-w-[300px] truncate text-[11px] text-[#658274]">{prod.tags?.slice(0,3).join(' · ')}</p>}
                  {prod.variantSummary&&<p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#7f6334]">{prod.variantSummary.colors.slice(0,6).map((c,i)=><span key={i} title={c.label[language]}><Swatch value={c} size={14}/></span>)}{prod.variantSummary.active} / {prod.variantSummary.count} {language==='ar'?'خيارات':language==='en'?'variants':'variantes'}</p>}
                </div>
              </div>
            </td>
            <td className="px-2.5 py-4">
              <span className="block text-xs font-semibold text-[#59483B]">{categories.find(cat=>cat.id===prod.category)?.name.fr||STORE_DEPARTMENTS.find(cat=>cat.id===prod.category)?.name.fr||prod.category}</span>
              {prod.subcategory&&<span className="mt-1 block text-[11px] text-slate-500">{findSubcategory(prod.category,prod.subcategory)?.name.fr||prod.subcategory}</span>}
            </td>
            <td className="px-2.5 py-4">{(()=>{const g=resolveGender(prod);return <select value={g||''} disabled={!mayEdit} data-gender-of={prod.id} aria-label={L('Genre de','جنس','Gender of')+' '+(prod.name?.fr||prod.id)}
              onChange={e=>{if(e.target.value)void handleSetGender([prod.id],e.target.value as Gender);}}
              className={'min-h-10 rounded-lg border px-2 text-xs font-bold '+(g?'border-slate-200 bg-white text-[#59483B]':'border-amber-300 bg-amber-50 text-amber-900')}>
              {!g&&<option value="">{L('À vérifier','خاصو يتأكد','To verify')}</option>}{GENDERS.map(x=><option key={x} value={x}>{GENDER_LABEL[x][language]}</option>)}
            </select>;})()}</td>
            <td className="px-2.5 py-4">
              <span className={'inline-flex rounded-full px-3 py-1.5 text-[11px] font-extrabold '+(prod.isActive===true?'bg-[#e7f6ec] text-[#176b45]':'bg-amber-50 text-amber-700')}>{prod.isActive===true?'Publié':'Brouillon'}</span>
            </td>
            <td className="px-2.5 py-4">
              <span className={'text-[11px] font-bold '+(!prod.inStock||prod.stockStatus==='out_of_stock'?'text-red-700':prod.stockStatus==='limited'?'text-amber-700':'text-[#17714c]')}>
                {!prod.inStock||prod.stockStatus==='out_of_stock'?'Rupture':prod.stockStatus==='limited'?'Stock limité':'En stock'}
              </span>
              {prod.variantSummary&&<span className="mt-1 block whitespace-nowrap text-[11px] text-slate-500">{prod.variantSummary.stock} {language==='ar'?'قطعة':language==='en'?'units':'unités'}{prod.variantSummary.low>0&&<span className="block">{prod.variantSummary.low} {language==='ar'?'تنبيه':language==='en'?'low':'en alerte'}</span>}</span>}
            </td>
            <td className="px-2.5 py-4 text-end">
              <strong className="whitespace-nowrap text-sm text-[#59483B]">{prod.price>0?prod.price.toFixed(2)+' DH':language==='ar'?'الثمن من بعد':language==='en'?'Price to set':'Prix à définir'}</strong>
              {prod.originalPrice&&prod.originalPrice>prod.price&&<span className="mt-1 block text-[11px] text-slate-400 line-through">{prod.originalPrice.toFixed(2)} DH</span>}
            </td>
            <td className="px-5 py-4 text-end">
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={()=>handleStartEditProduct(prod)} className="min-h-10 rounded-xl border border-[#bed9c8] bg-[#f0f8f2] px-4 text-xs font-extrabold text-[#59483B] hover:bg-[#e0f0e5]">Modifier</button>
                {can('products.create')&&<button type="button" onClick={()=>handleDuplicateProduct(prod)} aria-label={L('Dupliquer','نسخ','Duplicate')+' '+(prod.name?.fr||prod.id)} title={L('Dupliquer en brouillon','نسخ كمسودة','Duplicate as a draft')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#59483B] hover:border-[#B89455]"><Copy size={16}/></button>}
                <button type="button" onClick={()=>handleDeleteProduct(prod.id)} aria-label={'Supprimer '+(prod.name?.fr||prod.id)} title="Supprimer le produit"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-red-600 hover:bg-red-50"><Trash2 size={16}/></button>
              </div>
            </td>
          </tr>)}
          {filteredProductsList.length===0&&<tr><td colSpan={8} className="px-5 py-16 text-center">
            <Package size={33} className="mx-auto text-[#9db5a3]"/>
            <h4 className="mt-4 text-base font-black text-[#59483B]">Aucun produit trouvé</h4>
            <p className="mt-2 text-xs text-slate-500">{adminProducts.length===0?'Commencez par ajouter votre premier produit.':'Essayez un autre filtre ou une autre recherche.'}</p>
            <button type="button" onClick={()=>{setProductQuery('');setProductStatusFilter('all');setProductGenderFilter('all');}} className="mt-4 rounded-xl border border-[#b8d8c4] px-4 py-2.5 text-xs font-bold text-[#59483B]">Effacer les filtres</button>
          </td></tr>}
        </tbody>
      </table>
    </div>
  </section>
  )}

</div>
 );
}
