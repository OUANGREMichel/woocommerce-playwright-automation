# 2. An offline payment gateway

**Context.** Checkout tests need accepted, declined and failing payments, in parallel, without an account or network access.

**Options.** Stripe test mode (secrets, network, rate limits, iframes); mocking the checkout call in the browser (the backend
is no longer tested); a gateway plugin with test card numbers.

**Decision.** A small WooCommerce gateway whose outcome depends on the card number, as with the test cards of real providers.
It goes through the standard contract: order status, transaction id, refunds.

**Consequences.** The whole backend path is real and tests stay independent, since there is no global "outage" switch. The
integration with an actual provider (3-D Secure, webhooks) is not covered.
