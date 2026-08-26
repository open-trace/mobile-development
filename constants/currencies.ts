// docs/api.md "Local currency" — well-formed but unsupported codes still return USD with
// localPricing.available:false, so this list is a UX shortlist, not a hard whitelist.
export const SUPPORTED_CURRENCIES = ['USD', 'KES', 'NGN', 'UGX', 'TZS', 'GHS', 'ZAR', 'XOF', 'XAF'] as const;
