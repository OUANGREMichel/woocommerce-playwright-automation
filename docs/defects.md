# Defects found

Found while building this suite, on WooCommerce 11.4.2, WordPress 7.2, Storefront 4.6.2, PHP 8.4. They have not been
reported upstream. Each has an automated test marked `test.fail()`, which will break the build when the defect is fixed,
except DEF-004, held in the accessibility baseline.

## DEF-001 The quantity ordered is lowered without asking the shopper

|                     |                                           |
| ------------------- | ----------------------------------------- |
| Severity / priority | Major / P1                                |
| Status              | Open                                      |
| Test                | `tests/integration/known-defects.spec.ts` |

**Preconditions.** A product at €20.00 with 5 units in stock.

**Steps.**

1. Add 3 units to the cart and open the checkout. The page shows a total of €66.00.
2. In the back office, set the stock to 2.
3. Without reloading, pay with an accepted card.

**Expected.** The order is refused and the shopper is asked to review the cart, as WooCommerce does when a price
increases during the checkout (HTTP 409, "The order total changed from … to …").

**Actual.** The order is confirmed at once for 2 units and €46.00. Nothing tells the shopper that the quantity changed.

**Analysis.** The checkout sends the total the shopper saw (`expected_total`), but the server only rejects a higher
amount. A quantity lowered to the remaining stock yields a lower total and passes. Stock itself stays correct.

## DEF-002 The orders screen answers a customer with an empty HTTP 500 page

|                     |                                           |
| ------------------- | ----------------------------------------- |
| Severity / priority | Minor / P3                                |
| Status              | Open                                      |
| Test                | `tests/integration/known-defects.spec.ts` |

**Steps.** Sign in as a customer and open `/wp-admin/admin.php?page=wc-orders`.

**Expected.** HTTP 403 with an explanation, as on `/wp-admin/edit.php?post_type=product`, or the redirection to "My
account" used by the other back-office pages.

**Actual.** HTTP 500 with a blank error page. No order data is exposed, but monitoring will count a server error.

## DEF-003 The order summary does not add up when a percentage discount is rounded

|                     |                                           |
| ------------------- | ----------------------------------------- |
| Severity / priority | Minor / P2                                |
| Status              | Open                                      |
| Test                | `tests/integration/known-defects.spec.ts` |

**Steps.** With prices including 20 % VAT, add 3 units at €34.50 and apply a 10 % coupon.

**Expected.** 103.50 - 10.35 + 6.00 = 99.15.

**Actual.** The discount is displayed as €10.36 while the total is €99.15. The amount charged is right: the net discount
(8.63) and its VAT (1.73) are rounded separately, then added for display.

## DEF-004 Insufficient contrast in the header and on the inactive button

|                     |                                                                       |
| ------------------- | --------------------------------------------------------------------- |
| Severity / priority | Minor / P2                                                            |
| Status              | Open, accepted in the baseline of `tests/accessibility/pages.spec.ts` |
| Rule                | WCAG 2.1 AA, 1.4.3 Contrast (Minimum)                                 |

**Actual.** The item count next to the cart total (`#999999` on white) and the "Add to cart" button before a variation is
chosen (white on `#999999`) have a ratio of 2.84:1.

**Expected.** At least 4.5:1.
