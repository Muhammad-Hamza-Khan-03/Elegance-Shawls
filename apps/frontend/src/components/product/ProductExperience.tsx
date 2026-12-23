'use client';

import { MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, ChevronDown, MessageCircle, Minus, Plus, RotateCcw, Truck } from 'lucide-react';
import { CATEGORY_LABELS } from '@/lib/categories';
import { isNew, swatchFor } from '@/lib/shop';
import { ProductCard } from './ProductCard';
import { Product } from '@/types/types';
import { useCart } from '@/components/cart/CartProvider';
import { api } from '@/lib/api';
import { dedupeImages } from '@/lib/images';
import { firstParagraph } from '@/lib/markdown';
import { MarkdownText } from '@/components/common/MarkdownText';
import { CART_VERIFICATION_TTL_MS } from '@/lib/cart';
import { installFlushOnHide, track } from '@/lib/tracker';
import { WishlistButton } from '@/components/product/WishlistButton';
import { toast } from 'sonner';
import {
  buildSingleProductMessage,
  buildWhatsAppUrl,
  formatCurrency,
  validateSingleProductOrder,
} from '@/lib/whatsapp';

interface ProductExperienceProps {
  product: Product;
  siteUrl: string;
  whatsappNumber: string;
  related?: Product[];
}

export const getInitialVariant = (product: Product) =>
  product.variants.find((variant) => variant.stock > 0) || product.variants[0];

export const clampQuantity = (value: number, stock: number) =>
  Math.max(1, Math.min(stock || 1, Number(value) || 1));

