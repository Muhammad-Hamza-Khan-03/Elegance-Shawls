import Image from 'next/image';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@/lib/categories';
import { COLOURS, PRICE_BANDS } from '@/lib/shop';
import { NewArrivals } from '@/components/product/NewArrivals';
import { Product } from '@/types/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { alternates: absoluteUrl('/') ? { canonical: absoluteUrl('/')! } : undefined };

const wrap = 'mx-auto max-w-[1280px] px-5 sm:px-8';
const categoryNotes = { shawls: 'Warm, generous layers', stoles: 'Light, everyday wear', scarves: 'Smaller finishing pieces' } as const;
const steps = [
  ['Choose and add to cart', 'Pick a colour and quantity. Prices and stock are on every product.'],
  ['Send it on WhatsApp', 'Your cart becomes a message with an order reference.'],
  ['We confirm, then you pay', 'Stock, delivery cost and payment are confirmed with you first.'],
];
const priceTiles = [
  'bg-gold-soft text-forest', 'bg-sage text-forest', 'bg-forest text-white',
];

export default async function Home() {
  const products: Product[] = (await api.getProductPage().catch(() => ({ items: [] as Product[] }))).items;
  const newest = [...products].sort((a, b) => Date.parse(b.createdAt || '0') - Date.parse(a.createdAt || '0'));
  const photoFor = (category: string) => newest.find((product) => product.category === category)?.images[0];
  const hero = newest[0];
  const tiles = [
    ...PRODUCT_CATEGORIES.map((key) => ({ href: `/products?category=${key}`, name: CATEGORY_LABELS[key], note: categoryNotes[key], image: photoFor(key) })),
    { href: '/products?sort=newest', name: 'New arrivals', note: 'Added most recently', image: hero?.images[0] },
  ];

  return <main id="main-content">
    <section className={`${wrap} grid gap-4 pt-5 md:grid-cols-[0.85fr_1.15fr] md:pt-6`}>
      <div className="order-2 rounded-2xl bg-forest p-7 text-white sm:p-10 md:order-1">
        <span aria-hidden="true" className="flex items-center gap-2"><span className="h-px w-10 bg-gold" /><span className="h-2 w-2 rotate-45 bg-gold" /></span>
        <h1 className="mt-6 text-4xl leading-[1.05] sm:text-5xl">Warm layers in every colour</h1>
        <p className="mt-5 max-w-sm text-lg leading-8 text-white/85">Shawls, stoles and scarves with live stock and clear prices. Order on WhatsApp and we confirm everything before you pay.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/products?category=shawls" className="inline-flex h-12 items-center rounded-lg bg-gold px-6 text-sm font-bold text-forest hover:brightness-95">Shop shawls</Link>
          <Link href="/products" className="inline-flex h-12 items-center rounded-lg border border-gold/70 px-6 text-sm font-bold hover:bg-white/10">Browse everything</Link>
        </div>
        <div className="mt-8 hidden border-t border-white/15 pt-5 md:block">
          <p className="text-xs font-bold text-gold">Popular searches</p>
          <ul className="mt-3 flex flex-wrap gap-2">{['Black shawl', 'Maroon stole', 'Wool', 'Wedding'].map((term) => <li key={term}><Link href={`/products?q=${encodeURIComponent(term)}`} className="inline-flex min-h-11 items-center rounded-full bg-pine px-4 text-sm hover:bg-forest-soft">{term}</Link></li>)}</ul>
        </div>
      </div>
      <div className="relative order-1 min-h-64 overflow-hidden rounded-2xl bg-pine md:order-2 md:min-h-[26rem]">
        {hero && <Image src={hero.images[0]} alt={`${hero.name}, one of our newest pieces`} fill priority sizes="(max-width: 768px) 100vw, 60vw" className="object-cover" />}
      </div>
    </section>

    <section aria-labelledby="category-heading" className={`${wrap} mt-10`}>
      <div className="flex items-end justify-between"><h2 id="category-heading" className="text-3xl">Shop by category</h2><Link href="/products" className="min-h-11 content-center text-sm font-bold underline underline-offset-4">View all</Link></div>
      <ul className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {tiles.map((tile) => (
          <li key={tile.name}>
            <Link href={tile.href} className="group block rounded-2xl">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-mist">{tile.image && <Image src={tile.image} alt="" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition duration-300 group-hover:scale-[1.03]" />}</div>
              <p className="mt-3 font-bold group-hover:underline">{tile.name}</p>
              <p className="text-sm text-ink-soft">{tile.note}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>

    <section id="colour" aria-labelledby="colour-heading" className={`${wrap} mt-12 scroll-mt-40`}>
      <h2 id="colour-heading" className="text-3xl">Shop by colour</h2>
      <ul className="no-scrollbar mt-5 flex gap-4 overflow-x-auto pb-2">
        {COLOURS.map((colour) => (
          <li key={colour.name} className="shrink-0">
            <Link href={`/products?colour=${colour.name}`} className="flex w-16 flex-col items-center gap-2 text-sm font-semibold sm:w-20">
              <span aria-hidden="true" className="h-14 w-14 rounded-full border-2 border-white shadow-[0_0_0_1px_#dfe3df] sm:h-[60px] sm:w-[60px]" style={{ background: colour.hex }} />
              {colour.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>

    <NewArrivals products={newest} />

    <section aria-labelledby="price-heading" className={`${wrap} mt-6`}>
      <h2 id="price-heading" className="text-3xl">Shop by price</h2>
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {PRICE_BANDS.map((band, index) => (
          <li key={band.key}><Link href={`/products?price=${band.key}`} className={`block rounded-2xl p-6 hover:brightness-95 ${priceTiles[index]}`}>
            <span className="block text-xs">{index === 0 ? 'Under' : index === 1 ? 'From' : 'Over'}</span>
            <span className="mt-1 block text-2xl font-bold">{band.short}</span>
          </Link></li>
        ))}
      </ul>
    </section>

    <section id="how-ordering" aria-labelledby="how-heading" className={`${wrap} mt-12 scroll-mt-40`}>
      <div className="grid gap-8 rounded-2xl bg-mist p-7 sm:p-10 lg:grid-cols-[1fr_2.2fr]">
        <div><h2 id="how-heading" className="text-3xl">How ordering works</h2><p className="mt-3 max-w-xs text-ink-soft">No online payment. You talk to us directly before anything is final.</p></div>
        <ol className="grid gap-6 sm:grid-cols-3">
          {steps.map(([title, text], index) => (
            <li key={title}>
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">{index + 1}</span>
              <h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-sm leading-6 text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  </main>;
}
