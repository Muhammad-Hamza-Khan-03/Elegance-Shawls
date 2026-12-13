'use client';

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { api } from '@/lib/api';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@/lib/categories';
import { CatalogCategory, CatalogSort, filterAndSortProducts } from '@/lib/catalog';
import { installFlushOnHide, track } from '@/lib/tracker';
import { COLOURS, PRICE_BANDS, PriceBand, hasColour, inPriceBand } from '@/lib/shop';
import { Product } from '@/types/types';

const PAGE_SIZE = 9;

export function CategoryFilter({ value, onChange }: { value: CatalogCategory; onChange: (category: CatalogCategory) => void }) {
  return <div><label htmlFor="category" className="mb-2 block text-sm font-semibold">Category</label><select id="category" value={value} onChange={(event) => onChange(event.target.value as CatalogCategory)} className="w-full rounded-xl border border-[#6f847d] bg-white px-4 py-3"><option value="all">All products</option>{PRODUCT_CATEGORIES.map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}</select></div>;
}

interface BrowserProps { initialCategory?: CatalogCategory; initialQuery?: string; initialColour?: string; initialPrice?: PriceBand | null; initialSort?: CatalogSort }

export function ProductBrowser({ initialCategory = 'all', initialQuery = '', initialColour = '', initialPrice = null, initialSort = 'newest' }: BrowserProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<CatalogCategory>(initialCategory);
  const [colour, setColour] = useState(initialColour);
  const [price, setPrice] = useState<PriceBand | null>(initialPrice);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState<CatalogSort>(initialSort);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);

  const generation = useRef(0);

  useEffect(() => {
    let active = true;
    generation.current = request;
    api.getProductPage()
      .then((result) => { if (!active) return; setProducts(result.items); setNextCursor(result.nextCursor); })
      .catch(() => active && setError('We could not load the collection. Please try again.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [request]);

  // Progressive: the first 100 products load up front; further cursor pages only on request, then search/category/sort apply to everything fetched.
  const loadMore = () => {
    if (!nextCursor || loadingMore) return;
    const started = generation.current;
    setLoadingMore(true); setMoreError(false);
    api.getProductPage(nextCursor)
      .then((result) => {
        if (started !== generation.current) return; // a reload replaced the list meanwhile
        setProducts((current) => { const known = new Set(current.map((item) => item.id || item.slug)); return [...current, ...result.items.filter((item) => !known.has(item.id || item.slug))]; });
        setNextCursor(result.nextCursor === nextCursor ? null : result.nextCursor);
      })
      .catch(() => started === generation.current && setMoreError(true))
      .finally(() => setLoadingMore(false));
  };

  const filtered = useMemo(
    () => filterAndSortProducts(products, { query, category, sort })
      .filter((product) => (!colour || hasColour(product, colour)) && (!price || inPriceBand(product.price, price)) && (!inStock || product.stock > 0)),
    [products, query, category, sort, colour, price, inStock],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const updateFilters = (action: () => void) => { action(); setPage(1); };
  const activeCount = (colour ? 1 : 0) + (price ? 1 : 0) + (inStock ? 1 : 0) + (query.trim() ? 1 : 0);
  const clearAll = () => { setQuery(''); setColour(''); setPrice(null); setInStock(false); setCategory('all'); setPage(1); };

  useEffect(() => installFlushOnHide(), []);
  // Debounced so typing logs one search, not one event per keystroke. Best effort: never blocks rendering.
  useEffect(() => {
    if (loading || (!query.trim() && category === 'all')) return;
    const timer = setTimeout(() => track({ type: 'search', payload: { q: query.trim(), category, results: filtered.length } }), 800);
    return () => clearTimeout(timer);
  }, [loading, query, category, filtered.length]);

  // The mobile filter sheet is a native modal dialog: focus trap, Escape and inert page come for free.
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (sheetOpen && !dialog.open) dialog.showModal();
    if (!sheetOpen && dialog.open) dialog.close();
  }, [sheetOpen]);

  const panel = 'rounded-2xl border border-line bg-white p-8 text-center sm:p-10';
  const outlineBtn = 'mt-6 inline-flex h-12 items-center rounded-lg border border-forest px-6 text-sm font-bold text-forest hover:bg-mist disabled:opacity-40';
  const kinds: [CatalogCategory, string][] = [['all', 'All products'], ...PRODUCT_CATEGORIES.map((key): [CatalogCategory, string] => [key, CATEGORY_LABELS[key]])];

  if (loading) return <div role="status" aria-live="polite" className="grid grid-cols-2 gap-4 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse rounded-2xl bg-mist" />)}<span className="sr-only">Loading products</span></div>;

  if (error) return <div role="alert" className={panel}><h2 className="text-3xl">Collection unavailable</h2><p className="mt-3 text-ink-soft">{error}</p><button type="button" onClick={() => { setLoading(true); setError(null); setRequest((value) => value + 1); }} className="mt-6 inline-flex h-12 items-center rounded-lg bg-forest px-6 text-sm font-bold text-white hover:bg-forest-soft">Try again</button></div>;

  const filterControls = (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h2 className="text-lg">Filters</h2><button type="button" onClick={clearAll} className="min-h-11 text-sm font-bold underline underline-offset-4">Clear all</button></div>
      <div className="border-t border-line pt-5">
        <h3 className="text-sm">Category</h3>
        <ul className="mt-2 space-y-1">{kinds.map(([key, label]) => <li key={key}><button type="button" aria-pressed={category === key} onClick={() => updateFilters(() => setCategory(key))} className={`flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm ${category === key ? 'bg-sage font-bold' : 'hover:bg-mist'}`}>{label}</button></li>)}</ul>
      </div>
      <div className="border-t border-line pt-5">
        <h3 className="text-sm">Colour</h3>
        <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-3">{COLOURS.slice(0, 8).map((item) => {
          const on = colour.toLowerCase() === item.name.toLowerCase();
          return <li key={item.name}><button type="button" aria-pressed={on} onClick={() => updateFilters(() => setColour(on ? '' : item.name))} className="flex min-h-11 w-full flex-col items-center gap-1.5 text-xs font-medium">
            <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${on ? 'border-white ring-2 ring-forest' : 'border-white shadow-[0_0_0_1px_#dfe3df]'}`} style={{ background: item.hex }}>{on && <Check className="h-4 w-4 text-white" />}</span>{item.name}
          </button></li>; })}</ul>
      </div>
      <fieldset className="border-t border-line pt-5">
        <legend className="text-sm font-bold">Price</legend>
        <div className="mt-2">{PRICE_BANDS.map((band) => <label key={band.key} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="radio" name="price" checked={price === band.key} onChange={() => updateFilters(() => setPrice(band.key))} className="h-4 w-4 accent-[#0b2b26]" />{band.label}</label>)}</div>
        {price && <button type="button" onClick={() => updateFilters(() => setPrice(null))} className="mt-1 min-h-11 text-sm font-bold underline underline-offset-4">Any price</button>}
      </fieldset>
      <div className="flex items-center justify-between border-t border-line pt-5">
        <span id="in-stock-label" className="text-sm font-bold">In stock only</span>
        <button type="button" role="switch" aria-checked={inStock} aria-labelledby="in-stock-label" onClick={() => updateFilters(() => setInStock((value) => !value))} className={`relative h-8 w-14 rounded-full transition ${inStock ? 'bg-forest' : 'bg-ink-soft/50'}`}><span aria-hidden="true" className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${inStock ? 'left-7' : 'left-1'}`} /></button>
      </div>
    </div>
  );

  const removable = (label: string, onRemove: () => void): ReactNode => (
    <button key={label} type="button" onClick={() => updateFilters(onRemove)} aria-label={`Remove ${label} filter`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pine px-4 text-sm font-semibold text-white hover:bg-forest">{label}<X className="h-3.5 w-3.5" aria-hidden="true" /></button>
  );

  return <div className="grid gap-10 lg:grid-cols-[230px_1fr]">
    <aside aria-label="Filters" className="hidden lg:block">{filterControls}</aside>

    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <button type="button" onClick={() => setSheetOpen(true)} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-forest text-sm font-bold lg:hidden"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Filters{activeCount ? ` (${activeCount})` : ''}</button>
        <p className="order-last w-full text-sm font-semibold lg:order-none lg:w-auto" aria-live="polite">{filtered.length} result{filtered.length === 1 ? '' : 's'}{nextCursor ? ' so far' : ''}</p>
        <div className="hidden flex-wrap gap-2 lg:flex">
          {query.trim() && removable(`“${query.trim()}”`, () => setQuery(''))}
          {colour && removable(colour, () => setColour(''))}
          {price && removable(PRICE_BANDS.find((band) => band.key === price)?.label ?? '', () => setPrice(null))}
          {inStock && removable('In stock', () => setInStock(false))}
        </div>
        <div className="flex flex-1 items-center gap-2 lg:ml-auto lg:flex-none">
          <label htmlFor="sort" className="sr-only text-sm text-ink-soft lg:not-sr-only">Sort by</label>
          <select id="sort" value={sort} onChange={(event) => updateFilters(() => setSort(event.target.value as CatalogSort))} className="h-12 w-full rounded-lg border border-input bg-white px-3 text-sm font-semibold lg:w-48"><option value="newest">Newest first</option><option value="name">Name</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
        </div>
      </div>

      <div className="mt-6">
        {products.length === 0 ? <div className={panel}><h2 className="text-3xl">The collection is being prepared</h2><p className="mt-3 text-ink-soft">Please check back soon for available shawls and stoles.</p></div>
          : visible.length === 0 ? <div className={panel}><h2 className="text-3xl">No matching products</h2><p className="mt-3 text-ink-soft">Try a different search, colour or price.</p><button type="button" onClick={clearAll} className={outlineBtn}>Clear filters</button></div>
          : <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-10">{visible.map((product, index) => <ProductCard key={product.id || product.slug} product={product} sizes="(max-width: 1024px) 50vw, 33vw" onClick={() => track({ type: 'click', payload: { product_id: product.id, slug: product.slug, position: (page - 1) * PAGE_SIZE + index } })} />)}</div>}
      </div>

      {filtered.length > PAGE_SIZE && <nav aria-label="Product pages" className="mt-10 flex items-center justify-center gap-4"><button type="button" disabled={page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="h-12 rounded-lg border border-line px-5 text-sm font-bold disabled:opacity-40">Previous</button><span className="text-sm text-ink-soft">Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="h-12 rounded-lg border border-forest px-5 text-sm font-bold disabled:opacity-40">Next</button></nav>}
      {nextCursor && <div className="mt-8 text-center">{moreError && <p role="alert" className="mb-3 text-sm text-ink-soft">We could not load more products. Please try again.</p>}<button type="button" disabled={loadingMore} onClick={loadMore} className={outlineBtn}>{loadingMore ? 'Loading…' : 'Load more products'}</button></div>}
    </div>

    <dialog ref={sheet} aria-label="Filters" onClose={() => setSheetOpen(false)} onClick={(event) => { if (event.target === sheet.current) setSheetOpen(false); }} className="m-0 mt-auto max-h-[85vh] w-full max-w-none rounded-t-3xl p-0 backdrop:bg-forest/60 lg:hidden">
      {sheetOpen && <div className="p-5">{filterControls}<button type="button" onClick={() => setSheetOpen(false)} className="sticky bottom-0 mt-6 h-14 w-full rounded-lg bg-forest text-sm font-bold text-white">Show {filtered.length} result{filtered.length === 1 ? '' : 's'}</button></div>}
    </dialog>
  </div>;
}
