'use client';

import { MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, ChevronDown, MessageCircle, Minus, PackageCheck, Plus, ShoppingBag, Truck } from 'lucide-react';
import { Product } from '@/types/types';
import { useCart } from '@/components/cart/CartProvider';
import { api } from '@/lib/api';
import { dedupeImages } from '@/lib/images';
import { firstParagraph } from '@/lib/markdown';
import { MarkdownText } from '@/components/common/MarkdownText';
import { CATEGORY_LABELS } from '@/lib/categories';
import { CART_VERIFICATION_TTL_MS } from '@/lib/cart';
import { installFlushOnHide, track } from '@/lib/tracker';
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
}

export const getInitialVariant = (product: Product) =>
  product.variants.find((variant) => variant.stock > 0) || product.variants[0];

export const clampQuantity = (value: number, stock: number) =>
  Math.max(1, Math.min(stock || 1, Number(value) || 1));

export function ProductExperience({ product, siteUrl, whatsappNumber }: ProductExperienceProps) {
  const { items, addItem, setItemQuantity } = useCart();
  const firstAvailable = getInitialVariant(product);
  const [selectedId, setSelectedId] = useState(firstAvailable?.id || product.variants[0]?.id || '');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(firstAvailable?.image_url || product.images[0] || '');
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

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

  const categoryLabel = CATEGORY_LABELS[product.category] ?? product.category;
  const details = [
    ['Material', product.material],
    ['Sizing', product.sizing],
    ['Weight', product.weight],
    ['Item number', product.itemNumber],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '') as [string, string | number][];
  const unitPrice = selected?.price ?? product.price;
  const lowStock = selected && selected.stock > 0 && selected.stock <= 3;

  return (
    <main id="main-content" className="min-h-screen px-5 pb-32 pt-8 sm:px-8 md:pb-16">
      <nav aria-label="Breadcrumb" className="mx-auto max-w-[76rem] text-sm text-muted-ink">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true" className="mx-2">/</span>
        <Link href={`/products?category=${product.category}`} className="hover:text-ink">{categoryLabel}</Link>
        <span aria-hidden="true" className="mx-2">/</span>
        <span aria-current="page" className="text-ink">{product.name}</span>
      </nav>

      <section className="mx-auto mt-6 grid max-w-[76rem] gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-7">
          <div className="flex flex-col-reverse gap-3 md:flex-row">
            {gallery.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1 md:w-20 md:shrink-0 md:flex-col md:overflow-visible md:pb-0" aria-label="Product images">
                {gallery.slice(0, 8).map((image, index) => (
                  <button key={image} type="button" onClick={() => setActiveImage(image)} aria-label={`View product image ${index + 1}`} aria-pressed={activeImage === image} className={`relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl bg-fold transition-opacity md:w-full ${activeImage === image ? 'ring-2 ring-ink ring-offset-2 ring-offset-cotton' : 'opacity-60 hover:opacity-100'}`}>
                    <Image src={image} alt="" fill sizes="80px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div
              className="relative aspect-[4/5] flex-1 cursor-zoom-in overflow-hidden rounded-[1.75rem] bg-fold"
              onMouseMove={(event) => { const box = event.currentTarget.getBoundingClientRect(); setZoom({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 }); }}
              onMouseLeave={() => setZoom(null)}
            >
              <Image
                key={activeImage}
                src={activeImage}
                alt={`${product.name}${selected ? ` in ${selected.color}` : ''}`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover transition-transform duration-300 ease-out motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
                style={zoom ? { transform: 'scale(1.6)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              />
              {selected?.stock && selected.stock <= 3 ? <span className="absolute left-4 top-4 rounded-full bg-paper/95 px-3 py-1.5 text-xs font-semibold text-ink backdrop-blur">Only {selected.stock} left</span> : null}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-32 lg:self-start">
          <Link href={`/products?category=${product.category}`} className="text-sm font-medium text-madder hover:underline">{categoryLabel}</Link>
          <h1 className="mt-2 font-heading text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.05] tracking-[-0.02em] text-ink">{product.name}</h1>
          <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <p className="text-2xl font-semibold tabular-nums text-ink">{formatCurrency(unitPrice, product.currency)}</p>
            <p className={`inline-flex items-center gap-2 text-sm font-medium ${selected?.stock ? 'text-leaf' : 'text-madder'}`} aria-live="polite">
              <span aria-hidden="true" className={`size-2 rounded-full ${selected?.stock ? 'bg-leaf' : 'bg-madder'}`} />
              {selected?.stock ? `${selected.stock} available` : 'Out of stock'}
              {lowStock ? <span className="font-normal text-muted-ink">(only a few left)</span> : null}
            </p>
          </div>

          {teaser && (
            <div className="mt-6">
              <p className="line-clamp-4 text-[16px] leading-7 text-muted-ink">{teaser}</p>
              <a href="#product-details" className="link-quiet mt-2 inline-block text-sm">Read the full description</a>
            </div>
          )}

          <fieldset className="mt-8">
            <legend className="text-[15px] font-semibold text-ink">Colour and size{selected ? <span className="font-normal text-muted-ink">: {selected.color}, {selected.size}</span> : null}</legend>
            <div role="radiogroup" aria-label="Available product options" className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {product.variants.map((variant) => {
                const checked = selectedId === variant.id;
                return (
                  <button key={variant.id} type="button" role="radio" aria-checked={checked} disabled={variant.stock < 1} onClick={() => selectVariant(variant.id)} className={`group relative flex items-center gap-3 rounded-2xl border bg-paper p-2.5 pr-3.5 text-left text-sm transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'border-ink shadow-[0_0_0_1px_var(--color-ink)]' : 'border-line hover:border-muted-ink/60'}`}>
                    {variant.image_url ? (
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-fold"><Image src={variant.image_url} alt="" fill sizes="44px" className="object-cover" /></span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{variant.color}</span>
                      <span className={`block text-xs ${variant.stock > 0 ? 'text-muted-ink' : 'text-madder line-through decoration-madder/50'}`}>{variant.size} · {variant.stock > 0 ? `${variant.stock} available` : 'Out of stock'}</span>
                    </span>
                    {checked ? <Check aria-hidden="true" className="size-4 shrink-0 text-ink" /> : null}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <label htmlFor="quantity" className="block text-[15px] font-semibold text-ink">Quantity</label>
              <div className="stepper mt-2 rounded-full [&_button]:rounded-full">
                <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1}><Minus className="size-4" /></button>
                <input id="quantity" type="number" min={1} max={selected?.stock || 1} value={quantity} onChange={(event) => setQuantity(clampQuantity(Number(event.target.value), selected?.stock || 0))} inputMode="numeric" />
                <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(selected?.stock || 1, value + 1))} disabled={!selected || quantity >= selected.stock}><Plus className="size-4" /></button>
              </div>
            </div>
            <p className="text-right text-sm text-muted-ink">Total<span className="block text-xl font-semibold tabular-nums text-ink">{formatCurrency(unitPrice * quantity, product.currency)}</span></p>
          </div>

          <div className="mt-7 grid gap-3">
            {whatsappUrl ? (
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={handleOrderClick} className="btn-primary w-full rounded-full py-4 text-base">
                <MessageCircle className="size-[19px]" aria-hidden="true" strokeWidth={1.9} />
                Order on WhatsApp
              </a>
            ) : (
              <button type="button" disabled className="btn-primary w-full rounded-full py-4">Order unavailable</button>
            )}
            <button type="button" onClick={handleAddToCart} disabled={!selected || selected.stock < 1} className="btn-secondary w-full rounded-full py-4 text-base">
              <ShoppingBag className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
              {cartLine ? 'Update cart item' : 'Add to cart'}
            </button>
          </div>

          {(configurationError || orderError) && <p role="alert" className="mt-4 rounded-md bg-madder-soft px-4 py-3 text-sm text-madder">{configurationError || orderError}</p>}
          {cartLine && <p className="mt-4 text-sm leading-6 text-muted-ink">This option is already in your cart. <Link href="/cart" className="link-quiet">Open your cart</Link> to change quantities across products.</p>}
          <ul className="mt-5 grid gap-2 text-sm text-ink sm:grid-cols-2">
            <li className="flex items-center gap-2.5 rounded-2xl bg-paper px-4 py-3"><PackageCheck className="size-[18px] shrink-0 text-madder" aria-hidden="true" />Stock checked before you pay</li>
            <li className="flex items-center gap-2.5 rounded-2xl bg-paper px-4 py-3"><Truck className="size-[18px] shrink-0 text-madder" aria-hidden="true" />Delivery confirmed for your city</li>
          </ul>

          <div className="mt-7 divide-y divide-line border-y border-line">
            {details.length > 0 && (
              <details open className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">Details<ChevronDown className="size-[18px] text-muted-ink transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <dl className="space-y-2.5 pb-5 text-[15px]">
                  {details.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-6">
                      <dt className="text-muted-ink">{label}</dt>
                      <dd className="text-right font-medium text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">How ordering works<ChevronDown className="size-[18px] text-muted-ink transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
              <p className="pb-5 text-[15px] leading-7 text-muted-ink">WhatsApp opens with your chosen product, colour and quantity filled in. Press send, and we reply to confirm availability, delivery and payment before your order is final.</p>
            </details>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">Delivery and returns<ChevronDown className="size-[18px] text-muted-ink transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
              <p className="pb-5 text-[15px] leading-7 text-muted-ink">Delivery cost and timing are confirmed for your location before you proceed. For a return, message us in your order conversation first. <Link href="/delivery" className="link-quiet">Delivery</Link> and <Link href="/returns" className="link-quiet">returns</Link> have the details.</p>
            </details>
          </div>
        </div>
      </section>

      {product.description && (
        <section id="product-details" aria-labelledby="product-details-heading" className="mx-auto mt-20 max-w-[76rem] scroll-mt-32 border-t border-ink/20 pt-12">
          <div className="grid gap-8 lg:grid-cols-12">
            <h2 id="product-details-heading" className="font-heading text-3xl text-ink lg:col-span-4">About this product</h2>
            <MarkdownText text={product.description} size="md" className="max-w-[68ch] lg:col-span-8 [&_h4:first-child]:pt-0" />
          </div>
        </section>
      )}

      {whatsappUrl && (
        <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-4 rounded-full border border-white/70 bg-cotton/90 py-2 pl-5 pr-2 shadow-[0_16px_40px_-16px_rgba(31,42,85,0.5)] backdrop-blur-xl md:hidden">
          <p className="min-w-0 flex-1 text-sm text-muted-ink">
            <span className="block truncate font-medium text-ink">{selected ? `${selected.color}, ${quantity} ×` : product.name}</span>
            <span className="font-semibold tabular-nums text-ink">{formatCurrency(unitPrice * quantity, product.currency)}</span>
          </p>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={handleOrderClick} className="btn-primary rounded-full px-5 py-3">
            <MessageCircle className="size-[18px]" aria-hidden="true" strokeWidth={1.9} />
            Order on WhatsApp
          </a>
        </div>
      )}
    </main>
  );
}
