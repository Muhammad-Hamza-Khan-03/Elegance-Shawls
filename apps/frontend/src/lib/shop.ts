import { Product } from '@/types/types';

export const COLOURS = [
  { name: 'Black', hex: '#222423' }, { name: 'Maroon', hex: '#7a2231' }, { name: 'Navy', hex: '#1f2a55' },
  { name: 'Beige', hex: '#cdb89b' }, { name: 'Brown', hex: '#6f4e37' }, { name: 'Green', hex: '#2f5d3f' },
  { name: 'Grey', hex: '#8d908c' }, { name: 'Ivory', hex: '#ede6d6' }, { name: 'Mustard', hex: '#c98a2b' },
  { name: 'Pink', hex: '#d08a8a' },
] as const;

export const swatchFor = (colour: string) => {
  const key = colour.trim().toLowerCase();
  return COLOURS.find((item) => key.includes(item.name.toLowerCase()))?.hex ?? '#c8cbc6';
};

export type PriceBand = 'under' | 'mid' | 'over';
export const PRICE_BANDS: { key: PriceBand; label: string; short: string }[] = [
  { key: 'under', label: 'Under PKR 3,000', short: 'PKR 3,000' },
  { key: 'mid', label: 'PKR 3,000 to 6,000', short: 'PKR 3,000 to 6,000' },
  { key: 'over', label: 'Over PKR 6,000', short: 'PKR 6,000' },
];
export const isPriceBand = (value: unknown): value is PriceBand => PRICE_BANDS.some((band) => band.key === value);

export const inPriceBand = (price: number, band: PriceBand) =>
  band === 'under' ? price < 3000 : band === 'mid' ? price >= 3000 && price <= 6000 : price > 6000;

export const productColours = (product: Product) => [...new Set(product.variants.map((variant) => variant.color).filter(Boolean))];

export const hasColour = (product: Product, colour: string) =>
  product.variants.some((variant) => variant.color?.toLowerCase().includes(colour.toLowerCase()));

export const isNew = (product: Product, now = Date.now()) => {
  const created = Date.parse(product.createdAt || '');
  return Number.isFinite(created) && now - created < 30 * 24 * 3600 * 1000;
};

// Opens the shop's WhatsApp chat; falls back to the contact page when no number is configured.
export const whatsappChatHref = () => {
  const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');
  return /^\d{10,15}$/.test(digits) ? `https://wa.me/${digits}` : '/contact';
};
