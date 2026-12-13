'use client';

import Link from 'next/link';
import { Wordmark } from './Wordmark';

const columns = [
  {
    title: 'Shop',
    links: [
      { href: '/products', label: 'All products' },
      { href: '/products?category=shawls', label: 'Shawls' },
      { href: '/products?category=stoles', label: 'Stoles' },
      { href: '/products?category=scarves', label: 'Scarves' },
    ],
  },
  {
    title: 'Help',
    links: [
      { href: '/delivery', label: 'Delivery' },
      { href: '/returns', label: 'Returns' },
      { href: '/contact', label: 'Contact' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
];

export const Footer = () => (
  <footer className="fringe-top relative mt-20 bg-ink text-white [--fringe-color:var(--color-ink)]">
    <div className="mx-auto max-w-7xl px-5 pt-20 sm:px-8">
      <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr_1.4fr]">
        <div>
          <Link href="/" aria-label="Elegance Shawls home" className="inline-block rounded-sm">
            <Wordmark tone="light" />
          </Link>
          <p className="mt-6 max-w-sm text-[15px] leading-7 text-white/70">
            Shawls, stoles and scarves for customers in Pakistan. Choose online, then order with us directly on WhatsApp.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="text-sm font-semibold text-white/60">{column.title}</h2>
            <ul className="mt-4 space-y-3 text-[15px]">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/80 transition-colors hover:text-white">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="text-sm font-semibold text-white/60">How ordering works</h2>
          <p className="mt-4 text-[15px] leading-7 text-white/80">
            Your cart becomes a WhatsApp message with an order reference. We reply to confirm availability, delivery and payment before your order is final.
          </p>
        </div>
      </div>
      <p className="mt-16 border-t border-white/15 pt-6 text-sm text-white/60">© {new Date().getFullYear()} Elegance Shawls. All rights reserved.</p>
    </div>
    {/* The name, set large and cut by the page edge, as the last thing on every page. */}
    <div aria-hidden="true" className="overflow-hidden">
      <p className="pointer-events-none mt-4 select-none whitespace-nowrap text-center font-heading text-[23vw] leading-[0.78] tracking-[-0.04em] text-white/[0.07] sm:text-[19vw]">Elegance</p>
    </div>
  </footer>
);
