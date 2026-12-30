import { z } from 'zod';

/** The Store API returns amounts as integer strings in minor units; they are parsed to numbers. */
const minor = z
  .string()
  .regex(/^-?\d+$/)
  .transform(Number);
const euro = { currency_code: z.literal('EUR'), currency_minor_unit: z.literal(2) };

export const catalogProductSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  type: z.string(),
  sku: z.string(),
  permalink: z.url(),
  on_sale: z.boolean(),
  is_in_stock: z.boolean(),
  is_purchasable: z.boolean(),
  prices: z.object({ ...euro, price: minor, regular_price: minor, sale_price: minor }),
  variations: z.array(
    z.object({
      id: z.number().int(),
      attributes: z.array(z.object({ name: z.string(), value: z.string() })),
    }),
  ),
});
export type CatalogProduct = z.infer<typeof catalogProductSchema>;

export const cartSchema = z.object({
  items_count: z.number().int(),
  coupons: z.array(z.object({ code: z.string() })),
  items: z.array(
    z.object({
      key: z.string(),
      id: z.number().int(),
      name: z.string(),
      quantity: z.number().int().positive(),
    }),
  ),
  shipping_rates: z.array(
    z.object({
      shipping_rates: z.array(
        z.object({
          rate_id: z.string(),
          name: z.string(),
          price: minor,
          taxes: minor,
          selected: z.boolean(),
        }),
      ),
    }),
  ),
  totals: z.object({
    ...euro,
    total_items: minor,
    total_items_tax: minor,
    total_discount: minor,
    total_discount_tax: minor,
    total_shipping: minor.nullable(),
    total_shipping_tax: minor.nullable(),
    total_price: minor,
    total_tax: minor,
  }),
});
export type Cart = z.infer<typeof cartSchema>;

export const checkoutSchema = z.object({
  order_id: z.number().int().positive(),
  order_key: z.string().startsWith('wc_order_'),
  status: z.string(),
  payment_result: z.object({ payment_status: z.string(), redirect_url: z.string() }),
});
export type CheckoutResult = z.infer<typeof checkoutSchema>;
