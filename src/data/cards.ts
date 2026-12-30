/** Outcomes are bound to the number by the sandbox gateway, so parallel tests cannot interfere. */
export const cards = {
  approved: '4242 4242 4242 4242',
  declined: '4000 0000 0000 0002',
  providerUnavailable: '4000 0000 0000 0119',
  invalid: '1234',
} as const;
