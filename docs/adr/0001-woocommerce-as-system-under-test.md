# 1. WooCommerce as the system under test

**Context.** The project needs a real shop with an API, a database, taxes, promotions, stock, refunds and roles, that starts
from scratch on a laptop (8 GB of RAM) and on a CI runner.

**Options.**

- Magento Open Source: the richest, but needs OpenSearch and more than 4 GB of memory.
- Saleor, Medusa: modern APIs, but several services and a separately built storefront to maintain.
- PrestaShop: light, but its web service covers fewer business operations.
- WooCommerce: every required rule in the core, two complementary APIs, about 0.5 GB of memory in total.

**Decision.** WooCommerce with the Storefront theme, in a custom image with pinned versions.

**Consequences.** The environment is ready in about 2 minutes. Wishlists are not covered. Rules were read in the source code
when the documentation was silent.
