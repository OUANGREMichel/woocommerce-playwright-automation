# Risk coverage matrix

Priorities and consequences are described in the [test strategy](test-strategy.md). Everything below is generated from the
risk tags of the tests with `npm run docs:coverage`.

<!-- generated: npm run docs:coverage -->

182 distinct tests. A test can cover several risks.

| Risk                                                     | Priority | api | integration | e2e | resilience | accessibility | visual | Tests |
| -------------------------------------------------------- | -------- | --- | ----------- | --- | ---------- | ------------- | ------ | ----- |
| R01 Overselling or wrong stock                           | P0       | 14  | 6           | 3   | -          | -             | -      | 23    |
| R02 Wrong amount charged (price, VAT, delivery)          | P0       | 12  | 6           | 6   | -          | -             | -      | 24    |
| R03 Payment failure losing or duplicating an order       | P0       | 11  | 2           | 8   | 4          | -             | -      | 25    |
| R04 Promotion misapplied                                 | P1       | 17  | 5           | 2   | -          | -             | -      | 24    |
| R05 Account, session or data exposed to someone else     | P0       | 17  | 5           | 12  | -          | -             | -      | 34    |
| R06 Cart lost or corrupted                               | P1       | 4   | 1           | 5   | 2          | -             | -      | 12    |
| R07 Order lifecycle, refund or notification inconsistent | P1       | 11  | 2           | 3   | -          | -             | -      | 16    |
| R08 Product cannot be found                              | P1       | 11  | -           | 10  | -          | -             | -      | 21    |
| R09 Back-office change not reflected in the shop         | P1       | 6   | 4           | -   | -          | -             | -      | 10    |
| R10 Purchase path not accessible                         | P2       | -   | -           | -   | -          | 10            | -      | 10    |
| R11 Key page visually broken                             | P2       | -   | -           | -   | -          | -             | 7      | 7     |
| **Distinct tests**                                       |          | 92  | 23          | 44  | 6          | 10            | 7      | 182   |

<details><summary>R01 Overselling or wrong stock</summary>

- `api/cart.spec.ts` the whole stock can be added (5 of 5)
- `api/cart.spec.ts` one more than the stock is refused (6 of 5)
- `api/cart.spec.ts` the limit applies to the cumulated quantity
- `api/cart.spec.ts` a sold-out product cannot be added
- `api/cart.spec.ts` a sold-out variation is refused while its siblings sell
- `api/cart.spec.ts` a product sold individually is limited to one
- `api/cart.spec.ts` having it in the cart does not hold the stock
- `api/cart.spec.ts` reference prices match the catalogue
- `api/orders.spec.ts` payment takes the goods out of stock
- `api/orders.spec.ts` processing -> completed leaves 7 in stock
- `api/orders.spec.ts` processing -> on-hold leaves 7 in stock
- `api/orders.spec.ts` processing -> cancelled leaves 10 in stock
- `api/orders.spec.ts` processing -> cancelled -> processing leaves 7 in stock
- `api/orders.spec.ts` processing -> cancelled -> cancelled leaves 10 in stock
- `integration/back-office.spec.ts` stock set to zero stops the sale
- `integration/inventory.spec.ts` two customers pay for the last unit at the same time: one gets it
- `integration/inventory.spec.ts` a burst of 8 buyers for 3 units never oversells
- `integration/inventory.spec.ts` stock reduced after the cart was filled is never oversold
- `integration/inventory.spec.ts` a declined payment puts the unit back on sale
- `integration/known-defects.spec.ts` DEF-001 a quantity lowered by the shop must be confirmed by the shopper
- `e2e/cart.spec.ts` the quantity stops at the available stock
- `e2e/catalog.spec.ts` a sold-out variation cannot be bought
- `e2e/catalog.spec.ts` a sold-out product cannot be bought

</details>

<details><summary>R02 Wrong amount charged (price, VAT, delivery)</summary>

