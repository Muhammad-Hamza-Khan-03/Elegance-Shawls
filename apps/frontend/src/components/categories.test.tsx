import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CategoryFilter } from './product/ProductBrowser';
import { AdminProductManager } from './admin/ProductManagement';
import { Navbar } from './layout/Navbar';
import { Footer } from './layout/Footer';
import { CartProvider } from './cart/CartProvider';

describe('Scarves category presentation', () => {
  it('offers Scarves in the catalogue filter beside Shawls and Stoles', () => {
    const html = renderToStaticMarkup(<CategoryFilter value="all" onChange={() => {}} />);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Category"');
    const radios = [...html.matchAll(/role="radio" aria-checked="(true|false)" data-value="([^"]*)"[^>]*>.*?<span class="relative">([^<]*)<\/span>/g)].map((m) => [m[2], m[3], m[1]]);
    expect(radios).toEqual([
      ['all', 'All', 'true'], ['shawls', 'Shawls', 'false'], ['stoles', 'Stoles', 'false'], ['scarves', 'Scarves', 'false'],
    ]);
  });

  it('links to the scarves catalogue from the navbar and footer', () => {
    expect(renderToStaticMarkup(<CartProvider><Navbar /></CartProvider>)).toContain('/products?category=scarves');
    expect(renderToStaticMarkup(<Footer />)).toContain('/products?category=scarves');
  });

  it('offers Scarves in the admin category options', () => {
    const html = renderToStaticMarkup(<AdminProductManager />);
    expect(html).toContain('<option value="scarves">Scarves</option>');
    expect(html).toContain('<option value="shawls">Shawls</option>');
    expect(html).toContain('<option value="stoles">Stoles</option>');
  });
});
