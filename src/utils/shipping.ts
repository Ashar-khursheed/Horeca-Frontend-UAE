import type { DefaultAddressCache } from "./locationStorage";

/** Oman: product subtotal must be at least this (OMR) to place an order. */
export const OMAN_MIN_ORDER = 10;
/** Saudi Arabia: product subtotal must be at least this to place an order. */
export const SAUDI_MIN_ORDER = 2000;
/** Oman: flat 4 OMR shipping when subtotal is below 50; free at 50+. */
export const OMAN_FREE_SHIPPING_MIN = 50;
export const OMAN_FLAT_SHIPPING = 4;

export function isSaudiMarket(opts?: {
  countryName?: string | null;
  countryCode?: string | null;
}): boolean {
  const name = (opts?.countryName ?? "").toLowerCase();
  const code = (opts?.countryCode ?? "").toLowerCase();
  return name.includes("saudi") || code === "sa";
}

export function getMarketMinOrder(opts?: {
  countryName?: string | null;
  countryCode?: string | null;
  currencySymbol?: string | null;
}): number {
  if (isSaudiMarket(opts)) return SAUDI_MIN_ORDER;
  if (isOmanShippingMarket(opts)) return OMAN_MIN_ORDER;
  return 0;
}

export function getMinOrderRemaining(subtotal: number, minOrder: number): number {
  if (!(minOrder > 0)) return 0;
  return Math.max(0, minOrder - (Number(subtotal) || 0));
}

export function meetsMinOrder(subtotal: number, minOrder: number): boolean {
  if (!(minOrder > 0)) return true;
  return (Number(subtotal) || 0) >= minOrder;
}

export function getOmanMinOrderRemaining(subtotal: number): number {
  return getMinOrderRemaining(subtotal, OMAN_MIN_ORDER);
}

export function meetsOmanMinOrder(subtotal: number): boolean {
  return meetsMinOrder(subtotal, OMAN_MIN_ORDER);
}

export function isOmanShippingMarket(opts?: {
  countryName?: string | null;
  countryCode?: string | null;
  currencySymbol?: string | null;
}): boolean {
  const region = (process.env.NEXT_PUBLIC_REGION ?? "").toUpperCase();
  const cur = (opts?.currencySymbol ?? "").trim();
  if (region === "OMAN" || region === "OM") return true;
  if (cur === "OMR" || cur === "ر.ع." || cur === "ر.ع") return true;
  if (region === "US" || region === "USA") return false;
  const name = (opts?.countryName ?? "").toLowerCase();
  const code = (opts?.countryCode ?? "").toLowerCase();
  return name.includes("oman") || code === "om";
}

export function getOmanOrderShipping(subtotal: number): number {
  if (!(subtotal > 0)) return 0;
  return subtotal < OMAN_FREE_SHIPPING_MIN ? OMAN_FLAT_SHIPPING : 0;
}

const usChargeByLocation = (city: string, regionName: string): number => {
  const c = (city ?? "").toLowerCase().trim();
  const r = (regionName ?? "").toLowerCase().trim();
  if (c === "houston") return 99;
  if (r === "texas" || r === "tx") return 199;
  return 299;
};

/**
 * Shipping charge from IP-detected location:
 *  Non-US country → 0 (free)
 *  US Houston     → $99
 *  US Texas       → $199
 *  US other       → $299
 */
export const getShippingCharge = (
  city: string,
  regionName: string,
  countryCode: string,
): number => {
  const co = (countryCode ?? "").toLowerCase().trim();
  const isUS = co === "us" || co === "united states";
  if (!isUS) return 0;
  return usChargeByLocation(city, regionName);
};

/**
 * Shipping charge from the logged-in user's saved default address (hc_default_address).
 * Uses address country name to decide US vs non-US tiers.
 */
export const getShippingChargeFromAddress = (addr: DefaultAddressCache): number => {
  const countryName = (addr.related_country?.name ?? addr.country ?? "").toLowerCase().trim();
  const isUS = countryName === "united states" || countryName === "us";
  if (!isUS) return 0;
  const city = addr.related_city?.name ?? addr.city ?? "";
  const state = addr.related_state?.name ?? addr.state ?? "";
  return usChargeByLocation(city, state);
};