- `api/checkout.spec.ts` the order charges exactly what the cart announced
- `api/coupons.spec.ts` free delivery is judged on the discounted amount
- `api/pricing.spec.ts` standard VAT rate, delivered to FR
- `api/pricing.spec.ts` standard VAT rate, delivered to DE
- `api/pricing.spec.ts` standard VAT rate, delivered to BE
- `api/pricing.spec.ts` reduced VAT rate also applies to the delivery of a reduced-rate cart
- `api/pricing.spec.ts` a mixed cart taxes each line at its own rate
- `api/pricing.spec.ts` rounding never changes the displayed price
- `api/pricing.spec.ts` free delivery is not offered at 99.99
- `api/pricing.spec.ts` free delivery is offered at 100.00
- `api/pricing.spec.ts` choosing express delivery updates the total
- `api/pricing.spec.ts` no delivery method is offered outside the served countries
- `integration/back-office.spec.ts` a new price applies to the shop and to carts already filled
- `integration/checkout-integrity.spec.ts` a price raised during the checkout must be confirmed before it is charged
- `integration/checkout-integrity.spec.ts` a price lowered during the checkout benefits the shopper
- `integration/known-defects.spec.ts` DEF-001 a quantity lowered by the shop must be confirmed by the shopper
- `integration/known-defects.spec.ts` DEF-003 the lines of the order summary add up to the total
- `integration/purchase-journey.spec.ts` a promotion bought in the browser is consistent in the back office
- `e2e/catalog.spec.ts` a promotion shows the same prices in the list, on the page and in the cart
- `e2e/catalog.spec.ts` the price follows the chosen variation
- `e2e/catalog.spec.ts` a sold-out variation cannot be bought
- `e2e/catalog.spec.ts` a sold-out product cannot be bought
- `e2e/checkout.spec.ts` a guest buys a product
- `e2e/checkout.spec.ts` the total follows the destination and the delivery method

</details>

<details><summary>R03 Payment failure losing or duplicating an order</summary>

- `api/checkout.spec.ts` the order charges exactly what the cart announced
- `api/checkout.spec.ts` a declined card charges nothing and keeps the cart
- `api/checkout.spec.ts` a provider outage charges nothing and keeps the cart
- `api/checkout.spec.ts` a malformed card number charges nothing and keeps the cart
- `api/checkout.spec.ts` a bank transfer waits for the money and reserves the goods
- `api/checkout.spec.ts` an empty cart cannot be ordered
- `api/checkout.spec.ts` an order with an invalid e-mail is refused
- `api/checkout.spec.ts` an order with an invalid postcode is refused
- `api/checkout.spec.ts` an order with an invalid city is refused
- `api/checkout.spec.ts` an order with an invalid country without delivery is refused
- `api/checkout.spec.ts` a guest order is only readable with its key and e-mail
- `integration/checkout-integrity.spec.ts` a provider outage loses neither the cart nor the order, and charges once
- `integration/checkout-integrity.spec.ts` double-clicking "Place Order" creates one order
- `e2e/checkout.spec.ts` a guest buys a product
- `e2e/checkout.spec.ts` a customer buys with the saved address
- `e2e/checkout.spec.ts` missing details are reported field by field
- `e2e/checkout.spec.ts` the total follows the destination and the delivery method
- `e2e/checkout.spec.ts` a country without delivery blocks the order
- `e2e/checkout.spec.ts` billing and delivery addresses can differ
- `e2e/checkout.spec.ts` a declined card can be replaced and the order placed
- `e2e/checkout.spec.ts` a bank transfer order is confirmed but not paid
- `resilience/network-failures.spec.ts` HTTP 503: the shopper is told, and can retry with the same form
- `resilience/network-failures.spec.ts` HTTP 500: the shopper is told, and can retry with the same form
- `resilience/network-failures.spec.ts` connection lost while paying: nothing is ordered, and a retry succeeds
- `resilience/network-failures.spec.ts` a slow answer keeps the button locked against a second click

</details>

<details><summary>R04 Promotion misapplied</summary>

- `api/coupons.spec.ts` 15 % off brings 66.00 to 57.00
- `api/coupons.spec.ts` 10.00 off the cart brings 66.00 to 56.00
- `api/coupons.spec.ts` 4.00 off each unit brings 66.00 to 58.00
- `api/coupons.spec.ts` 100 % off brings 66.00 to 6.00
- `api/coupons.spec.ts` a discount above the cart value brings 66.00 to 6.00
- `api/coupons.spec.ts` minimum spend of 50.00 refuses 49.99
- `api/coupons.spec.ts` minimum spend of 50.00 accepts 50.00
- `api/coupons.spec.ts` a coupon expired is refused with its reason
- `api/coupons.spec.ts` a coupon above its maximum spend is refused with its reason
- `api/coupons.spec.ts` a coupon excluding sale items is refused on a discounted product
- `api/coupons.spec.ts` a product coupon discounts only that product
- `api/coupons.spec.ts` an individual-use coupon replaces the others and blocks new ones
- `api/coupons.spec.ts` two combinable coupons add up
- `api/coupons.spec.ts` the same coupon cannot be applied twice
- `api/coupons.spec.ts` the discount follows the cart, and drops below the minimum spend
- `api/coupons.spec.ts` removing a coupon restores the full price
- `api/coupons.spec.ts` free delivery is judged on the discounted amount
- `integration/back-office.spec.ts` a promotion created by the manager works with its restriction
- `integration/checkout-integrity.spec.ts` a promotion expiring during the checkout is not honoured silently
- `integration/checkout-integrity.spec.ts` a single-use promotion is consumed by the first order
- `integration/known-defects.spec.ts` DEF-003 the lines of the order summary add up to the total
- `integration/purchase-journey.spec.ts` a promotion bought in the browser is consistent in the back office
- `e2e/cart.spec.ts` a valid code is applied, then removed
- `e2e/cart.spec.ts` refused codes explain why and leave the price unchanged

