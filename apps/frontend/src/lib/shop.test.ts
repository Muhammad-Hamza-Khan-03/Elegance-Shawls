import { describe, expect, it } from 'vitest';
import { hasColour, inPriceBand, swatchFor } from './shop';
import { Product } from '@/types/types';

describe('shop helpers', () => {
  it('splits prices into the three bands without gaps', () => {
    expect([2999, 3000, 6000, 6001].map((p) => (['under', 'mid', 'over'] as const).filter((b) => inPriceBand(p, b))[0])).toEqual(['under', 'mid', 'mid', 'over']);
  });
  it('matches colours by name and falls back to a neutral swatch', () => {
    expect(hasColour({ variants: [{ color: 'Dark Maroon' }] } as unknown as Product, 'maroon')).toBe(true);
    expect(swatchFor('Maroon')).not.toBe(swatchFor('Unknown thing'));
  });
});
