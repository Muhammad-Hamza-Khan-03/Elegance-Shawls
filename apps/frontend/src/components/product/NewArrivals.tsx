'use client';

import { useState } from 'react';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@/lib/categories';
import { CatalogCategory } from '@/lib/catalog';
import { Product } from '@/types/types';
import { ProductCard } from './ProductCard';

export function NewArrivals({ products }: { products: Product[] }) {
  const [category, setCategory] = useState<CatalogCategory>('all');
  const shown = products.filter((product) => category === 'all' || product.category === category).slice(0, 4);
  const tabs: [CatalogCategory, string][] = [['all', 'All'], ...PRODUCT_CATEGORIES.map((key): [CatalogCategory, string] => [key, CATEGORY_LABELS[key]])];
  return (
    <section aria-labelledby="new-heading" className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="new-heading" className="text-3xl">New arrivals</h2>
        <div role="group" aria-label="Filter new arrivals" className="flex rounded-lg bg-mist p-1">
          {tabs.map(([key, label]) => <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)} className={`min-h-11 rounded-md px-4 text-sm font-semibold ${category === key ? 'bg-white shadow-sm' : 'text-ink-soft hover:text-forest'}`}>{label}</button>)}
        </div>
      </div>
      {shown.length ? <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">{shown.map((product, index) => <ProductCard key={product.id || product.slug} product={product} priority={index < 2} sizes="(max-width: 1024px) 50vw, 25vw" />)}</div>
        : <p className="mt-6 rounded-2xl bg-mist p-8 text-center text-ink-soft">Nothing new in this category yet.</p>}
    </section>
  );
}
