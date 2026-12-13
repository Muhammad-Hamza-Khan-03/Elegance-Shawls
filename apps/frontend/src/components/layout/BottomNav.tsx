'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HelpCircle, Home, Menu, Search, ShoppingBag } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';

// Phone-only tab bar. Product pages keep their own fixed order bar instead.
export const BottomNav = () => {
  const pathname = usePathname();
  const { itemCount } = useCart();
  if (pathname.startsWith('/product/')) return null;
  const tabs = [
    { href: '/', label: 'Home', icon: Home, active: pathname === '/' },
    { href: '/products', label: 'Shop', icon: Menu, active: pathname === '/products' },
    { href: '/products?focus=search', label: 'Search', icon: Search, active: false },
    { href: '/cart', label: 'Cart', icon: ShoppingBag, active: pathname === '/cart' },
    { href: '/contact', label: 'Help', icon: HelpCircle, active: pathname === '/contact' },
  ];
  return (
    <>
      <div aria-hidden="true" className="h-16 md:hidden" />
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white md:hidden">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <Link key={label} href={href} aria-current={active ? 'page' : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${active ? 'font-bold text-forest' : 'text-ink-soft'}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
            {label}
            {label === 'Cart' && itemCount > 0 && <span className="absolute right-[calc(50%-22px)] top-2 min-w-4 rounded-full bg-gold px-1 text-center text-[10px] font-bold text-forest">{itemCount}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
};