</details>

<details><summary>R05 Account, session or data exposed to someone else</summary>

- `api/authorization.spec.ts` anonymous access to orders is refused
- `api/authorization.spec.ts` anonymous access to customers is refused
- `api/authorization.spec.ts` anonymous access to coupons is refused
- `api/authorization.spec.ts` anonymous access to products is refused
- `api/authorization.spec.ts` anonymous access to taxes is refused
- `api/authorization.spec.ts` wrong credentials are refused
- `api/authorization.spec.ts` a customer account has no back-office rights, even with valid API credentials
- `api/authorization.spec.ts` a shop manager can run the shop
- `api/authorization.spec.ts` a shop manager cannot delete an administrator
- `api/cart.spec.ts` guest sessions do not see each other
- `api/checkout.spec.ts` a guest order is only readable with its key and e-mail
- `api/customers.spec.ts` a created customer has the least privileged role
- `api/customers.spec.ts` an e-mail address can only be registered once
- `api/customers.spec.ts` e-mail "" is rejected
- `api/customers.spec.ts` e-mail "no-at-sign" is rejected
- `api/customers.spec.ts` e-mail "space in@example.test" is rejected
- `api/customers.spec.ts` a deleted customer can no longer be read
- `integration/known-defects.spec.ts` DEF-002 a customer opening the orders screen gets a proper refusal
- `integration/sessions.spec.ts` customers only see their own cart and orders
- `integration/sessions.spec.ts` a guest cart is merged into the saved cart at sign-in
- `integration/sessions.spec.ts` a forgotten password is replaced through the e-mailed link
- `integration/sessions.spec.ts` a customer is kept out of the back office
- `e2e/account.spec.ts` profile changes are saved
- `e2e/account.spec.ts` the password can be changed, and the old one stops working
- `e2e/account.spec.ts` a new delivery address is offered at checkout
- `e2e/account.spec.ts` an address with an invalid postcode is refused
- `e2e/authentication.spec.ts` a visitor creates an account and is signed in
- `e2e/authentication.spec.ts` an address already registered is refused
- `e2e/authentication.spec.ts` a weak password cannot be submitted
- `e2e/authentication.spec.ts` a customer signs in, then out
- `e2e/authentication.spec.ts` a wrong password is refused
- `e2e/authentication.spec.ts` an unknown account is refused
- `e2e/authentication.spec.ts` the session is shared by a new tab
- `e2e/authentication.spec.ts` an expired session leads back to the login form

</details>

<details><summary>R06 Cart lost or corrupted</summary>

- `api/cart.spec.ts` adding the same product twice merges the lines
- `api/cart.spec.ts` quantity can be updated, and the line removed
- `api/cart.spec.ts` guest sessions do not see each other
- `api/cart.spec.ts` an unknown line cannot be updated
- `integration/sessions.spec.ts` a guest cart is merged into the saved cart at sign-in
- `e2e/cart.spec.ts` products added from their pages are totalled
- `e2e/cart.spec.ts` changing a quantity recalculates and is kept after a reload
- `e2e/cart.spec.ts` removing products one by one empties the cart
- `e2e/cart.spec.ts` the quantity stops at the available stock
- `e2e/cart.spec.ts` the cart of a customer survives signing out and in again
- `resilience/network-failures.spec.ts` a failed quantity update does not show a price that was never saved
- `resilience/network-failures.spec.ts` a cart emptied elsewhere is shown as empty

</details>

<details><summary>R07 Order lifecycle, refund or notification inconsistent</summary>