export function ProductExperience({ product, siteUrl, whatsappNumber, related = [] }: ProductExperienceProps) {
  const { items, addItem, setItemQuantity } = useCart();
  const firstAvailable = getInitialVariant(product);
  const [selectedId, setSelectedId] = useState(firstAvailable?.id || product.variants[0]?.id || '');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(firstAvailable?.image_url || product.images[0] || '');

  useEffect(() => {
    track({ type: 'view', payload: { product_id: product.id, slug: product.slug } });
    return installFlushOnHide();
  }, [product.id, product.slug]);

  const selected = product.variants.find((variant) => variant.id === selectedId);
  const cartLine = items.find((item) => item.productId === product.id && item.variantId === selected?.id);

  const selectVariant = (variantId: string) => {
    const variant = product.variants.find((item) => item.id === variantId);
    setSelectedId(variantId);
    setQuantity(1);
    setActiveImage(variant?.image_url || product.images[0] || '');
  };

  const productUrl = siteUrl ? `${siteUrl.replace(/\/$/, '')}/product/${product.slug}` : '';
  const configurationError = !siteUrl
    ? 'Online ordering is temporarily unavailable because the storefront URL is not configured.'
    : !/^\d{10,15}$/.test(whatsappNumber.replace(/\D/g, ''))
      ? 'Online ordering is temporarily unavailable because WhatsApp is not configured.'
      : null;
  const orderError = selected
    ? validateSingleProductOrder({ variant: selected, quantity, productUrl })
    : 'No product option is available.';

  // The page may have been open for a while: re-check the published product
  // before handing off, and reload from the server if anything changed.
  const verifiedAtRef = useRef(0);
  useEffect(() => {
    verifiedAtRef.current = Date.now();
  }, [product]);

  const handleOrderClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    track({ type: 'click', payload: { target: 'whatsapp_order', product_id: product.id } });
    if (Date.now() - verifiedAtRef.current <= CART_VERIFICATION_TTL_MS) return;
    event.preventDefault();
    try {
      const current = await api.getPublishedProduct(product.slug);
      const variant = current?.variants.find((entry) => entry.id === selected?.id);
      if (!current || !selected || !variant || current.id !== product.id || current.currency !== product.currency
        || variant.price !== selected.price || variant.stock < quantity) {
        toast.error('This product has changed. Review the updated details before ordering.');
        window.location.reload();
        return;
      }
      verifiedAtRef.current = Date.now();
      toast.success('Availability confirmed. Tap "Order on WhatsApp" again to continue.');
    } catch {
      toast.error('We could not confirm current availability. Please try again.');
    }
  };

  const handleAddToCart = () => {
    if (!selected) return;
    if (cartLine) {
      setItemQuantity(cartLine.lineId, quantity);
      toast.success(`${product.name} updated in cart.`);
      return;
    }

    addItem(product, selected, quantity);
    toast.success(`${product.name} added to cart.`);
  };

  const whatsappUrl = useMemo(() => {
    if (!selected || configurationError || orderError) return null;
    try {
      return buildWhatsAppUrl(
        buildSingleProductMessage(product, { variant: selected, quantity, productUrl }),
        whatsappNumber,
      );
    } catch {
      return null;
    }
  }, [configurationError, orderError, product, productUrl, quantity, selected, whatsappNumber]);

  const gallery = dedupeImages([
    activeImage,
    ...product.images,
    ...product.variants.map((variant) => variant.image_url).filter(Boolean),
  ].filter(Boolean) as string[]);
  const teaser = product.description ? firstParagraph(product.description) : '';

  const kind = CATEGORY_LABELS[product.category] ?? product.category;
  const stock = selected?.stock ?? 0;
  const stockLine = stock < 1 ? { dot: 'bg-ruby', text: 'text-ruby', label: 'Out of stock' }
    : stock <= 3 ? { dot: 'bg-amber-dot', text: 'text-amber-dot', label: `${stock} available, only a few left` }
    : { dot: 'bg-leaf', text: 'text-leaf', label: `${stock} available` };
  const details: [string, string | undefined][] = [['Material', product.material], ['Size', product.sizing], ['Weight', product.weight], ['Item number', product.itemNumber]].map(([label, value]) => [label as string, value ? String(value) : undefined]);
  const total = formatCurrency((selected?.price || product.price) * quantity, product.currency);
  const gold = 'inline-flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-gold px-8 text-base font-bold text-forest hover:brightness-95';
  const accordion = 'group border-b border-line py-4';
  const summary = 'flex min-h-11 cursor-pointer list-none items-center justify-between font-bold [&::-webkit-details-marker]:hidden';

  return (
    <main id="main-content" className="mx-auto max-w-[1280px] px-5 pb-28 pt-5 sm:px-8 md:pb-12">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/" className="hover:underline">Home</Link> <span aria-hidden="true">/</span> <Link href={`/products?category=${product.category}`} className="hover:underline">{kind}</Link> <span aria-hidden="true">/</span> <span aria-current="page" className="font-semibold text-forest">{product.name}</span>
      </nav>
      <section className="mt-5 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-mist">
            <Image src={activeImage} alt={`${product.name}${selected ? ` in ${selected.color}` : ''}`} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
            {isNew(product) && <span className="absolute left-4 top-4 rounded-md bg-gold px-2.5 py-1 text-xs font-bold text-forest">New</span>}
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-3" role="group" aria-label="Product images">
              {gallery.slice(0, 4).map((image, index) => (
                <button key={image} type="button" onClick={() => setActiveImage(image)} aria-label={`View product image ${index + 1}`} aria-pressed={activeImage === image} className={`relative aspect-square overflow-hidden rounded-xl bg-mist ${activeImage === image ? 'ring-2 ring-forest ring-offset-2' : ''}`}>
                  <Image src={image} alt="" fill sizes="120px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <Link href={`/products?category=${product.category}`} className="text-sm font-bold hover:underline">{kind}</Link>
          <h1 className="mt-1 text-4xl leading-tight">{product.name}</h1>
          {product.itemNumber && <p className="mt-1 text-sm text-ink-soft">Item {product.itemNumber}</p>}
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-3xl font-bold">{formatCurrency(selected?.price ?? product.price, product.currency)}</span>
            <span className={`inline-flex items-center gap-2 text-sm font-semibold ${stockLine.text}`} aria-live="polite"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${stockLine.dot}`} />{stockLine.label}</span>
          </p>
          {teaser && <div className="mt-4"><p className="line-clamp-3 leading-7 text-ink-soft">{teaser}</p><a href="#product-details" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">Read the full description</a></div>}

          <fieldset className="mt-6">
            <legend className="mb-3 text-sm"><span className="font-bold">Colour:</span> <span className="text-ink-soft">{selected ? `${selected.color}, ${selected.size}` : ''}</span></legend>
            <div role="radiogroup" aria-label="Available product options" className="flex flex-wrap gap-2">
              {product.variants.map((variant) => (
                <button key={variant.id} type="button" role="radio" aria-checked={selectedId === variant.id} disabled={variant.stock < 1} onClick={() => selectVariant(variant.id)} title={variant.stock > 0 ? `${variant.stock} available` : 'Out of stock'} className={`inline-flex min-h-11 items-center gap-2 rounded-full border bg-white py-1.5 pl-2 pr-4 text-sm font-semibold transition ${selectedId === variant.id ? 'border-2 border-forest' : 'border-line hover:border-forest'} disabled:cursor-not-allowed disabled:text-ink-soft disabled:line-through disabled:opacity-60`}>
                  <span aria-hidden="true" className="h-6 w-6 rounded-full border border-black/10" style={{ background: swatchFor(variant.color) }} />
                  {variant.color}
                  <span className="sr-only">, {variant.size}, {variant.stock > 0 ? `${variant.stock} available` : 'out of stock'}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-6 flex items-end gap-3">
            <div>
              <label htmlFor="quantity" className="sr-only">Quantity</label>
              <div className="flex items-center rounded-lg border border-input bg-white">
                <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1} className="flex h-14 w-12 items-center justify-center disabled:opacity-35"><Minus className="h-4 w-4" aria-hidden="true" /></button>
                <input id="quantity" type="number" min={1} max={selected?.stock || 1} value={quantity} onChange={(event) => setQuantity(clampQuantity(Number(event.target.value), selected?.stock || 0))} inputMode="numeric" className="h-14 w-12 bg-transparent text-center font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(selected?.stock || 1, value + 1))} disabled={!selected || quantity >= selected.stock} className="flex h-14 w-12 items-center justify-center disabled:opacity-35"><Plus className="h-4 w-4" aria-hidden="true" /></button>
              </div>
            </div>
            <button type="button" onClick={handleAddToCart} className="h-14 flex-1 rounded-lg border border-forest bg-white px-6 text-base font-bold text-forest hover:bg-mist">{cartLine ? 'Update cart item' : 'Add to cart'}</button>
          </div>
          <p className="mt-2 text-sm text-ink-soft">Order total <strong className="text-forest">{total}</strong></p>

          <div className="mt-4">
            {whatsappUrl ? (
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={handleOrderClick} className={gold}><MessageCircle className="h-5 w-5" aria-hidden="true" />Order on WhatsApp</a>
            ) : (
              <button type="button" disabled className={`${gold} cursor-not-allowed bg-line text-ink-soft hover:brightness-100`}>Order unavailable</button>
            )}
          </div>
          <WishlistButton slug={product.slug} />
          {(configurationError || orderError) && <p role="alert" className="mt-3 text-sm font-semibold text-ruby">{configurationError || orderError}</p>}
          {cartLine && <p className="mt-3 text-sm text-ink-soft">This variant is already in your cart. Use the cart page to adjust quantity across products.</p>}

          <ul className="mt-5 space-y-3 rounded-xl bg-mist p-5 text-sm leading-6">
            <li className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><strong>Nothing to pay here.</strong> WhatsApp opens with this product filled in; we confirm stock first.</span></li>
            <li className="flex gap-3"><Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><strong>Delivery in Pakistan.</strong> Cost and timing confirmed for your city. <Link href="/delivery" className="underline underline-offset-2">Delivery details</Link></span></li>
            <li className="flex gap-3"><RotateCcw className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><strong>Returns.</strong> Message us in your order conversation first. <Link href="/returns" className="underline underline-offset-2">Returns policy</Link></span></li>
          </ul>

          <div className="mt-6 border-t border-line">
            {product.description && (
              <details id="product-details" open className={accordion}>
                <summary className={summary}>About this product<ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden="true" /></summary>
                <MarkdownText text={product.description} size="md" className="mt-3 max-w-prose [&_h4:first-child]:pt-0" />
              </details>
            )}
            {details.some(([, value]) => value) && (
              <details className={accordion}>
                <summary className={summary}>Details<ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden="true" /></summary>
                <dl className="mt-3 text-sm">{details.filter(([, value]) => value).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-t border-line py-2.5 first:border-0"><dt className="text-ink-soft">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl>
              </details>
            )}
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-14">
          <h2 id="related-heading" className="text-3xl">You may also like</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {related.slice(0, 4).map((item) => <ProductCard key={item.id || item.slug} product={item} sizes="(max-width: 1024px) 50vw, 25vw" />)}
          </div>
        </section>
      )}

      {whatsappUrl && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white p-3 md:hidden">
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={handleOrderClick} className="flex h-14 items-center justify-between rounded-lg bg-gold px-5 text-base font-bold text-forest">
            <span>Order on WhatsApp</span><span>{total}</span>
          </a>
        </div>
      )}
    </main>
  );
}
