import type { Cents } from '../support/money.ts';
import type { Cart } from './schemas/storefront.ts';

export interface CartSummary {
  /** Line items including VAT, before discount. */
  items: Cents;
  /** Delivery including VAT, or undefined when no method serves the destination. */
  delivery: Cents | undefined;
  vat: Cents;
  total: Cents;
}

/** The amounts a shopper reads, rebuilt from the net/tax pairs of the Store API. */
export function summarize({ totals, shipping_rates }: Cart): CartSummary {
  const served = shipping_rates.some((shipment) => shipment.shipping_rates.length > 0);
  return {
    items: totals.total_items + totals.total_items_tax,
    delivery: served ? (totals.total_shipping ?? 0) + (totals.total_shipping_tax ?? 0) : undefined,
    vat: totals.total_tax,
    total: totals.total_price,
  };
}

export const deliveryMethods = (cart: Cart): string[] =>
  cart.shipping_rates.flatMap((shipment) => shipment.shipping_rates.map((rate) => rate.name));
