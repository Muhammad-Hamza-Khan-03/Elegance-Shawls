'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCart } from '@/components/cart/CartProvider';
import { Wordmark } from './Wordmark';

const navLinks = [
  { href: '/products?category=shawls', label: 'Shawls' },
  { href: '/products?category=stoles', label: 'Stoles' },
  { href: '/products?category=scarves', label: 'Scarves' },
  { href: '/products', label: 'All products' },
  ...(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? [{ href: '/account', label: 'Account' }] : []),
];

export const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const { itemCount } = useCart();
  const pathname = usePathname() || '/';
  const close = () => setIsMenuOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <p className="bg-ink px-5 py-2 text-center text-[13px] text-white/85">
        Orders are placed on WhatsApp. Stock, delivery and payment are confirmed with you first.
      </p>
      <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
        <div className={`mx-auto flex h-16 max-w-7xl items-center gap-4 rounded-full border px-3 pl-6 backdrop-blur-xl transition-[background-color,box-shadow,border-color] duration-300 ${scrolled || isMenuOpen ? 'border-white/70 bg-cotton/85 shadow-[0_12px_40px_-16px_rgba(31,42,85,0.35)]' : 'border-transparent bg-cotton/60'}`}>
          <Link href="/" aria-label="Elegance Shawls home" className="shrink-0 rounded-sm" onClick={close}>
            <Wordmark />
          </Link>

          <nav aria-label="Main navigation" className="mx-auto hidden md:block" onMouseLeave={() => setHovered(null)}>
            <ul className="flex items-center gap-1">
              {navLinks.map((link) => {
                const current = link.href === pathname;
                return (
                  <li key={link.href} className="relative">
                    {hovered === link.href && (
                      <motion.span layoutId="nav-hover" aria-hidden="true" className="absolute inset-0 rounded-full bg-ink/[0.07]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                    )}
                    <Link
                      href={link.href}
                      onMouseEnter={() => setHovered(link.href)}
                      onFocus={() => setHovered(link.href)}
                      aria-current={current ? 'page' : undefined}
                      className="relative block rounded-full px-4 py-2 text-[15px] font-medium text-ink/75 transition-colors hover:text-ink aria-[current=page]:text-ink"
                    >
                      {link.label}
                      {current ? <span aria-hidden="true" className="absolute inset-x-4 -bottom-0.5 h-[2px] rounded-full bg-madder" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <Link href="/products" aria-label="Find a product" className="hidden size-11 place-items-center rounded-full text-ink transition-colors hover:bg-ink/[0.07] sm:grid">
              <Search className="size-[19px]" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              href="/cart"
              aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
              aria-current={pathname === '/cart' ? 'page' : undefined}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              <ShoppingBag className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
              <span className="hidden sm:inline">Cart</span>
              <span key={itemCount} className={`grid h-8 min-w-8 place-items-center rounded-full px-2 text-[13px] font-bold tabular-nums ${itemCount > 0 ? 'bg-madder text-white motion-safe:animate-bump' : 'bg-white/15 text-white/80'}`}>
                {itemCount}
              </span>
            </Link>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-ink/[0.07] md:hidden"
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
            >
              {isMenuOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              id="mobile-navigation"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: [0.2, 0.7, 0.1, 1] }}
              className="mx-auto mt-2 max-w-7xl overflow-hidden rounded-3xl border border-white/70 bg-cotton/95 shadow-[0_24px_60px_-24px_rgba(31,42,85,0.45)] backdrop-blur-xl md:hidden"
            >
              <nav aria-label="Mobile navigation" className="px-6 pb-7 pt-3">
                <ul>
                  {[{ href: '/', label: 'Home' }, ...navLinks].map((link, index) => (
                    <motion.li key={link.href} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * index }} className="border-b border-line last:border-0">
                      <Link href={link.href} onClick={close} aria-current={link.href === pathname ? 'page' : undefined} className="flex items-center justify-between py-4 font-heading text-[28px] text-ink aria-[current=page]:text-madder">
                        {link.label}
                      </Link>
                    </motion.li>
                  ))}
                </ul>
                <p className="mt-5 text-sm leading-6 text-muted-ink">Orders are placed on WhatsApp. Stock, delivery and payment are confirmed with you first.</p>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
};
