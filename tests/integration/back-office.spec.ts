import { uniqueId } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { CouponEditor } from '../../src/pages/admin/coupon-editor.ts';
import { ProductEditor } from '../../src/pages/admin/product-editor.ts';

test.describe('Back-office changes reach the shop', { tag: ['@integration', '@R09'] }, () => {
  test(
    'a published product is for sale in its category',
    { tag: '@critical' },
    async ({ data, listingPage, managerPage, productPage }) => {
      const category = await data.category();
      const name = `Camp Stove ${uniqueId()}`;
      const editor = new ProductEditor(managerPage);

      await editor.openNew();
      await editor.setName(name);
      await editor.setRegularPrice('64.90');
      await editor.setStock(3);
      await editor.chooseCategory(category.name);
      await editor.save('Publish');
      data.deleteProductAfterTest(editor.id());

      await listingPage.openCategory(category.slug);
      await expect(listingPage.productNames).toHaveText([name]);
      await listingPage.openProduct(name);
      await expect(productPage.price).toHaveText('€64.90');
      await productPage.addToCart(3);
      await expect(productPage.notice).toContainText('added to your cart');
    },
  );

  test(
    'a new price applies to the shop and to carts already filled',
    { tag: '@R02' },
    async ({ cartPage, data, managerPage, productPage, session }) => {
      const product = await data.product({ regular_price: '20.00' });
      await session.addItem(product.id, 2);
      const editor = new ProductEditor(managerPage);

      await editor.open(product.id);
      await editor.setRegularPrice('26.50');
      await editor.save('Update');

      await productPage.open(product.slug);
      await expect(productPage.price).toHaveText('€26.50');
      await cartPage.open();
      await cartPage.totals.expectTotals({ subtotal: 5300, total: 5900 });
    },
  );

  test(
    'stock set to zero stops the sale',
    { tag: '@R01' },
    async ({ data, managerPage, productPage }) => {
      const product = await data.product({ stock_quantity: 5 });
      const editor = new ProductEditor(managerPage);

      await editor.open(product.id);
      await editor.setStock(0);
      await editor.save('Update');

      await productPage.open(product.slug);
      await expect(productPage.outOfStock).toBeVisible();
      await expect(productPage.addToCartButton).toHaveCount(0);
    },
  );

  test(
    'a promotion created by the manager works with its restriction',
    { tag: '@R04' },
    async ({ cartPage, data, managerPage, session }) => {
      const code = `welcome-${uniqueId()}`;
      data.deleteCouponAfterTest(code);
      await new CouponEditor(managerPage).publish({ code, percent: 10, minimumSpend: '50' });
      const product = await data.product({ regular_price: '30.00' });
      await session.addItem(product.id);
      await cartPage.open();

      await cartPage.totals.applyCoupon(code);
      await expect(cartPage.totals.couponError).toContainText('minimum spend');

      await cartPage.setQuantity(product.name, 2);
      await cartPage.totals.expectTotals({ subtotal: 6000, total: 6600 });
      await cartPage.totals.applyCoupon(code);
      await cartPage.totals.expectTotals({ subtotal: 6000, discount: 600, total: 6000 });
    },
  );
});
