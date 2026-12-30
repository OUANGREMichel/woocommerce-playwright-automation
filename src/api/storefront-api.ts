import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import type { Address } from '../data/addresses.ts';
import { type RequestOptions, parse, send } from './http.ts';
import {
  type Cart,
  type CheckoutResult,
  cartSchema,
  catalogProductSchema,
  checkoutSchema,
} from './schemas/storefront.ts';

export interface CheckoutRequest {
  email: string;
  shipping: Address;
  billing?: Address;
  payment: { method: 'sandbox_card'; card: string } | { method: 'bacs' };
}

/**
 * WooCommerce Store API: what the shopper's browser calls.
 *
 * One instance is one shopper session. Given a browser context's `request`, it shares the
 * session of the page through cookies. Given a bare context, the session is a guest's.
 */
export class StorefrontApi {
  private readonly context: APIRequestContext;
  private nonce: string | undefined;

  constructor(context: APIRequestContext) {
    this.context = context;
  }

  async searchProducts(query: RequestOptions['query']) {
    const response = await send(this.context, 'GET', url('products'), { query });
    return {
      items: await parse(response, z.array(catalogProductSchema)),
      total: Number(response.headers()['x-wp-total']),
      totalPages: Number(response.headers()['x-wp-totalpages']),
    };
  }

  async getProduct(id: number) {
    return parse(await send(this.context, 'GET', url(`products/${id}`)), catalogProductSchema);
  }

  async getCart(): Promise<Cart> {
    const response = await send(this.context, 'GET', url('cart'));
    this.nonce = response.headers().nonce;
    return parse(response, cartSchema);
  }

  addItem(
    id: number,
    quantity = 1,
    variation?: { attribute: string; value: string }[],
  ): Promise<Cart> {
    return this.mutate('cart/add-item', { id, quantity, ...(variation && { variation }) });
  }

  updateItem(key: string, quantity: number): Promise<Cart> {
    return this.mutate('cart/update-item', { key, quantity });
  }

  removeItem(key: string): Promise<Cart> {
    return this.mutate('cart/remove-item', { key });
  }

  applyCoupon(code: string): Promise<Cart> {
    return this.mutate('cart/apply-coupon', { code });
  }

  removeCoupon(code: string): Promise<Cart> {
    return this.mutate('cart/remove-coupon', { code });
  }

  shipTo(address: Address): Promise<Cart> {
    return this.mutate('cart/update-customer', { shipping_address: address });
  }

  selectShippingRate(rateId: string): Promise<Cart> {
    return this.mutate('cart/select-shipping-rate', { package_id: 0, rate_id: rateId });
  }

  async checkout({ email, shipping, billing, payment }: CheckoutRequest): Promise<CheckoutResult> {
    return parse(
      await this.post('checkout', {
        billing_address: { ...(billing ?? shipping), email },
        shipping_address: shipping,
        payment_method: payment.method,
        payment_data:
          payment.method === 'sandbox_card'
            ? [{ key: 'sandbox_card_number', value: payment.card }]
            : [],
      }),
      checkoutSchema,
    );
  }

  /** The guest order lookup used by the pay-for-order page. */
  async lookUpOrder(id: number, key: string, billingEmail: string) {
    const response = await send(this.context, 'GET', url(`order/${id}`), {
      query: { key, billing_email: billingEmail },
    });
    return parse(response, z.object({ id: z.number(), status: z.string() }));
  }

  private async mutate(path: string, body: unknown): Promise<Cart> {
    return parse(await this.post(path, body), cartSchema);
  }

  private async post(path: string, body: unknown) {
    if (!this.nonce) await this.getCart();
    return send(this.context, 'POST', url(path), { body, headers: { Nonce: this.nonce ?? '' } });
  }
}

const url = (path: string) => `/wp-json/wc/store/v1/${path}`;
