/**
 * Feature flag controlling IPO Premium market data display (GMP, listing price, CMP, subscriptions).
 * Controlled via ENABLE_IPO_PREMIUM_FEATURES=true|false in web-portal/.env (defaults to false).
 */
const rawFlag =
  import.meta.env.ENABLE_IPO_PREMIUM_FEATURES ??
  import.meta.env.VITE_ENABLE_IPO_PREMIUM_FEATURES;

export const ENABLE_IPO_PREMIUM_FEATURES =
  String(rawFlag ?? 'false').trim().toLowerCase() === 'true';

export const ENABLE_IPO_PREMIUM_DATA = ENABLE_IPO_PREMIUM_FEATURES;

/**
 * Duration after which cached live current market price (CMP) is considered stale and re-fetched.
 */
export const CURRENT_PRICE_STALE_MS = 10 * 60 * 1000;
