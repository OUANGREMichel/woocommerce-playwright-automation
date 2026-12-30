/** Amounts are integers in cents everywhere: floating point never touches an expected price. */
export type Cents = number;

export const toCents = (decimal: string): Cents => Math.round(Number(decimal) * 100);

export const toDecimal = (cents: Cents): string => (cents / 100).toFixed(2);

/** Storefront display format, e.g. 123450 becomes "€1,234.50". */
export const formatPrice = (cents: Cents): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(cents / 100);
