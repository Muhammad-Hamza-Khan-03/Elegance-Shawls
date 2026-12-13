import Link from 'next/link';
import { ProductBrowser } from '@/components/product/ProductBrowser';
import { CatalogCategory } from '@/lib/catalog';
import { isProductCategory } from '@/lib/categories';
import { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Shop shawls and stoles', description: 'Search, filter and browse available shawls and stoles.', alternates: absoluteUrl('/products') ? { canonical: absoluteUrl('/products')! } : undefined };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const initialQuery = typeof q === 'string' ? q.slice(0, 80) : '';
  const initialCategory: CatalogCategory = isProductCategory(category) ? category : 'all';

  return <main id="main-content" className="min-h-screen px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
    <section className="mx-auto max-w-[76rem]">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-ink"><Link href="/" className="hover:text-ink">Home</Link><span aria-hidden="true" className="mx-2">/</span><span aria-current="page">Collection</span></nav>
      <div className="mb-8 mt-5 grid gap-5 lg:grid-cols-12 lg:items-end">
        <h1 className="font-heading text-[clamp(3rem,6.5vw,5.5rem)] leading-[0.95] tracking-[-0.03em] text-ink lg:col-span-8">Shop the collection</h1>
        <p className="max-w-sm text-[16px] leading-7 text-muted-ink lg:col-span-4 lg:justify-self-end">Choose a colour on any product page, then send your order to us on WhatsApp.</p>
      </div>
      <ProductBrowser key={`${initialCategory}:${initialQuery}`} initialCategory={initialCategory} initialQuery={initialQuery} />
    </section>
  </main>;
}