- `api/checkout.spec.ts` a bank transfer waits for the money and reserves the goods
- `api/orders.spec.ts` payment takes the goods out of stock
- `api/orders.spec.ts` processing -> completed leaves 7 in stock
- `api/orders.spec.ts` processing -> on-hold leaves 7 in stock
- `api/orders.spec.ts` processing -> cancelled leaves 10 in stock
- `api/orders.spec.ts` processing -> cancelled -> processing leaves 7 in stock
- `api/orders.spec.ts` processing -> cancelled -> cancelled leaves 10 in stock
- `api/orders.spec.ts` a partial refund keeps the order open and restocks the returned unit
- `api/orders.spec.ts` refunding the whole amount closes the order
- `api/orders.spec.ts` no more than the amount paid can be refunded
- `api/orders.spec.ts` an unknown status is rejected
- `integration/purchase-journey.spec.ts` a promotion bought in the browser is consistent in the back office
- `integration/purchase-journey.spec.ts` an order goes from purchase to partial refund, as seen by both sides
- `e2e/account.spec.ts` lists the orders of the customer with status and total
- `e2e/account.spec.ts` an unpaid order can be cancelled by its owner
- `e2e/account.spec.ts` a paid order cannot be cancelled by its owner

</details>

<details><summary>R08 Product cannot be found</summary>

- `api/catalog.spec.ts` pagination covers a category exactly once
- `api/catalog.spec.ts` page size -1 is out of bounds
- `api/catalog.spec.ts` page size 101 is out of bounds
- `api/catalog.spec.ts` price filter 800-800 returns prices [800]
- `api/catalog.spec.ts` price filter 801-1000 returns prices [1000]
- `api/catalog.spec.ts` price filter 1000-1399 returns prices [1000, 1200]
- `api/catalog.spec.ts` price filter 3401-9999 returns prices []
- `api/catalog.spec.ts` prices sort numerically, not alphabetically
- `api/catalog.spec.ts` search matches part of a name, whatever the case
- `api/catalog.spec.ts` an unmatched search is an empty page, not an error
- `api/catalog.spec.ts` sale and stock information is exposed
- `e2e/catalog.spec.ts` a visitor reaches a product through its category
- `e2e/catalog.spec.ts` sorting by price orders the whole category, not just the page
- `e2e/catalog.spec.ts` pagination splits a category without losing products
- `e2e/catalog.spec.ts` attribute filters combine across attributes
- `e2e/catalog.spec.ts` price and attribute filters apply together
- `e2e/catalog.spec.ts` several matches are listed
- `e2e/catalog.spec.ts` a single match opens the product directly
- `e2e/catalog.spec.ts` no match says so
- `e2e/mobile-navigation.spec.ts` the collapsed menu leads to the account
- `e2e/mobile-navigation.spec.ts` the product page fits the screen without horizontal scrolling

</details>

<details><summary>R09 Back-office change not reflected in the shop</summary>

- `api/products.spec.ts` a created product is sold on the storefront with the same data
- `api/products.spec.ts` a SKU identifies a single product
- `api/products.spec.ts` an unknown product type is rejected
- `api/products.spec.ts` stock status follows the stock quantity
- `api/products.spec.ts` a deleted product disappears from both APIs
- `api/products.spec.ts` deleting twice reports the product as missing
- `integration/back-office.spec.ts` a published product is for sale in its category
- `integration/back-office.spec.ts` a new price applies to the shop and to carts already filled
- `integration/back-office.spec.ts` stock set to zero stops the sale
- `integration/back-office.spec.ts` a promotion created by the manager works with its restriction

</details>

<details><summary>R10 Purchase path not accessible</summary>

- `accessibility/keyboard.spec.ts` the first Tab stops offer to skip the header
- `accessibility/keyboard.spec.ts` a product is added to the cart without a mouse
- `accessibility/keyboard.spec.ts` checkout errors are tied to their fields, and focus moves to the first
- `accessibility/keyboard.spec.ts` the image viewer traps the keyboard and closes with Escape
- `accessibility/pages.spec.ts` home
- `accessibility/pages.spec.ts` category with filters
- `accessibility/pages.spec.ts` product with variations
- `accessibility/pages.spec.ts` sign-in and registration
- `accessibility/pages.spec.ts` cart
- `accessibility/pages.spec.ts` checkout with field errors

</details>

<details><summary>R11 Key page visually broken</summary>

- `visual/storefront.spec.ts` site header
- `visual/storefront.spec.ts` category page
- `visual/storefront.spec.ts` product page with variations
- `visual/storefront.spec.ts` cart with a line
- `visual/storefront.spec.ts` checkout showing its errors
- `visual/storefront.spec.ts` sign-in and registration
- `visual/storefront.spec.ts` category page on a phone

</details>
