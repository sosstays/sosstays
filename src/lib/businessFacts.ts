// Commercial facts referenced across marketing copy and the llms.txt feed.
// Single source of truth — update here, not at each call site.

export const COMMISSION_RANGE = "15–30%";
export const COMMISSION_RANGE_FULL = `${COMMISSION_RANGE} of gross booking revenue (nightly rate only, cleaning fees excluded)`;
export const COMMISSION_FROM = "15%";
export const MAINTENANCE_AUTHORITY_EUR = 250;

// Plain-English sentence for the pricing page and FAQ schema, so the
// wording never drifts from the numbers above.
export const COMMISSION_PLAIN = `Commission is ${COMMISSION_RANGE} of gross booking revenue (nightly rate only, cleaning fees excluded).`;

// Company identity and contact fallbacks, shown as plain text in the footer.
// The live values come from the Sanity siteSettings document; these are only
// used when a field there is empty.
export const LEGAL_NAME = "Power Rangers Ltd";
export const CRO_NUMBER = "746631";
export const DEFAULT_PHONE = "+353 89 480 1345";
