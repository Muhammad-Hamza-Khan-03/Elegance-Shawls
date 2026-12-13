import Image from 'next/image';
import Link from 'next/link';
import { CATEGORY_LABELS } from '@/lib/categories';
import { formatCurrency } from '@/lib/whatsapp';
import { Product } from '@/types/types';

// Common colour names mapped to a swatch for the dots on a card. Unknown names fall back to a neutral dot.
const SWATCH: Record<string, string> = {
  black: '#26262c', white: '#f7f5ef', ivory: '#ece6d8', cream: '#efe4cc', beige: '#cdbaa0', camel: '#b48a5a', brown: '#6f4e37',
  grey: '#8a8a8f', gray: '#8a8a8f', navy: '#1f2a55', blue: '#3a5a9a', teal: '#2f6b6b', green: '#5a6a3a', olive: '#5a5f36',
  maroon: '#7e2430', red: '#a8323a', rust: '#a24f2a', mustard: '#c48a2c', yellow: '#d8b440', pink: '#c98a8a', rose: '#c98a8a',
  purple: '#5c3a6a', plum: '#5a2c48', orange: '#d07a2c', gold: '#c9a24a', silver: '#b9b9bd',
};
const swatchFor = (colour: string) => SWATCH[colour.trim().toLowerCase().split(/\s+/).pop() || ''] || '#cfc9bc';

export function ProductCard({ product, priority = false, sizes, onSelect }: { product: Product; priority?: boolean; sizes: string; onSelect?: () => void }) {
  const second = product.images.find((image) => image !== product.images[0]) || product.variants.find((variant) => variant.image_url && variant.image_url !== product.images[0])?.image_url;
  const colours = [...new Set(product.variants.map((variant) => variant.color).filter(Boolean))];
  const soldOut = product.stock <= 0;
  const fewLeft = !soldOut && product.stock <= 3;

  return (
    <Link href={`/product/${product.slug}`} onClick={onSelect} className="group block rounded-2xl focus-visible:outline-offset-4">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-fold">
        <Image
          src={product.images[0]}
          alt={product.name}
          fill
          priority={priority}
          sizes={sizes}
          className={`object-cover transition-[transform,opacity] duration-700 ease-out group-hover:scale-[1.04] ${second ? 'group-hover:opacity-0' : ''} ${soldOut ? 'grayscale-[40%]' : ''}`}
        />
        {second ? <Image src={second} alt="" fill sizes={sizes} className="scale-[1.04] object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100" /> : null}
        {soldOut ? <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-3 py-1 text-xs font-semibold text-madder backdrop-blur">Sold out</span>
          : fewLeft ? <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">Only {product.stock} left</span> : null}
        <span aria-hidden="true" className="absolute bottom-3 right-3 translate-y-2 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white opacity-0 shadow-lg transition-[opacity,transform] duration-300 group-hover:translate-y-0 group-hover:opacity-100">View</span>
        {colours.length > 1 ? (
          <span aria-hidden="true" className="absolute bottom-3 left-3 flex -space-x-1.5 rounded-full bg-paper/90 p-1.5 backdrop-blur">
            {colours.slice(0, 5).map((colour) => <span key={colour} className="size-4 rounded-full ring-2 ring-paper" style={{ background: swatchFor(colour) }} />)}
          </span>
        ) : null}
      </div>
      <div className="mt-3.5 flex flex-col gap-1 px-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h3 className={`line-clamp-2 text-[16px] font-semibold leading-snug decoration-madder decoration-1 underline-offset-4 group-hover:underline ${soldOut ? 'text-muted-ink' : 'text-ink'}`}>{product.name}</h3>
          <p className="mt-1 text-sm text-muted-ink">
            {CATEGORY_LABELS[product.category] ?? product.category}
            {colours.length > 1 ? `, ${colours.length} colours` : colours[0] ? `, ${colours[0]}` : ''}
          </p>
        </div>
        <p className={`text-[15px] font-semibold tabular-nums sm:shrink-0 sm:text-[16px] ${soldOut ? 'text-muted-ink' : 'text-ink'}`}>{formatCurrency(product.price, product.currency)}</p>
      </div>
    </Link>
  );
}
