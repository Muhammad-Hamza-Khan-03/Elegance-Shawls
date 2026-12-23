import { notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { ProductExperience } from '@/components/product/ProductExperience';
import { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';
import { markdownToPlainText } from '@/lib/markdown';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  // A transient failure must not become a cacheable noindex "not found"; the page render shows the retry state.
  const product = await api.getProductBySlug(slug).catch(() => null);
  if (product === null) return { title: 'Product temporarily unavailable' };
  if (!product || product.status !== 'active') return { title: 'Product not found', robots: { index: false, follow: false } };
  const plain = markdownToPlainText(product.description || '');
  const description = plain.slice(0, 160) || `View ${product.name}, available options and stock.`;
  const canonical = absoluteUrl(`/product/${product.slug}`);
  return {
    title: product.name,
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: { type: 'website', title: product.name, description, url: canonical || undefined, images: product.images.map((url) => ({ url, alt: product.name })) },
    twitter: { card: 'summary_large_image', title: product.name, description, images: product.images.slice(0, 1) },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await api.getProductBySlug(slug);

  if (!product || product.status !== 'active') {
    notFound();
  }

  const related = (await api.getProductPage().catch(() => ({ items: [] }))).items
    .filter((item) => item.category === product.category && item.slug !== product.slug)
    .slice(0, 4);

  const productUrl = absoluteUrl(`/product/${product.slug}`);
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: markdownToPlainText(product.description || '') || undefined,
    image: product.images,
    sku: product.itemNumber ? String(product.itemNumber) : undefined,
    category: product.category,
    brand: { '@type': 'Brand', name: 'Elegance Shawls' },
    offers: {
      '@type': 'Offer',
      priceCurrency: product.currency,
      price: product.price,
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: productUrl || undefined,
    },
  };

  const similar = await api.getSimilarProducts(product.slug).catch(() => []);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
    <ProductExperience product={product} siteUrl={process.env.NEXT_PUBLIC_SITE_URL || ''} whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ''} related={similar.length ? similar : related} />
  </>;
}
