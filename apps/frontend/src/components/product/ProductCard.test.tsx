import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProductCard } from './ProductCard';
import type { Product } from '@/types/types';

const base: Product = {
  id: 'p1', name: 'Wool shawl', slug: 'wool-shawl', description: '', price: 4500, currency: 'PKR', category: 'shawls',
  images: ['https://images.test/a.jpg'], stock: 6, status: 'active', itemNumber: 'ES-1', createdAt: '2020-01-01T00:00:00Z', updatedAt: '',
  variants: [
    { id: 'v1', color: 'Maroon', size: 'Free size', stock: 6, price: 4500 },
    { id: 'v2', color: 'Black', size: 'Free size', stock: 0, price: 4500 },
    { id: 'v3', color: 'Maroon', size: 'Large', stock: 1, price: 4500 },
  ],
};
const render = (product: Product) => renderToStaticMarkup(<ProductCard product={product} sizes="25vw" />);

describe('ProductCard', () => {
  it('links to the product and shows name, price and one dot per distinct colour', () => {
    const html = render(base);
    expect(html).toContain('href="/product/wool-shawl"');
    expect(html).toContain('Wool shawl');
    expect(html).toContain('PKR');
    expect(html.match(/title="(Maroon|Black)"/g)).toHaveLength(2);
  });

  it('labels stock: plenty, a few left, sold out', () => {
    expect(render(base)).toContain('In stock');
    expect(render({ ...base, stock: 2 })).toContain('Only 2 left');
    const sold = render({ ...base, stock: 0 });
    expect(sold).toContain('Sold out');
    expect(sold).not.toContain('In stock');
  });

  it('badges recent products as New, but never a sold-out one', () => {
    const recent = new Date().toISOString();
    expect(render({ ...base, createdAt: recent })).toContain('>New<');
    expect(render(base)).not.toContain('>New<');
    expect(render({ ...base, createdAt: recent, stock: 0 })).not.toContain('>New<');
  });
});
