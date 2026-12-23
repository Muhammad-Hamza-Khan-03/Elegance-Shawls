import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { whatsappChatHref } from '@/lib/shop';

const columns = [
  { title: 'Shop', links: [['Shawls', '/products?category=shawls'], ['Stoles', '/products?category=stoles'], ['Scarves', '/products?category=scarves'], ['New arrivals', '/products?sort=newest']] },
  { title: 'Help', links: [['How ordering works', '/#how-ordering'], ['Delivery', '/delivery'], ['Returns', '/returns'], ['FAQ', '/faq'], ['Size guide', '/size-guide'], ['Contact', '/contact']] },
  { title: 'About', links: [['Privacy', '/privacy'], ['Terms', '/terms']] },
] as const;

export const Footer = () => (
  <footer className="footer-rule on-dark mt-16 bg-forest text-white">
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label="Elegance Shawls home" className="inline-block"><Logo tone="light" /></Link>
          <p className="mt-5 max-w-xs leading-7 text-white/80">Shawls, stoles and scarves for customers in Pakistan. Choose online, then order with us directly on WhatsApp.</p>
          <a href={whatsappChatHref()} className="mt-5 inline-flex h-12 items-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-forest hover:brightness-95"><MessageCircle className="h-4 w-4" aria-hidden="true" />Message us on WhatsApp</a>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-bold">{column.title}</h2>
            <ul className="mt-3">{column.links.map(([label, href]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center text-white/80 underline-offset-4 hover:text-white hover:underline">{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="mt-10 flex flex-col justify-between gap-2 border-t border-white/15 pt-6 text-sm text-white/70 md:flex-row">
        <p>© {new Date().getFullYear()} Elegance Shawls. All rights reserved.</p>
        <p>Prices in PKR. Stock, delivery and payment are confirmed on WhatsApp.</p>
      </div>
    </div>
  </footer>
);
