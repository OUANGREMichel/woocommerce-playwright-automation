import {
  backpack,
  books,
  discountedBottle,
  headlamp,
  jacket,
  soldOutTent,
} from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { formatPrice } from '../../src/support/money.ts';

test.describe('Browsing the catalogue', { tag: ['@e2e', '@R08'] }, () => {
  test(
    'a visitor reaches a product through its category',
    { tag: ['@smoke', '@critical'] },
    async ({ listingPage, page, productPage }) => {
      await page.goto('/');
      await listingPage.chooseInSidebar('Gear');
      await expect(listingPage.heading).toHaveText('Gear');
      await expect(listingPage.productNames).toHaveText([
        discountedBottle.name,
        soldOutTent.name,
        backpack.name,
        headlamp.name,
      ]);

      await listingPage.openProduct(backpack.name);

      await expect(productPage.heading).toHaveText(backpack.name);
      await expect(productPage.price).toHaveText(formatPrice(backpack.price));
    },
  );

  test('sorting by price orders the whole category, not just the page', async ({ listingPage }) => {
    await listingPage.openCategory(books.slug);

    await listingPage.sortBy('Sort by price: low to high');
    await expect(listingPage.productNames.first()).toHaveText(books.cheapest.name);

    await listingPage.sortBy('Sort by price: high to low');
    await expect(listingPage.productNames.first()).toHaveText(books.mostExpensive.name);
  });

  test('pagination splits a category without losing products', async ({ listingPage }) => {
    await listingPage.openCategory(books.slug);
    await expect(listingPage.resultCount).toHaveText('Showing 1–12 of 14 results');
    await expect(listingPage.productNames).toHaveCount(books.perPage);
    const firstPage = await listingPage.productNames.allTextContents();

    await listingPage.goToPage(2);

    await expect(listingPage.resultCount).toHaveText('Showing 13–14 of 14 results');
    await expect(listingPage.productNames).toHaveCount(books.count - books.perPage);
    const secondPage = await listingPage.productNames.allTextContents();
    expect(new Set([...firstPage, ...secondPage]).size).toBe(books.count);
  });

  test('attribute filters combine across attributes', async ({ listingPage }) => {
    await listingPage.openCategory('apparel');
    await expect(listingPage.productNames).toHaveText([
      'Alpine Jacket',
      'Merino Shirt',
      'Wool Beanie',
    ]);

    await listingPage.chooseInSidebar('Green');
    await expect(listingPage.productNames).toHaveText(['Merino Shirt', 'Wool Beanie']);

    await listingPage.chooseInSidebar('Small');
    await expect(listingPage.productNames).toHaveText(['Merino Shirt']);

    await listingPage.chooseInSidebar('Green');
    await expect(listingPage.productNames).toHaveText(['Alpine Jacket', 'Merino Shirt']);
  });

  test('price and attribute filters apply together', async ({ listingPage }) => {
    await listingPage.openCategory('apparel', {
      min_price: '40',
      max_price: '130',
      filter_color: 'blue',
    });

    await expect(listingPage.productNames).toHaveText(['Alpine Jacket', 'Merino Shirt']);

    await listingPage.openCategory('apparel', {
      min_price: '40',
      max_price: '50',
      filter_color: 'blue',
    });

    await expect(listingPage.productNames).toHaveText(['Merino Shirt']);
  });
});

test.describe('Search', { tag: ['@e2e', '@R08'] }, () => {
  test('several matches are listed', { tag: '@smoke' }, async ({ header, listingPage, page }) => {
    await page.goto('/');

    await header.search('trail');

    await expect(listingPage.heading).toHaveText(/Search results: “trail”/);
    await expect(listingPage.card(headlamp.name)).toBeVisible();
    await expect(listingPage.card(backpack.name)).toBeVisible();
    await expect(listingPage.card(jacket.name)).toHaveCount(0);
  });

  test('a single match opens the product directly', async ({ header, page, productPage }) => {
    await page.goto('/');

    await header.search(headlamp.name);

    await expect(productPage.heading).toHaveText(headlamp.name);
  });

  test('no match says so', { tag: '@negative' }, async ({ header, listingPage, page }) => {
    await page.goto('/');

    await header.search('zzqqxx');

    await expect(listingPage.emptyMessage).toBeVisible();
    await expect(listingPage.productNames).toHaveCount(0);
  });
});

test.describe('Product page', { tag: ['@e2e', '@R02'] }, () => {
  test('a promotion shows the same prices in the list, on the page and in the cart', async ({
    cartPage,
    listingPage,
    productPage,
  }) => {
    const original = formatPrice(discountedBottle.regularPrice);
    const current = formatPrice(discountedBottle.price);
    await listingPage.openCategory('gear');
    await expect(listingPage.card(discountedBottle.name)).toContainText(
      `Original price was: ${original}.`,
    );
    await expect(listingPage.card(discountedBottle.name)).toContainText(
      `Current price is: ${current}.`,
    );

    await listingPage.openProduct(discountedBottle.name);
    await expect(productPage.price).toContainText(`Current price is: ${current}.`);

    await productPage.addToCart();
    await expect(productPage.notice).toBeVisible();
    await cartPage.open();
    await cartPage.totals.expectTotals({
      subtotal: discountedBottle.price,
      delivery: 600,
      total: discountedBottle.price + 600,
    });
  });

  test('the price follows the chosen variation', async ({ cartPage, productPage }) => {
    await productPage.open(jacket.slug);
    await expect(productPage.price).toContainText(
      `${formatPrice(jacket.price)} through ${formatPrice(jacket.largePrice)}`,
    );

    await productPage.chooseVariation({ color: 'Blue', size: 'Small' });
    await expect(productPage.variationPrice).toHaveText(formatPrice(jacket.price));
    await productPage.chooseVariation({ color: 'Blue', size: 'Large' });
    await expect(productPage.variationPrice).toHaveText(formatPrice(jacket.largePrice));
    await productPage.addToCart();
    await expect(productPage.notice).toBeVisible();

    await cartPage.open();
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item(jacket.name)).toContainText('Large');
    await cartPage.totals.expectTotals({
      subtotal: jacket.largePrice,
      total: jacket.largePrice + 600,
    });
  });

  test(
    'a sold-out variation cannot be bought',
    { tag: ['@negative', '@R01'] },
    async ({ productPage }) => {
      await productPage.open(jacket.slug);

      await productPage.chooseVariation(jacket.soldOut);

      await expect(productPage.outOfStock).toBeVisible();
      await expect(productPage.addToCartButton).toContainClass('disabled');
    },
  );

  test(
    'a sold-out product cannot be bought',
    { tag: ['@negative', '@R01'] },
    async ({ productPage }) => {
      await productPage.open(soldOutTent.slug);

      await expect(productPage.outOfStock).toBeVisible();
      await expect(productPage.addToCartButton).toHaveCount(0);
    },
  );
});
