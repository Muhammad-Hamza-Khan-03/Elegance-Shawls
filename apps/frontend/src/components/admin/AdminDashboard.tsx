'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Box } from 'lucide-react';
import { CATEGORY_LABELS, PRODUCT_CATEGORIES } from '@/lib/categories';
import { listStaged } from '@/lib/staging';
import { formatCurrency } from '@/lib/whatsapp';
import type { Enquiry } from '@/components/admin/EnquiryLookup';

type Variant = { color?: string | null; name: string; stock: number };
type Product = { _id?: string; id?: string; name: string; category: string; status: string; is_active?: boolean; variants: Variant[] };
type Range = 'today' | '7d' | '30d';
const RANGES: { key: Range; label: string; days: number; phrase: string }[] = [
  { key: 'today', label: 'Today', days: 1, phrase: 'today' }, { key: '7d', label: '7 days', days: 7, phrase: '7 days' }, { key: '30d', label: '30 days', days: 30, phrase: '30 days' },
];

const getJson = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
};

const ago = (iso: string, now: number) => {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  return minutes < 60 * 48 ? 'Yesterday' : `${Math.round(minutes / 1440)} days ago`;
};

const Card = ({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section aria-label={title} className={`rounded-2xl border border-line bg-white ${className}`}>
    <div className="flex items-center justify-between gap-3 px-5 pt-5"><h2 className="text-lg">{title}</h2>{aside}</div>
    {children}
  </section>
);

export function AdminDashboard() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[] | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [range, setRange] = useState<Range>('7d');
  const [now, setNow] = useState<number | null>(null);

  // Each panel loads on its own, so one failing endpoint leaves the rest of the overview usable.
  useEffect(() => {
    let active = true;
    getJson<{ items: Product[] }>('/api/admin/products?limit=100').then((data) => active && setProducts(data.items ?? [])).catch(() => active && setProducts([]));
    const stamp = () => active && setNow(Date.now());   // the clock is read after load, never during render
    getJson<Enquiry[]>('/api/admin/enquiries').then((data) => { stamp(); if (active) setEnquiries(Array.isArray(data) ? data : []); }).catch(() => { stamp(); if (active) setEnquiries([]); });
    listStaged('pending_review').then((data) => active && setPending(data.items.length)).catch(() => active && setPending(0));
    return () => { active = false; };
  }, []);

  const view = useMemo(() => {
    const live = (products ?? []).filter((p) => p.status === 'active' && p.is_active !== false);
    const attention: { key: string; level: '0' | '1' | 'box'; title: string; detail: string; href: string; action: string }[] = [];
    let lowVariants = 0;
    for (const product of live) {
      const id = product._id ?? product.id ?? '';
      if (!product.variants.length) {
        attention.push({ key: `${id}-none`, level: 'box', title: `${product.name} has no colours`, detail: 'It is live with 0 variants and 0 stock, so it cannot be ordered.', href: `/admin/products?product=${id}`, action: 'Add colours' });
      }
      for (const variant of product.variants) {
        const label = variant.color || variant.name;
        if (variant.stock <= 1) lowVariants += 1;
        if (variant.stock === 0) attention.push({ key: `${id}-${label}-0`, level: '0', title: `${product.name}, ${label} is out of stock`, detail: 'Shoppers cannot choose this colour until you restock it.', href: `/admin/products?product=${id}`, action: 'Update stock' });
        else if (variant.stock === 1) attention.push({ key: `${id}-${label}-1`, level: '1', title: `${product.name}, ${label} has 1 left`, detail: 'The product page shows “Only 1 left”.', href: `/admin/products?product=${id}`, action: 'Update stock' });
      }
    }
    return { live, drafts: (products ?? []).filter((p) => p.status === 'draft').length, lowVariants, attention };
  }, [products]);

  const days = RANGES.find((r) => r.key === range)!;
  const recent = useMemo(() => (enquiries ?? []).filter((e) => now === null || now - Date.parse(e.created_at) <= days.days * 86400000), [enquiries, days.days, now]);
  const attention = [...view.attention, ...(pending ? [{ key: 'staged', level: 'box' as const, title: `${pending} staged product${pending === 1 ? ' is' : 's are'} waiting for review`, detail: 'Set a PKR price and stock, then approve or reject.', href: '/admin/staging', action: 'Review' }] : [])];
  const loading = products === null || enquiries === null || pending === null;
  const stat = 'rounded-2xl border border-line bg-white p-5';
  const summary = (e: Enquiry) => e.items.length === 1 ? `${e.items[0].product}${e.items[0].color ? `, ${e.items[0].color}` : ''} × ${e.items[0].quantity}` : `${e.items.length} products, ${e.items.reduce((n, i) => n + i.quantity, 0)} items`;
  const byCategory = PRODUCT_CATEGORIES.map((key) => ({ key, count: view.live.filter((p) => p.category === key).length }));

  return (
    <main id="main-content" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft" suppressHydrationWarning>{now === null ? ' ' : new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-3xl">Store overview</h1>
        </div>
        <div role="group" aria-label="Time range" className="flex rounded-xl border border-line bg-white p-1">
          {RANGES.map((r) => <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)} className={`min-h-10 rounded-lg px-4 text-sm font-semibold ${range === r.key ? 'bg-forest text-white' : 'hover:bg-mist'}`}>{r.label}</button>)}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy={loading}>
        <div className={stat}><p className="text-sm text-ink-soft">Live products</p><p className="mt-2 text-4xl font-bold">{products ? view.live.length : '–'}</p><p className="mt-1 text-sm text-ink-soft">{products ? `All ${view.live.length} products published` : 'Loading…'}</p></div>
        <div className={stat}><p className="text-sm text-ink-soft">Drafts</p><p className="mt-2 text-4xl font-bold">{products ? view.drafts : '–'}</p><p className="mt-1 text-sm text-ink-soft">{view.drafts ? 'Waiting to be published' : 'Nothing waiting to publish'}</p></div>
        <div className="rounded-2xl border border-gold/50 bg-gold-soft p-5"><p className="text-sm font-semibold text-amber-dot">Low or out of stock</p><p className="mt-2 text-4xl font-bold text-[#5a3a05]">{products ? view.lowVariants : '–'}</p><p className="mt-1 text-sm text-amber-dot">Variants at 1 or 0</p></div>
        <Link href="/admin/staging" className="rounded-2xl bg-forest p-5 text-white"><p className="text-sm font-semibold text-gold">Awaiting review</p><p className="mt-2 text-4xl font-bold">{pending ?? '–'}</p><p className="mt-1 text-sm text-white/80">Staged from other stores</p></Link>
        <div className={stat}><p className="text-sm text-ink-soft">Enquiries, {days.phrase}</p><p className="mt-2 text-4xl font-bold">{enquiries ? recent.length : '–'}</p><p className="mt-1 text-sm text-ink-soft">WhatsApp references issued</p></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-6">
          <Card title="Needs attention" aside={<span className="text-sm text-ink-soft">{attention.length} item{attention.length === 1 ? '' : 's'}</span>}>
            {attention.length === 0 ? <p className="px-5 pb-6 pt-4 text-sm text-ink-soft">{loading ? 'Loading…' : 'Nothing needs attention right now.'}</p> : (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {attention.slice(0, 6).map((item) => (
                  <li key={item.key} className="flex items-center gap-4 px-5 py-4">
                    <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${item.level === '0' ? 'bg-[#fbe9e7] text-ruby' : item.level === '1' ? 'bg-gold-soft text-amber-dot' : item.action === 'Review' ? 'bg-forest text-gold' : 'bg-mist text-forest'}`}>{item.level === 'box' ? (item.action === 'Review' ? pending : <Box className="h-4 w-4" />) : item.level}</span>
                    <div className="min-w-0 flex-1"><p className="font-bold">{item.title}</p><p className="text-sm text-ink-soft">{item.detail}</p></div>
                    <Link href={item.href} className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 text-sm font-bold ${item.action === 'Review' ? 'bg-gold text-forest' : 'border border-line hover:bg-mist'}`}>{item.action}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent enquiries" aside={<Link href="/admin/enquiries" className="border-b border-forest text-sm font-bold">View all</Link>}>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead className="bg-mist text-ink-soft"><tr><th scope="col" className="px-5 py-3 font-semibold">Reference</th><th scope="col" className="px-3 py-3 font-semibold">Items</th><th scope="col" className="px-3 py-3 text-right font-semibold">Value</th><th scope="col" className="px-5 py-3 text-right font-semibold">Opened</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {recent.slice(0, 5).map((e) => <tr key={e.reference}><th scope="row" className="px-5 py-3 font-bold"><Link href="/admin/enquiries" className="underline underline-offset-2">{e.reference}</Link></th><td className="px-3 py-3">{summary(e)}</td><td className="px-3 py-3 text-right">{formatCurrency(e.total, e.currency)}</td><td className="px-5 py-3 text-right text-ink-soft">{now ? ago(e.created_at, now) : ''}</td></tr>)}
                  {recent.length === 0 && <tr><td colSpan={4} className="px-5 py-6 text-ink-soft">{enquiries === null ? 'Loading…' : `No enquiries in the last ${days.phrase}.`}</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Quick actions"><div className="space-y-3 p-5 pt-4">
            <Link href="/admin/products?new=1" className="flex min-h-12 items-center justify-center rounded-lg bg-gold text-sm font-bold text-forest hover:brightness-95">Add a new product</Link>
            <Link href="/admin/staging" className="flex min-h-12 items-center justify-center rounded-lg border border-line text-sm font-bold hover:bg-mist">Review staged products</Link>
            <Link href="/admin/enquiries" className="flex min-h-12 items-center justify-center rounded-lg border border-line text-sm font-bold hover:bg-mist">Look up an enquiry</Link>
          </div></Card>

          <section aria-label="WhatsApp" className="on-dark rounded-2xl bg-forest p-5 text-white">
            <div className="flex items-center justify-between"><h2 className="text-lg">WhatsApp</h2><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold">Link mode</span></div>
            <p className="mt-3 leading-7 text-white/85">Customers order through the wa.me link and staff reply by hand. Automation is off unless you turn it on.</p>
            <Link href="/admin/whatsapp" className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-gold/70 px-4 text-sm font-bold hover:bg-white/10">Open WhatsApp settings</Link>
          </section>

          <Card title="Products by category"><ul className="space-y-4 p-5 pt-4">
            {byCategory.map(({ key, count }) => <li key={key}><div className="flex justify-between text-sm"><span>{CATEGORY_LABELS[key]}</span><span className="font-bold">{count}</span></div><div className="mt-1 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-forest" style={{ width: `${view.live.length ? (count / view.live.length) * 100 : 0}%` }} /></div></li>)}
          </ul></Card>
        </div>
      </div>
    </main>
  );
}
