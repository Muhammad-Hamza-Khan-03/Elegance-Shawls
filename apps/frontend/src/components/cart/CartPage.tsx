'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle, Minus, Plus, Trash2 } from 'lucide-react';
import { WovenSwatch } from '@/components/brand/WovenSwatch';
import { useCart } from '@/components/cart/CartProvider';
import { api } from '@/lib/api';
import { CART_VERIFICATION_TTL_MS, CartIssue, CartItem, buildCartCheckoutUrl, getCartSummary, reconcileCartItems } from '@/lib/cart';
import { StaleCartError, createEnquiry } from '@/lib/enquiry';
import { formatCurrency } from '@/lib/whatsapp';

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';

type Verification = { status: 'checking' | 'verified' | 'error'; at: number };

const cartKey = (items: CartItem[]) =>
  items.map((item) => `${item.lineId}:${item.quantity}:${item.variant.price}:${item.variant.stock}`).join('|');

// Checks the cart against the published catalogue whenever it changes. Handoff
// stays blocked until a check within the TTL succeeds and any changes it made
// have been acknowledged.
const useCartVerification = (items: CartItem[], hydrated: boolean, replaceItems: (items: CartItem[]) => void) => {
  const [verification, setVerification] = useState<Verification>({ status: 'checking', at: 0 });
  const [issues, setIssues] = useState<CartIssue[]>([]);
  const itemsRef = useRef(items);
  const requestRef = useRef(0);
  const key = cartKey(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const verify = useCallback(async () => {
    const current = itemsRef.current;
    if (!current.length) return;
    const request = ++requestRef.current;
    setVerification({ status: 'checking', at: 0 });
    try {
      const products = await api.getPublishedProducts(current.map((item) => item.product.slug));
      if (request !== requestRef.current) return;
      const result = reconcileCartItems(current, products);
      if (result.issues.length) {
        setIssues(result.issues);
        replaceItems(result.items);
      }
      setVerification({ status: 'verified', at: Date.now() });
    } catch {
      if (request === requestRef.current) setVerification({ status: 'error', at: 0 });
    }
  }, [replaceItems]);

  useEffect(() => {
    if (!hydrated || !key) return;
    const timer = window.setTimeout(() => void verify(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrated, key, verify]);

  return { verification, issues, verify, acknowledge: () => setIssues([]) };
};

export const CartPage = () => {
  const { items, hydrated, incrementItem, decrementItem, removeItem, clearCart, setItemQuantity, replaceItems } = useCart();
  const summary = getCartSummary(items);
  const { verification, issues, verify, acknowledge } = useCartVerification(items, hydrated, replaceItems);
  const [handoff, setHandoff] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  // The server validates the cart and issues the enquiry reference before the human wa.me handoff opens.
  const onCheckoutClick = async () => {
    if (Date.now() - verification.at > CART_VERIFICATION_TTL_MS) {
      void verify();
      return;
    }
    const tab = window.open('', '_blank'); // opened inside the click so popup blockers allow it
    if (tab) tab.opener = null;
    setHandoff({ busy: true, error: null });
    try {
      const reference = await createEnquiry(items);
      const url = buildCartCheckoutUrl(items, whatsappNumber, { siteUrl, reference });
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setHandoff({ busy: false, error: null });
    } catch (error) {
      tab?.close();
      const stale = error instanceof StaleCartError;
      if (stale) void verify();
      setHandoff({ busy: false, error: stale ? 'Prices or availability changed while you were checking out. Please review your cart and try again.' : error instanceof Error ? error.message : 'Something went wrong. Please try again.' });
    }
  };
  const checkoutUrl = hydrated && items.length > 0 ? (() => {
    try {
      return buildCartCheckoutUrl(items, whatsappNumber, { siteUrl });
    } catch {
      return null;
    }
  })() : null;

  const notice = 'rounded-2xl px-4 py-3 text-sm leading-6';

  return (
    <main id="main-content" className="min-h-screen px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
      <section className="mx-auto max-w-[76rem]">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-ink"><Link href="/products" className="hover:text-ink">Collection</Link><span aria-hidden="true" className="mx-2">/</span><span aria-current="page">Cart</span></nav>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-heading text-[clamp(3rem,6.5vw,5.5rem)] leading-[0.95] tracking-[-0.03em] text-ink">Your cart</h1>
          {hydrated && items.length > 0 ? <p className="text-[15px] text-muted-ink">{summary.itemCount} item{summary.itemCount === 1 ? '' : 's'}, {formatCurrency(summary.subtotal, summary.currency)}</p> : null}
        </div>

        {issues.length > 0 && (
          <div role="alert" className="mt-8 space-y-3 rounded-2xl border border-[#e2b65c] bg-[#fbf1dc] p-5 text-sm text-[#5c4210]">
            <p className="font-semibold">We updated your cart to match current stock and prices:</p>
            <ul className="list-disc space-y-1 pl-5">
              {issues.map((issue, index) => <li key={`${issue.lineId}-${index}`}>{issue.message}</li>)}
            </ul>
            <button type="button" className="btn-secondary w-full rounded-full border-[#c89a3e] bg-paper py-2.5 sm:w-auto" onClick={acknowledge}>
              {items.length ? 'Continue with updated cart' : 'Dismiss'}
            </button>
          </div>
        )}

        {!hydrated ? (
          <p role="status" className="py-20 text-center text-muted-ink">Loading your saved cart…</p>
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-md py-20 text-center">
            <WovenSwatch pattern="shawls" rows={8} thread={7} fringe={18} className="mx-auto h-24 w-40" />
            <h2 className="mt-8 font-heading text-3xl">Your cart is empty</h2>
            <p className="mt-3 leading-7 text-muted-ink">Add one or more pieces from the collection. They stay here, on this device, until you send your order.</p>
            <Link href="/products" className="btn-primary mt-7 rounded-full px-7">Browse products</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-14">
            <ul className="divide-y divide-line border-y border-line lg:col-span-7">
              {items.map((item) => (
                <li key={item.lineId} className="grid grid-cols-[6rem_1fr] gap-5 py-6 sm:grid-cols-[8rem_1fr]">
                  <Link href={`/product/${item.product.slug}`} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-fold">
                    <Image src={item.variant.image_url || item.product.images[0]} alt={item.product.name} fill sizes="128px" className="object-cover" />
                  </Link>
                  <article className="flex min-w-0 flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold leading-snug text-ink"><Link href={`/product/${item.product.slug}`} className="hover:underline hover:decoration-madder hover:underline-offset-4">{item.product.name}</Link></h2>
                        <p className="mt-1 text-sm text-muted-ink">{item.variant.color}, {item.variant.size}</p>
                        <p className="mt-1 text-sm tabular-nums text-muted-ink">{formatCurrency(item.variant.price, item.product.currency)} each, {item.variant.stock} available</p>
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums text-ink">{formatCurrency(item.variant.price * item.quantity, item.product.currency)}</p>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div className="stepper rounded-full [&_button]:rounded-full">
                        <button type="button" aria-label={`Decrease ${item.product.name} quantity`} onClick={() => decrementItem(item.lineId)} disabled={item.quantity <= 1}>
                          <Minus className="size-4" />
                        </button>
                        <input
                          aria-label={`Quantity for ${item.product.name}`}
                          type="number"
                          min={1}
                          max={item.variant.stock}
                          value={item.quantity}
                          onChange={(event) => setItemQuantity(item.lineId, Number(event.target.value))}
                        />
                        <button type="button" aria-label={`Increase ${item.product.name} quantity`} onClick={() => incrementItem(item.lineId)} disabled={item.quantity >= item.variant.stock}>
                          <Plus className="size-4" />
                        </button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.lineId)} className="-mr-2 inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium text-muted-ink transition-colors hover:text-madder">
                        <Trash2 className="size-4" aria-hidden="true" strokeWidth={1.75} />
                        Remove
                      </button>
                    </div>
                  </article>
                </li>
              ))}
            </ul>

            <aside aria-labelledby="summary-heading" className="lg:col-span-5 lg:sticky lg:top-32 lg:self-start">
              <div className="rounded-[1.75rem] bg-paper p-6 ring-1 ring-line sm:p-8">
                <h2 id="summary-heading" className="font-heading text-2xl text-ink">Summary</h2>
                <dl className="mt-5 space-y-3 text-[15px]">
                  <div className="flex justify-between"><dt className="text-muted-ink">Items</dt><dd className="tabular-nums">{summary.itemCount}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-ink">Delivery</dt><dd className="text-muted-ink">Confirmed on WhatsApp</dd></div>
                  <div className="flex justify-between border-t border-line pt-3 text-lg"><dt className="font-semibold">Subtotal</dt><dd className="font-semibold tabular-nums">{formatCurrency(summary.subtotal, summary.currency)}</dd></div>
                </dl>

                <div className="mt-6 space-y-3">
                  {verification.status === 'error' && (
                    <div role="alert" className={`${notice} space-y-3 bg-madder-soft text-madder`}>
                      <p>We could not check current stock and prices. Check your connection and try again.</p>
                      <button type="button" className="btn-secondary w-full rounded-full bg-paper py-2.5" onClick={() => void verify()}>Check again</button>
                    </div>
                  )}
                  {handoff.error && <p role="alert" className={`${notice} bg-madder-soft text-madder`}>{handoff.error}</p>}
                  {!checkoutUrl ? (
                    <button type="button" disabled className="btn-primary w-full rounded-full py-4">WhatsApp unavailable</button>
                  ) : verification.status !== 'verified' || issues.length > 0 ? (
                    <button type="button" disabled className="btn-primary w-full rounded-full py-4">
                      {verification.status === 'checking' ? 'Checking availability…' : issues.length > 0 ? 'Review cart changes' : 'Availability not confirmed'}
                    </button>
                  ) : (
                    <button type="button" disabled={handoff.busy} onClick={() => void onCheckoutClick()} className="btn-primary w-full rounded-full py-4 text-base">
                      {handoff.busy ? 'Creating your enquiry reference…' : <><MessageCircle className="size-[19px]" aria-hidden="true" strokeWidth={1.9} />Send cart on WhatsApp</>}
                    </button>
                  )}
                </div>

                <ol className="mt-6 space-y-2 text-sm leading-6 text-muted-ink">
                  <li><span className="font-semibold text-ink">1.</span> We check stock and prices, then give your order a reference.</li>
                  <li><span className="font-semibold text-ink">2.</span> WhatsApp opens with your cart written out. Press send.</li>
                  <li><span className="font-semibold text-ink">3.</span> We reply to confirm delivery and payment.</li>
                </ol>
              </div>
              <div className="mt-4 flex items-center justify-between gap-4 px-1 text-sm text-muted-ink">
                <p>Saved on this device.</p>
                <button type="button" onClick={clearCart} className="font-medium underline decoration-line underline-offset-4 hover:text-madder hover:decoration-madder">Clear cart</button>
              </div>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
};
