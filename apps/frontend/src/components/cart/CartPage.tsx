'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/components/cart/CartProvider';
import { api } from '@/lib/api';
import { CART_VERIFICATION_TTL_MS, CartIssue, CartItem, buildCartCheckoutUrl, getCartSummary, reconcileCartItems } from '@/lib/cart';
import { StaleCartError, createEnquiry } from '@/lib/enquiry';
import { track } from '@/lib/tracker';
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
      track({ type: 'click', payload: { target: 'whatsapp_cart', lines: items.length } });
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

  const primary = 'h-14 w-full rounded-lg bg-gold text-base font-bold text-forest hover:bg-gold hover:brightness-95';
  const disabled = 'h-14 w-full rounded-lg bg-line text-base font-bold text-ink-soft';
  const notes = ['We check stock and prices, then give your order a reference.', 'WhatsApp opens with your cart written out. Press send.', 'We reply to confirm delivery and payment.'];

  return (
    <main id="main-content" className="mx-auto max-w-[1280px] px-5 pb-8 pt-8 sm:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft"><Link href="/products" className="hover:text-ruby hover:underline">Collection</Link> <span aria-hidden="true">/</span> <span aria-current="page" className="text-forest">Cart</span></nav>
      <div className="mt-4 flex items-end justify-between gap-4">
        <h1 className="text-4xl leading-none sm:text-5xl">Your cart</h1>
        <p className="text-sm text-ink-soft">{summary.itemCount} item{summary.itemCount === 1 ? '' : 's'}, {formatCurrency(summary.subtotal, summary.currency)}</p>
      </div>

      <div className="mt-8 space-y-6">
        {issues.length > 0 && (
          <div role="alert" className="space-y-3 rounded-md border border-amber-dot bg-white p-4 text-sm">
            <p className="font-semibold">Your cart was updated to match current availability and prices:</p>
            <ul className="list-disc space-y-1 pl-5 text-ink-soft">
              {issues.map((issue, index) => <li key={`${issue.lineId}-${index}`}>{issue.message}</li>)}
            </ul>
            <Button type="button" variant="outline" className="w-full" onClick={acknowledge}>
              {items.length ? 'Continue with updated cart' : 'Dismiss'}
            </Button>
          </div>
        )}
        {!hydrated ? (
          <div className="rounded-md border border-line bg-white p-10 text-center text-ink-soft">Loading your saved cart…</div>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-line bg-white p-10 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-forest" aria-hidden="true" />
            <h2 className="mt-4 text-2xl">Your cart is empty</h2>
            <p className="mx-auto mt-3 max-w-md text-ink-soft">Your cart stays on this device. Browse the collection and add one or more pieces to keep them together here.</p>
            <Button asChild size="lg" className="mt-6 bg-gold text-forest hover:bg-gold hover:brightness-95">
              <Link href="/products">Browse products</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
            <div className="border-t border-line">
              {items.map((item) => (
                <article key={item.lineId} className="grid grid-cols-[100px_1fr] gap-4 border-b border-line py-6 sm:grid-cols-[125px_1fr] sm:gap-6">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-fold">
                    <Image src={item.product.images[0]} alt={item.product.name} fill sizes="125px" className="object-cover" />
                  </div>
                  <div className="flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-semibold leading-snug">{item.product.name}</h2>
                        <p className="mt-1 text-sm text-ink-soft">{item.variant.color}, {item.variant.size}</p>
                        <p className="mt-1 text-sm text-ink-soft">{formatCurrency(item.variant.price, item.product.currency)} each, {item.variant.stock} available</p>
                      </div>
                      <p className="shrink-0 font-semibold"><span className="sr-only">Line total: </span>{formatCurrency(item.variant.price * item.quantity, item.product.currency)}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center rounded-md border border-input bg-white">
                        <button type="button" aria-label={`Decrease ${item.product.name} quantity`} onClick={() => decrementItem(item.lineId)} disabled={item.quantity <= 1} className="flex h-11 w-11 items-center justify-center disabled:opacity-35"><Minus className="h-4 w-4" aria-hidden="true" /></button>
                        <input aria-label={`Quantity for ${item.product.name}`} type="number" min={1} max={item.variant.stock} value={item.quantity} onChange={(event) => setItemQuantity(item.lineId, Number(event.target.value))} className="h-11 w-12 bg-transparent text-center font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                        <button type="button" aria-label={`Increase ${item.product.name} quantity`} onClick={() => incrementItem(item.lineId)} disabled={item.quantity >= item.variant.stock} className="flex h-11 w-11 items-center justify-center disabled:opacity-35"><Plus className="h-4 w-4" aria-hidden="true" /></button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.lineId)} className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-ink-soft hover:text-ruby"><Trash2 className="h-4 w-4" aria-hidden="true" />Remove<span className="sr-only"> {item.product.name}</span></button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <aside aria-labelledby="summary-heading" className="space-y-5 self-start rounded-2xl border border-line bg-white p-6 lg:sticky lg:top-28">
              <h2 id="summary-heading" className="text-2xl">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-ink-soft"><span>Items</span><span>{summary.itemCount}</span></div>
                <div className="flex justify-between border-b border-line pb-3 text-ink-soft"><span>Delivery</span><span>Confirmed on WhatsApp</span></div>
                <div className="flex items-center justify-between pt-1 text-base font-semibold"><span>Subtotal</span><strong>{formatCurrency(summary.subtotal, summary.currency)}</strong></div>
              </div>
              {verification.status === 'error' && (
                <div role="alert" className="space-y-3 rounded-md border border-ruby p-4 text-sm text-ruby">
                  <p>We could not confirm current availability and prices. Check your connection and try again.</p>
                  <Button type="button" variant="outline" className="w-full bg-white" onClick={() => void verify()}>Check again</Button>
                </div>
              )}
              {handoff.error && <p role="alert" className="rounded-md border border-ruby p-4 text-sm text-ruby">{handoff.error}</p>}
              {!checkoutUrl ? (
                <Button disabled className={disabled}>WhatsApp unavailable</Button>
              ) : verification.status !== 'verified' || issues.length > 0 ? (
                <Button disabled className={disabled}>
                  {verification.status === 'checking' ? 'Checking availability…' : issues.length > 0 ? 'Review cart changes' : 'Availability not confirmed'}
                </Button>
              ) : (
                <Button type="button" disabled={handoff.busy} onClick={() => void onCheckoutClick()} className={primary}>
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />{handoff.busy ? 'Creating your enquiry reference…' : 'Send cart on WhatsApp'}
                </Button>
              )}
              <ol className="space-y-3 text-sm text-ink-soft">
                {notes.map((note, index) => <li key={note} className="flex items-center gap-3"><span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ruby text-xs text-ruby">{index + 1}</span>{note}</li>)}
              </ol>
              <div className="flex items-center justify-between border-t border-line pt-4 text-sm text-ink-soft">
                <span>Saved on this device</span>
                <button type="button" onClick={clearCart} className="min-h-11 border-b border-forest px-1 font-semibold text-forest hover:text-ruby">Clear cart</button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
};
