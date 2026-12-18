/**
 * Region of this build. This repository is the UAE storefront
 * (www.horecastore.ae).
 *
 * The configured site URL decides first: the www.horecastore.ae deployment is
 * built with NEXT_PUBLIC_REGION=US (verified on 2026-11-16: the live site
 * served the US homepage schema and US-priced Product schema after the first
 * SEO deploy), so the region variable alone cannot be trusted. Without a site
 * URL, UAE is the default and only an explicit US region switches to the US
 * site (compared case-insensitively; the README documents "uae").
 */
const REGION = (process.env.NEXT_PUBLIC_REGION ?? "").toUpperCase();
const CONFIGURED_SITE_URL =
  process.env.NEXT_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "";

function siteHost(url: string): string {
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return "";
  }
}

const CONFIGURED_HOST = siteHost(CONFIGURED_SITE_URL);

export const IS_UAE_REGION = CONFIGURED_HOST
  ? CONFIGURED_HOST.endsWith(".ae")
  : !(REGION === "US" || REGION === "USA");

const DEFAULT_SITE_URL = IS_UAE_REGION
  ? "https://www.horecastore.ae"
  : "https://www.thehorecastore.com";

function normalizeSiteUrl(raw: string): string {
  const trimmed = raw.replace(/\/$/, "");
  try {
    const parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    // Enforce www on production apex horecastore.ae so canonicals never split
    // between https://horecastore.ae and https://www.horecastore.ae.
    if (parsed.hostname.toLowerCase() === "horecastore.ae") {
      parsed.hostname = "www.horecastore.ae";
      parsed.protocol = "https:";
      parsed.port = "";
      return parsed.origin;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = normalizeSiteUrl(CONFIGURED_SITE_URL || DEFAULT_SITE_URL);

function normalizeCanonicalSegment(part: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(part).toLowerCase());
  } catch {
    return part.toLowerCase();
  }
}

/**
 * Build a clean, lowercase, query-param-free self-canonical URL on SITE_URL.
 * Strips query strings (?parent=..., etc.) and hash fragments.
 */
export function buildSelfCanonicalUrl(
  ...segments: (string | undefined | null)[]
): string {
  const cleanPath = segments
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .flatMap((s) => s.split("?")[0].split("#")[0].split("/"))
    .filter(Boolean)
    .map(normalizeCanonicalSegment)
    .join("/");
  return cleanPath ? `${SITE_URL}/${cleanPath}` : `${SITE_URL}/`;
}

/**
 * Country whose prices the store is listed in (AED for UAE, USD for US).
 * Structured data must always be built for this country, never for the
 * visitor's country: crawlers are geolocated too (Googlebot mostly crawls
 * from the US), and a converted amount labelled with the store currency is a
 * wrong price for Google Merchant Center and rich results.
 */
export const STORE_COUNTRY_CODE = IS_UAE_REGION ? "AE" : "US";
export const STORE_CURRENCY_CODE = IS_UAE_REGION ? "AED" : "USD";
export const STORE_COUNTRY_NAME = IS_UAE_REGION
  ? "United Arab Emirates"
  : "United States";

/**
 * Resolve the country code for SSR requests.
 * Strictly defaults to STORE_COUNTRY_CODE ("AE" on horecastore.ae) unless
 * middleware set x-country-code (which only differs on explicit user selection)
 * or the user explicitly saved a manual selection cookie (hc_cc_manual=1).
 */
export function resolveSsrCountryCode(
  reqHeaders?: { get(name: string): string | null } | null,
  cookieStore?: { get(name: string): { value: string } | undefined } | null,
): string {
  const fromHeader = reqHeaders?.get("x-country-code")?.trim();
  if (fromHeader && /^[A-Za-z]{2}$/.test(fromHeader)) {
    return fromHeader.toUpperCase();
  }
  const isManual = cookieStore?.get("hc_cc_manual")?.value === "1";
  const fromCookie = cookieStore?.get("hc_cc")?.value?.trim();
  if (isManual && fromCookie && /^[A-Za-z]{2}$/.test(fromCookie)) {
    return fromCookie.toUpperCase();
  }
  return STORE_COUNTRY_CODE;
}
