'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { LayoutGrid, Rows3, Search, X } from 'lucide-react';
import { api } from '@/lib/api';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@/lib/categories';
import { CatalogCategory, CatalogSort, filterAndSortProducts } from '@/lib/catalog';
import { WovenSwatch } from '@/components/brand/WovenSwatch';
import { ProductCard } from './ProductCard';
import { installFlushOnHide, track } from '@/lib/tracker';
import { Product } from '@/types/types';

const PAGE_SIZE = 9;

const CATEGORY_OPTIONS: { value: CatalogCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  ...PRODUCT_CATEGORIES.map((key) => ({ value: key as CatalogCategory, label: CATEGORY_LABELS[key] })),
];

// A segmented control: one radio per category, with an indigo pill that slides to the chosen one.
export function CategoryFilter({ value, onChange }: { value: CatalogCategory; onChange: (category: CatalogCategory) => void }) {
  return (
    <div role="radiogroup" aria-label="Category" className="inline-flex rounded-full bg-fold p-1">
      <LayoutGroup id="category-filter">
        {CATEGORY_OPTIONS.map((option) => {
          const checked = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              data-value={option.value}
              onClick={() => onChange(option.value)}
              className={`relative h-10 rounded-full px-4 text-[15px] font-semibold transition-colors sm:px-5 ${checked ? 'text-white' : 'text-ink/70 hover:text-ink'}`}
            >
              {checked ? <motion.span layoutId="category-pill" aria-hidden="true" className="absolute inset-0 rounded-full bg-ink shadow-[0_6px_16px_-8px_rgba(31,42,85,0.8)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
              <span className="relative">{option.label}</span>
            </button>
          );
        })}
      </LayoutGroup>
    </div>
  );
}

