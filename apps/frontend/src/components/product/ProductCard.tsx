import Image from 'next/image';
import Link from 'next/link';
import { formatCurrency } from '@/lib/whatsapp';
import { isNew, productColours, swatchFor } from '@/lib/shop';
import { Product } from '@/types/types';

export function ProductCard({ product, priority = false, sizes, onClick }: { product: Product; priority?: boolean; sizes: string; onClick?: () => void }) {
  const soldOut = product.stock <= 0;
  const colours = productColours(product);
  const stock = soldOut ? { text: 'Sold out', cls: 'text-ruby' } : product.stock <= 3 ? { text: `Only ${product.stock} left`, cls: 'text-amber-dot' } : { text: 'In stock', cls: 'text-leaf' };
  return (
    <Link href={`/product/${product.slug}`} onClick={onClick} className="group block rounded-2xl">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-mist">
        <Image src={product.images[0]} alt={product.name} fill priority={priority} sizes={sizes} className={`object-cover transition duration-300 group-hover:scale-[1.03] ${soldOut ? 'opacity-60' : ''}`} />
        {soldOut ? <span className="absolute left-3 top-3 rounded-md bg-white px-2.5 py-1 text-xs font-bold text-ruby">Sold out</span>
          : isNew(product) && <span className="absolute left-3 top-3 rounded-md bg-gold px-2.5 py-1 text-xs font-bold text-forest">New</span>}
      </div>
      {colours.length > 0 && <div className="mt-3 flex gap-1.5" aria-hidden="true">{colours.slice(0, 5).map((colour) => <span key={colour} title={colour} className="h-3 w-3 rounded-full border border-black/10" style={{ background: swatchFor(colour) }} />)}</div>}
      <h3 className={`mt-2 font-semibold leading-snug group-hover:underline ${soldOut ? 'text-ink-soft' : ''}`}>{product.name}</h3>
      <p className="mt-0.5 flex justify-between gap-3 text-sm">
        <span className={`font-semibold ${soldOut ? 'text-ink-soft' : ''}`}>{formatCurrency(product.price, product.currency)}</span>
        <span className={`font-medium ${stock.cls}`}>{stock.text}</span>
      </p>
    </Link>
  );
}
