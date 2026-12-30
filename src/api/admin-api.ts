import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { type RequestOptions, parse, send } from './http.ts';
import {
  type Order,
  type OrderStatus,
  categorySchema,
  couponSchema,
  customerSchema,
  orderSchema,
  productSchema,
  refundSchema,
} from './schemas/admin.ts';

export interface NewProduct {
  name: string;
  sku: string;
  regular_price: string;
  sale_price?: string;
  type?: string;
  tax_class?: 'standard' | 'reduced-rate';
  manage_stock?: boolean;
  stock_quantity?: number;
  sold_individually?: boolean;
  catalog_visibility?: 'visible' | 'hidden';
  categories?: { id: number }[];
}

export interface NewCoupon {
  code: string;
  discount_type: 'percent' | 'fixed_cart' | 'fixed_product';
  amount: string;
  date_expires?: string;
  minimum_amount?: string;
  maximum_amount?: string;
  individual_use?: boolean;
  exclude_sale_items?: boolean;
  usage_limit?: number;
  product_ids?: number[];
}

export interface NewCustomer {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  billing?: object;
  shipping?: object;
}

export interface NewOrder {
  customer_id?: number;
  status?: OrderStatus;
  set_paid?: boolean;
  payment_method?: string;
  transaction_id?: string;
  billing?: object;
  shipping?: object;
  line_items: { product_id: number; quantity: number }[];
}

export interface NewRefund {
  amount?: string;
  api_refund?: boolean;
  api_restock?: boolean;
  line_items?: { id: number; quantity: number; refund_total: number }[];
}

/** WooCommerce REST API v3: back-office resources. Its rights are those of the injected context. */
export class AdminApi {
  private readonly context: APIRequestContext;

  constructor(context: APIRequestContext) {
    this.context = context;
  }

  readonly products = {
    create: (body: NewProduct) => this.write('POST', 'products', productSchema, body),
    get: (id: number) => this.read(`products/${id}`, productSchema),
    list: (query: RequestOptions['query']) => this.readPage('products', productSchema, query),
    update: (id: number, body: Partial<NewProduct>) =>
      this.write('PUT', `products/${id}`, productSchema, body),
    delete: (id: number) => this.remove(`products/${id}`),
  };

  readonly categories = {
    create: (body: { name: string }) =>
      this.write('POST', 'products/categories', categorySchema, body),
    delete: (id: number) => this.remove(`products/categories/${id}`),
  };

  readonly coupons = {
    create: (body: NewCoupon) => this.write('POST', 'coupons', couponSchema, body),
    get: (id: number) => this.read(`coupons/${id}`, couponSchema),
    findByCode: (code: string) => this.readPage('coupons', couponSchema, { code }),
    update: (id: number, body: Partial<NewCoupon>) =>
      this.write('PUT', `coupons/${id}`, couponSchema, body),
    delete: (id: number) => this.remove(`coupons/${id}`),
  };

  readonly customers = {
    create: (body: NewCustomer) => this.write('POST', 'customers', customerSchema, body),
    get: (id: number) => this.read(`customers/${id}`, customerSchema),
    findByEmail: (email: string) =>
      this.readPage('customers', customerSchema, { email, role: 'all' }),
    delete: (id: number) => this.remove(`customers/${id}`, { reassign: 0 }),
  };

  readonly orders = {
    create: (body: NewOrder) => this.write('POST', 'orders', orderSchema, body),
    get: (id: number) => this.read(`orders/${id}`, orderSchema),
    list: (query: RequestOptions['query']) => this.readPage('orders', orderSchema, query),
    setStatus: (id: number, status: OrderStatus): Promise<Order> =>
      this.write('PUT', `orders/${id}`, orderSchema, { status }),
    refund: (id: number, body: NewRefund) =>
      this.write('POST', `orders/${id}/refunds`, refundSchema, body),
    delete: (id: number) => this.remove(`orders/${id}`),
  };

  private async read<T extends z.ZodType>(path: string, schema: T) {
    return parse(await send(this.context, 'GET', url(path)), schema);
  }

  private async readPage<T extends z.ZodType>(
    path: string,
    schema: T,
    query: RequestOptions['query'] = {},
  ) {
    const response = await send(this.context, 'GET', url(path), { query });
    return {
      items: await parse(response, z.array(schema)),
      total: Number(response.headers()['x-wp-total']),
      totalPages: Number(response.headers()['x-wp-totalpages']),
    };
  }

  private async write<T extends z.ZodType>(
    method: 'POST' | 'PUT',
    path: string,
    schema: T,
    body: unknown,
  ) {
    return parse(await send(this.context, method, url(path), { body }), schema);
  }

  private async remove(path: string, query: RequestOptions['query'] = {}): Promise<void> {
    await send(this.context, 'DELETE', url(path), { query: { force: true, ...query } });
  }
}

const url = (path: string) => `/wp-json/wc/v3/${path}`;
