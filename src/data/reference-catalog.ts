import type { Cents } from '../support/money.ts';

/**
 * Read-only data created by infrastructure/store/provision/seed.php.
 * Tests may browse it and put it in carts, but must not order it or modify it.
 */
export const books = {
  category: 'Books',
  slug: 'books',
  count: 14,
  perPage: 12,
  cheapest: { name: 'Atlas of Rivers', price: 800 },
  mostExpensive: { name: 'Northern Trails', price: 3400 },
} as const;

export interface ReferenceProduct {
  name: string;
  sku: string;
  slug: string;
  price: Cents;
}

export const headlamp: ReferenceProduct = {
  name: 'Trail Headlamp',
  sku: 'REF-GEAR-LAMP',
  slug: 'trail-headlamp',
  price: 3450,
};

export const backpack: ReferenceProduct = {
  name: 'Trail Backpack',
  sku: 'REF-GEAR-PACK',
  slug: 'trail-backpack',
  price: 8990,
};

export const discountedBottle = {
  name: 'Steel Bottle',
  sku: 'REF-GEAR-BOTTLE',
  slug: 'steel-bottle',
  regularPrice: 2400,
  price: 1800,
} as const;

export const soldOutTent = {
  name: 'Summit Tent',
  sku: 'REF-GEAR-TENT',
  slug: 'summit-tent',
  price: 24900,
} as const;

/** Colors Blue/Red, sizes Small/Medium/Large. Large costs more; Red/Large is sold out. */
export const jacket = {
  name: 'Alpine Jacket',
  sku: 'REF-APP-JACKET',
  slug: 'alpine-jacket',
  price: 12000,
  largePrice: 13500,
  soldOut: { color: 'Red', size: 'Large' },
} as const;
