import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartProvider } from '@/components/cart/CartProvider';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { TopBar } from './TopBar';

const nav = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

const bottom = () => renderToStaticMarkup(<CartProvider><BottomNav /></CartProvider>);

describe('phone bottom bar', () => {
  beforeEach(() => { nav.pathname = '/'; });

  it('has the five tabs and marks the current one', () => {
    const html = bottom();
    expect(html).toContain('aria-label="Quick navigation"');
    for (const tab of ['Home', 'Shop', 'Search', 'Cart', 'Help']) expect(html).toContain(`>${tab}<`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('steps aside on product pages, which have their own order bar', () => {
    nav.pathname = '/product/classic-wool-shawl';
    expect(bottom()).toBe('');
  });
});

describe('footer and top bar', () => {
  it('footer lists Shop, Help and About columns and the WhatsApp contact button', () => {
    const html = renderToStaticMarkup(<Footer />);
    for (const title of ['Shop', 'Help', 'About']) expect(html).toContain(`>${title}</h2>`);
    expect(html).toContain('Message us on WhatsApp');
    for (const href of ['/products?category=shawls', '/products?category=scarves', '/delivery', '/returns', '/contact', '/privacy', '/terms']) expect(html).toContain(`href="${href}"`);
  });

  it('top bar offers WhatsApp and the help pages', () => {
    const html = renderToStaticMarkup(<TopBar />);
    expect(html).toContain('Message us on WhatsApp');
    for (const href of ['/delivery', '/returns', '/contact']) expect(html).toContain(`href="${href}"`);
  });
});
