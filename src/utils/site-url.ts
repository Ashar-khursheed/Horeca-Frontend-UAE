/**
 * Region of this build. This branch is the Oman storefront
 * (horecastoreoman.com).
 *
 * The configured site URL decides first. Without a site URL, Oman is the
 * default and only an explicit US region switches to the US site.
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

const IS_US_HOST =
  CONFIGURED_HOST === "thehorecastore.com" ||
  CONFIGURED_HOST.endsWith(".thehorecastore.com");

export const IS_OMAN_REGION = CONFIGURED_HOST
  ? !IS_US_HOST
  : !(REGION === "US" || REGION === "USA");

/** Older call sites still import this name. On this branch it means the Oman store. */
export const IS_UAE_REGION = IS_OMAN_REGION;

const DEFAULT_SITE_URL = IS_OMAN_REGION
  ? "https://horecastoreoman.com"
  : "https://www.thehorecastore.com";

export const SITE_URL = (CONFIGURED_SITE_URL || DEFAULT_SITE_URL).replace(
  /\/$/,
  "",
);

/**
 * Country whose prices the store is listed in (OMR for Oman, USD for US).
 * Structured data must always be built for this country, never for the
 * visitor's country: crawlers are geolocated too, and a converted amount
 * labelled with the store currency is a wrong price.
 */
export const STORE_COUNTRY_CODE = IS_OMAN_REGION ? "OM" : "US";
export const STORE_CURRENCY = IS_OMAN_REGION ? "OMR" : "USD";
