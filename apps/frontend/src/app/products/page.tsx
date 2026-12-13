import Link from 'next/link';
import { ProductBrowser } from '@/components/product/ProductBrowser';
import { CatalogCategory, CatalogSort } from '@/lib/catalog';
import { CATEGORY_LABELS, isProductCategory } from '@/lib/categories';
import { PriceBand, isPriceBand } from '@/lib/shop';
import { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Shop shawls and stoles', description: 'Search, filter and browse available shawls and stoles.', alternates: absoluteUrl('/products') ? { canonical: absoluteUrl('/products')! } : undefined };

type Params = { category?: string; q?: string; colour?: string; price?: string; sort?: string };
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const initialCategory: CatalogCategory = isProductCategory(params.category) ? params.category : 'all';
  const price: PriceBand | null = isPriceBand(params.price) ? params.price : null;
  const sort: CatalogSort = 'newest'; // every entry point (including New arrivals) lists newest first
  const title = initialCategory === 'all' ? 'All products' : CATEGORY_LABELS[initialCategory];

  return <main id="main-content" className="mx-auto max-w-[1280px] px-5 pb-8 pt-5 sm:px-8">
    <nav aria-label="Breadcrumb" className="text-sm text-ink-soft"><Link href="/" className="hover:underline">Home</Link> <span aria-hidden="true">/</span> <span aria-current="page" className="font-semibold text-forest">{title}</span></nav>
    <h1 className="mt-3 text-4xl sm:text-5xl">{title}</h1>
    <div className="mt-8">
      <ProductBrowser key={JSON.stringify([initialCategory, one(params.q), one(params.colour), price, sort])} initialCategory={initialCategory} initialQuery={one(params.q)} initialColour={one(params.colour)} initialPrice={price} initialSort={sort} />
    </div>
  </main>;
}