export function ProductBrowser({ initialCategory = 'all', initialQuery = '' }: { initialCategory?: CatalogCategory; initialQuery?: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(initialQuery);
  const [dense, setDense] = useState(false);
  const [category, setCategory] = useState<CatalogCategory>(initialCategory);
  const [sort, setSort] = useState<CatalogSort>('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);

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

  const filtered = useMemo(() => filterAndSortProducts(products, { query, category, sort }), [products, query, category, sort]);
  const pageSize = dense ? 12 : PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const updateFilters = (action: () => void) => { action(); setPage(1); };

  useEffect(() => installFlushOnHide(), []);
  // Debounced so typing logs one search, not one event per keystroke. Best effort: never blocks rendering.
  useEffect(() => {
    if (loading || (!query.trim() && category === 'all')) return;
    const timer = setTimeout(() => track({ type: 'search', payload: { q: query.trim(), category, results: filtered.length } }), 800);
    return () => clearTimeout(timer);
  }, [loading, query, category, filtered.length]);

  const reduce = useReducedMotion();
  const panel = 'mx-auto max-w-lg py-20 text-center';
  const grid = dense ? 'grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3';
  const goTo = (next: number) => { setPage(next); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); };

  if (loading) return <div role="status" aria-live="polite" className="grid grid-cols-2 gap-x-6 gap-y-10 pt-8 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index}><div className="aspect-[4/5] animate-pulse rounded-2xl bg-fold" /><div className="mt-4 h-4 w-3/4 animate-pulse rounded-full bg-fold" /><div className="mt-2.5 h-3 w-1/3 animate-pulse rounded-full bg-fold" /></div>)}<span className="sr-only">Loading products</span></div>;

  if (error) return <div role="alert" className={panel}><h2 className="font-heading text-4xl">Collection unavailable</h2><p className="mt-3 leading-7 text-muted-ink">{error}</p><button type="button" onClick={() => { setLoading(true); setError(null); setRequest((value) => value + 1); }} className="btn-primary mt-7 rounded-full px-7">Try again</button></div>;

  return <div>
    <div className="sticky top-[5.25rem] z-30 -mx-3 rounded-[1.75rem] border border-white/70 bg-cotton/85 px-3 py-3 shadow-[0_12px_40px_-24px_rgba(31,42,85,0.35)] backdrop-blur-xl sm:-mx-4 sm:px-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CategoryFilter value={category} onChange={(next) => updateFilters(() => setCategory(next))} />
        </div>
        <div className="relative flex-1">
          <label htmlFor="product-search" className="sr-only">Search</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-ink" strokeWidth={1.75} />
          <input id="product-search" type="search" value={query} onChange={(event) => updateFilters(() => setQuery(event.target.value))} placeholder="Search by name, colour or material" className="field h-12 rounded-full border-transparent bg-paper pl-11 pr-10 shadow-[inset_0_0_0_1px_var(--color-line)] [&::-webkit-search-cancel-button]:hidden" />
          {query ? <button type="button" aria-label="Clear typed text" onClick={() => updateFilters(() => setQuery(''))} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-ink hover:bg-fold hover:text-ink"><X className="size-4" aria-hidden="true" /></button> : null}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sort" className="sr-only">Sort by</label>
          <select id="sort" value={sort} onChange={(event) => updateFilters(() => setSort(event.target.value as CatalogSort))} className="select-field h-12 flex-1 rounded-full border-transparent bg-paper shadow-[inset_0_0_0_1px_var(--color-line)] lg:w-52 lg:flex-none"><option value="newest">Newest first</option><option value="name">Name</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
          <div role="group" aria-label="Grid density" className="hidden rounded-full bg-fold p-1 sm:flex">
            <button type="button" aria-label="Larger pictures" aria-pressed={!dense} onClick={() => updateFilters(() => setDense(false))} className={`grid size-10 place-items-center rounded-full transition-colors ${!dense ? 'bg-paper text-ink shadow-sm' : 'text-muted-ink hover:text-ink'}`}><Rows3 className="size-[18px]" aria-hidden="true" /></button>
            <button type="button" aria-label="More per row" aria-pressed={dense} onClick={() => updateFilters(() => setDense(true))} className={`grid size-10 place-items-center rounded-full transition-colors ${dense ? 'bg-paper text-ink shadow-sm' : 'text-muted-ink hover:text-ink'}`}><LayoutGrid className="size-[18px]" aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </div>

    <div className="mt-8 flex items-center justify-between gap-4">
      <p className="text-sm text-muted-ink" aria-live="polite">{filtered.length} product{filtered.length === 1 ? '' : 's'} found{nextCursor ? ' so far' : ''}</p>
      {(query || category !== 'all') && products.length > 0 ? <button type="button" onClick={() => { setQuery(''); setCategory('all'); setPage(1); }} className="text-sm font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-madder">Clear filters</button> : null}
    </div>

    {products.length === 0 ? <div className={panel}><WovenSwatch pattern="stoles" rows={8} thread={7} fringe={18} className="mx-auto h-24 w-40 overflow-hidden rounded-sm" /><h2 className="mt-8 font-heading text-4xl">The collection is being prepared</h2><p className="mt-3 leading-7 text-muted-ink">New shawls and stoles are being photographed and added. Please check back soon.</p></div>
      : visible.length === 0 ? <div className={panel}><h2 className="font-heading text-4xl">No matching products</h2><p className="mt-3 leading-7 text-muted-ink">Nothing matches {query.trim() ? <>&ldquo;{query.trim()}&rdquo;</> : 'these filters'}. Try another word, or clear the filters to see everything.</p><button type="button" onClick={() => { setQuery(''); setCategory('all'); setPage(1); }} className="btn-secondary mt-7 rounded-full px-7">Clear filters</button></div>
      : <motion.ul layout={!reduce} className={`mt-6 grid ${grid}`}>
          <AnimatePresence mode="popLayout" initial={false}>
            {visible.map((product, index) => (
              <motion.li
                key={product.id || product.slug}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.3, ease: [0.2, 0.7, 0.1, 1] }}
              >
                <ProductCard product={product} priority={index < 3} sizes={dense ? '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw' : '(max-width: 1024px) 50vw, 33vw'} onSelect={() => track({ type: 'click', payload: { product_id: product.id, slug: product.slug, position: (page - 1) * pageSize + index } })} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>}

    {filtered.length > pageSize && <nav aria-label="Product pages" className="mt-16 flex items-center justify-center gap-3">
      <button type="button" disabled={page === 1} onClick={() => goTo(Math.max(1, page - 1))} className="btn-secondary rounded-full px-6 py-2.5">Previous</button>
      <span className="min-w-28 text-center text-sm tabular-nums text-muted-ink">Page {page} of {pageCount}</span>
      <button type="button" disabled={page === pageCount} onClick={() => goTo(Math.min(pageCount, page + 1))} className="btn-secondary rounded-full px-6 py-2.5">Next</button>
    </nav>}
    {nextCursor && <div className="mt-10 text-center">{moreError && <p role="alert" className="mb-3 text-sm text-madder">We could not load more products. Please try again.</p>}<button type="button" disabled={loadingMore} onClick={loadMore} className="btn-secondary rounded-full px-7">{loadingMore ? 'Loading…' : 'Load more products'}</button></div>}
  </div>;
}
