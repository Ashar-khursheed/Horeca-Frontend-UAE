import { getAuthCookieDomain } from "@/utils/canonical-origin";
import { getLocationData, setLocationData, type LocationData } from "@/utils/locationStorage";
import { STORE_COUNTRY_CODE } from "@/utils/site-url";

const FALLBACK = STORE_COUNTRY_CODE;
const COOKIE_NAME = "hc_cc";
const MANUAL_COOKIE = "hc_cc_manual";
const MANUAL_KEY = "hc_country_manual";
export const COUNTRY_QUERY_PARAM = "cc";

// SSR: never auto-switches via Geo-IP. Honors only an explicit cookie value
// passed by the caller or defaults strictly to STORE_COUNTRY_CODE ("AE").
export async function getCountryCodeSSR(_userIp?: string, cookieValue?: string): Promise<string> {
  if (cookieValue && /^[A-Za-z]{2}$/.test(cookieValue)) {
    return cookieValue.toUpperCase();
  }
  return FALLBACK;
}

const CC_KEY      = "hc_country_code";
const CC_TIME_KEY = "hc_country_code_time";

export function readCountryCookie(): string | null {
  if (typeof window === "undefined") return null;
  const raw = document.cookie
    .split(";")
    .find((c) => c.trim().startsWith(`${COOKIE_NAME}=`))
    ?.split("=")[1]
    ?.trim();
  return raw || null;
}

export function isManualCountry(): boolean {
  if (typeof window === "undefined") return false;
  return (
    localStorage.getItem(MANUAL_KEY) === "1" ||
    document.cookie.split(";").some((c) => c.trim() === `${MANUAL_COOKIE}=1`)
  );
}

function writeCookie(name: string, value: string, maxAge: number) {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  const parent = getAuthCookieDomain(window.location.hostname);
  // Host-only first — iOS/Safari keeps a separate host cookie from Domain=.
  // Writing only Domain= leaves the old host cookie, and the server reads that.
  document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax${secure}`;
  if (parent) {
    document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax; Domain=${parent}${secure}`;
  }
}

function writeCountryCookie(code: string, maxAge = 3600) {
  writeCookie(COOKIE_NAME, code, maxAge);
}

export function persistSelectedCountry(name: string, code: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CC_KEY, code);
    localStorage.setItem(CC_TIME_KEY, Date.now().toString());
    localStorage.setItem(MANUAL_KEY, "1");
  } catch {
    // Private mode on iOS can throw; cookies still carry the country.
  }
  writeCountryCookie(code, 60 * 60 * 24 * 365);
  writeCookie(MANUAL_COOKIE, "1", 60 * 60 * 24 * 365);

  const prev = getLocationData();
  const sameCountry = prev?.country?.toLowerCase() === name.toLowerCase();
  const next: LocationData = {
    status: prev?.status ?? "success",
    country: name,
    countryCode: code,
    region: sameCountry ? (prev?.region ?? "") : "",
    regionName: sameCountry ? (prev?.regionName ?? "") : "",
    city: sameCountry ? (prev?.city ?? "") : "",
    zip: sameCountry ? (prev?.zip ?? "") : "",
    lat: prev?.lat ?? 0,
    lon: prev?.lon ?? 0,
    timezone: prev?.timezone ?? "",
    isp: prev?.isp ?? "",
    org: prev?.org ?? "",
    as: prev?.as ?? "",
    query: prev?.query ?? "",
  };
  try {
    setLocationData(next);
  } catch {
    // ignore storage failures
  }
}

/** iOS Safari caches location.reload(); a new URL forces a real network fetch. */
export function reloadForCountry(code: string, href?: string) {
  if (typeof window === "undefined") return;
  const url = new URL(href || window.location.href, window.location.origin);
  url.searchParams.set(COUNTRY_QUERY_PARAM, code.toUpperCase());
  url.searchParams.delete("_rsc");
  window.location.replace(url.pathname + url.search + url.hash);
}

export function stripCountryQueryFromUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(COUNTRY_QUERY_PARAM)) return;
  url.searchParams.delete(COUNTRY_QUERY_PARAM);
  window.history.replaceState(
    window.history.state,
    "",
    url.pathname + url.search + url.hash,
  );
}

// Client: returns explicit user-selected country if manually chosen, otherwise
// strictly defaults to STORE_COUNTRY_CODE ("AE" on horecastore.ae) without Geo-IP switching.
export async function getCountryCodeClient(): Promise<string> {
  try {
    if (isManualCountry()) {
      const manualCode = localStorage.getItem(CC_KEY) || readCountryCookie();
      if (manualCode && /^[A-Za-z]{2}$/.test(manualCode)) {
        return manualCode.toUpperCase();
      }
    }
    return FALLBACK;
  } catch {
    return FALLBACK;
  }
}
