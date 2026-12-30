import { z } from 'zod';

const decimal = z.string().regex(/^-?\d+(\.\d+)?$/);
const decimalOrEmpty = z.union([decimal, z.literal('')]);

export const productSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  slug: z.string(),
  permalink: z.url(),
  type: z.enum(['simple', 'variable', 'grouped', 'external']),
  status: z.enum(['publish', 'draft', 'pending', 'private']),
  sku: z.string(),
  price: decimalOrEmpty,
  regular_price: decimalOrEmpty,
  sale_price: decimalOrEmpty,
  manage_stock: z.boolean(),
  stock_quantity: z.number().int().nullable(),
  stock_status: z.enum(['instock', 'outofstock', 'onbackorder']),
  categories: z.array(z.object({ id: z.number(), name: z.string() })),
});
export type Product = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  slug: z.string(),
});
export type Category = z.infer<typeof categorySchema>;

export const couponSchema = z.object({
  id: z.number().int().positive(),
  code: z.string(),
  amount: decimal,
  discount_type: z.enum(['percent', 'fixed_cart', 'fixed_product']),
  usage_count: z.number().int(),
});
export type Coupon = z.infer<typeof couponSchema>;

export const customerSchema = z.object({
  id: z.number().int().positive(),
  email: z.email(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  role: z.string(),
});

export const orderStatusSchema = z.enum([
  'checkout-draft',
  'pending',
  'processing',
  'on-hold',
  'completed',
  'cancelled',
  'refunded',
  'failed',
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderSchema = z.object({
  id: z.number().int().positive(),
  status: orderStatusSchema,
  currency: z.literal('EUR'),
  customer_id: z.number().int(),
  total: decimal,
  total_tax: decimal,
  shipping_total: decimal,
  shipping_tax: decimal,
  discount_total: decimal,
  discount_tax: decimal,
  payment_method: z.string(),
  transaction_id: z.string(),
  date_paid: z.string().nullable(),
  billing: z.object({ email: z.string(), country: z.string() }),
  shipping: z.object({ country: z.string() }),
  line_items: z.array(
    z.object({
      id: z.number().int(),
      product_id: z.number().int(),
      quantity: z.number().int(),
      total: decimal,
      total_tax: decimal,
    }),
  ),
  refunds: z.array(z.object({ id: z.number().int(), total: decimal })),
});
export type Order = z.infer<typeof orderSchema>;

export const refundSchema = z.object({
  id: z.number().int().positive(),
  amount: decimal,
  refunded_payment: z.boolean(),
});
