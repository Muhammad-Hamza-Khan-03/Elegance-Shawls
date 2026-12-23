'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, HelpCircle, Search, ShoppingBag } from 'lucide-react';
import { FormEvent, Suspense, useEffect, useRef } from 'react';
import { useCart } from '@/components/cart/CartProvider';
import { Logo } from '@/components/brand/Logo';

const accountLink = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? [{ href: '/account', label: 'Account' }] : [];
const navLinks: { href: string; label: string; chevron?: boolean }[] = [
  { href: '/products?category=shawls', label: 'Shawls', chevron: true },
  { href: '/products?category=stoles', label: 'Stoles' },
  { href: '/products?category=scarves', label: 'Scarves' },
  { href: '/products?sort=newest', label: 'New arrivals' },
  { href: '/#colour', label: 'Shop by colour' },
  { href: '/wishlist', label: 'Saved' },
  ...accountLink,
];

// Reads the current search so the box shows what the collection is filtered by.
function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  // The phone tab bar's Search tab links here with ?focus=search.
  useEffect(() => { if (params.get('focus') === 'search') input.current?.focus(); }, [params]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get('q') || '').trim();
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };
  return (
    <form role="search" onSubmit={submit} className="order-last col-span-2 flex h-12 overflow-hidden rounded-lg border border-forest bg-white md:order-none md:col-span-1 md:max-w-xl">
      <Search className="my-auto ml-3 h-4 w-4 shrink-0 text-ink-soft md:hidden" aria-hidden="true" />
      <input ref={input} key={params.get('q') ?? ''} name="q" type="search" defaultValue={params.get('q') ?? ''} aria-label="Search" placeholder="Search shawls, colours or materials" className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-ink-soft md:px-4" />
      <button type="submit" className="hidden items-center gap-2 bg-gold px-6 text-sm font-semibold text-forest hover:brightness-95 md:flex"><Search className="h-4 w-4" aria-hidden="true" />Search</button>
    </form>
  );
}

function NavLinks() {
  const pathname = usePathname();
  const params = useSearchParams();
  const pill = 'inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-forest hover:bg-mist';
  const isActive = (href: string) => {
    if (pathname !== '/products') return false;
    const [key, value] = (href.split('?')[1] ?? '').split('=');
    return Boolean(key) && params.get(key) === value;
  };
  return (
    <div className="no-scrollbar mx-auto flex max-w-[1280px] items-center gap-2 overflow-x-auto px-5 py-2.5 sm:px-8 md:py-1.5">
      {navLinks.map((link) => (
        <Link key={link.href} href={link.href} aria-current={isActive(link.href) ? 'page' : undefined} className={`${pill} shrink-0 max-md:rounded-full max-md:border max-md:border-line max-md:bg-mist max-md:px-5 max-md:font-semibold ${link.label === 'Shop by colour' ? 'max-md:hidden' : ''} ${isActive(link.href) ? 'border-b-2 border-forest max-md:border-forest max-md:bg-forest max-md:text-white' : ''}`}>
          {link.label}{link.chevron && <ChevronDown className="hidden h-3.5 w-3.5 md:block" aria-hidden="true" />}
        </Link>
      ))}
      <Link href="/products?price=under" className="hidden shrink-0 rounded-lg bg-gold-soft px-4 py-2.5 text-sm font-semibold text-forest hover:brightness-95 md:inline-flex">Under PKR 3,000</Link>
      <p className="ml-auto hidden shrink-0 pl-6 text-xs text-ink-soft md:block">Delivery in Pakistan, confirmed on WhatsApp</p>
    </div>
  );
}

export const Navbar = () => {
  const { itemCount } = useCart();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 px-5 py-3 sm:px-8 md:grid-cols-[auto_1fr_auto]">
        <Link href="/" aria-label="Elegance Shawls home" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <Suspense fallback={<div className="order-last col-span-2 h-12 md:order-none md:col-span-1" />}><SearchBox /></Suspense>
        <div className="flex items-center gap-2">
          <Link href="/contact" className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-forest hover:underline" aria-label="Help"><HelpCircle className="h-5 w-5 md:h-4 md:w-4" aria-hidden="true" /><span className="hidden md:inline">Help</span></Link>
          {pathname?.startsWith('/product/') && (
            <Link href="/cart" aria-label={`Cart with ${itemCount} items`} className="relative inline-flex min-h-11 min-w-11 items-center justify-center md:hidden">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {itemCount > 0 && <span className="absolute right-0 top-1 min-w-4 rounded-full bg-gold px-1 text-center text-[10px] font-bold text-forest">{itemCount}</span>}
            </Link>
          )}
          <Link href="/cart" className={`hidden min-h-11 items-center gap-2 rounded-lg bg-mist px-4 text-sm font-semibold text-forest hover:bg-sage md:inline-flex ${pathname === '/cart' ? 'ring-2 ring-forest' : ''}`}>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />Cart
            <span className="min-w-6 rounded-full bg-gold px-1.5 py-0.5 text-center text-xs text-forest">{itemCount}</span>
          </Link>
        </div>
      </div>

      <nav aria-label="Main navigation" className="border-t border-line">
        <Suspense fallback={null}><NavLinks /></Suspense>
      </nav>
    </header>
  );
};
