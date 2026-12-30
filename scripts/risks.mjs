/** Business risks. Tests reference them by tag, e.g. `{ tag: '@R01' }`. */
export const risks = {
  R01: { priority: 'P0', title: 'Overselling or wrong stock' },
  R02: { priority: 'P0', title: 'Wrong amount charged (price, VAT, delivery)' },
  R03: { priority: 'P0', title: 'Payment failure losing or duplicating an order' },
  R04: { priority: 'P1', title: 'Promotion misapplied' },
  R05: { priority: 'P0', title: 'Account, session or data exposed to someone else' },
  R06: { priority: 'P1', title: 'Cart lost or corrupted' },
  R07: { priority: 'P1', title: 'Order lifecycle, refund or notification inconsistent' },
  R08: { priority: 'P1', title: 'Product cannot be found' },
  R09: { priority: 'P1', title: 'Back-office change not reflected in the shop' },
  R10: { priority: 'P2', title: 'Purchase path not accessible' },
  R11: { priority: 'P2', title: 'Key page visually broken' },
};
