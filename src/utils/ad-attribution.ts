const STORAGE_KEY = "hc_ad_attribution";
const ATTRIBUTION_EVENT = "hc_ad_attribution_updated";
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Session fallback if localStorage is blocked (e.g. strict mobile private mode)
let memoryAttribution: AdAttribution | null = null;

export type AdPlatform = "google_ads" | "instagram_ads" | "meta_ads";
export type AdTag = "GADS" | "IG" | "META";

export interface AdAttribution {
  platform: AdPlatform;
  tag: AdTag;
  id: string;
  campaign: string;
  landingUrl: string;
  capturedAt: number;
}

const PAID_MEDIUM_RE = /cpc|ppc|paid|shopping/i;
const IG_SOURCE_RE = /^(instagram|ig)$/i;
const META_SOURCE_RE = /^(facebook|fb|meta)$/i;
const GOOGLE_SOURCE_RE = /^google$/i;
const REF_TAG_RE = /\[Ref:\s*(GADS|META|IG)(?::[^\]]+)?\]/i;
const URL_IN_TEXT_RE = /https?:\/\/\S+/i;

function getCleanCurrentPageUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return `${window.location.origin}${window.location.pathname}`;
  } catch {
    return "";
  }
}

/**
 * Inspect URL query params and classify paid ad clicks for Google Ads /
 * Google Shopping, Instagram Ads, and Meta / Facebook Ads.
 */
export function detectAdAttributionFromUrl(
  urlStr?: string,
): AdAttribution | null {
  if (typeof window === "undefined" && !urlStr) return null;

  let parsed: URL;
  try {
    parsed = new URL(urlStr ?? window.location.href);
  } catch {
    return null;
  }

  const q = parsed.searchParams;
  const gclid = q.get("gclid")?.trim() || "";
  const gbraid = q.get("gbraid")?.trim() || "";
  const wbraid = q.get("wbraid")?.trim() || "";
  const gadSource = q.get("gad_source")?.trim() || "";
  const srsltid = q.get("srsltid")?.trim() || "";
  const fbclid = q.get("fbclid")?.trim() || "";
  const utmSource = q.get("utm_source")?.trim() || "";
  const utmMedium = q.get("utm_medium")?.trim() || "";
  const utmCampaign = q.get("utm_campaign")?.trim() || "";

  const isPaidMedium = PAID_MEDIUM_RE.test(utmMedium);

  // 1. Google Ads / Google Shopping Feed
  const isGoogleAds =
    !!gclid ||
    !!gbraid ||
    !!wbraid ||
    !!gadSource ||
    (GOOGLE_SOURCE_RE.test(utmSource) && (isPaidMedium || !!srsltid));

  if (isGoogleAds) {
    return {
      platform: "google_ads",
      tag: "GADS",
      id: gclid || gbraid || wbraid || "",
      campaign: utmCampaign,
      landingUrl: parsed.href,
      capturedAt: Date.now(),
    };
  }

  // 2. Instagram Ads
  const isInstagramAds =
    IG_SOURCE_RE.test(utmSource) && (!!fbclid || isPaidMedium);

  if (isInstagramAds) {
    return {
      platform: "instagram_ads",
      tag: "IG",
      id: fbclid,
      campaign: utmCampaign,
      landingUrl: parsed.href,
      capturedAt: Date.now(),
    };
  }

  // 3. Meta / Facebook Ads
  const isMetaAds = !!fbclid || META_SOURCE_RE.test(utmSource);

  if (isMetaAds) {
    return {
      platform: "meta_ads",
      tag: "META",
      id: fbclid,
      campaign: utmCampaign,
      landingUrl: parsed.href,
      capturedAt: Date.now(),
    };
  }

  return null;
}

/**
 * Capture ad attribution from the current landing URL and persist it in
 * localStorage with a 7-day expiry. Only overwrites existing attribution when
 * a new ad click arrives.
 */
export function captureAdAttribution(): AdAttribution | null {
  if (typeof window === "undefined") return null;

  const detected = detectAdAttributionFromUrl(window.location.href);
  if (!detected) return getAdAttribution();

  memoryAttribution = detected;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(detected));
  } catch {
    // Ignore storage quota / private-mode errors — memoryAttribution still holds it
  }
  window.dispatchEvent(new Event(ATTRIBUTION_EVENT));

  return detected;
}

/**
 * Return valid (non-expired) ad attribution from localStorage, or null.
 */
export function getAdAttribution(): AdAttribution | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      if (memoryAttribution && Date.now() - memoryAttribution.capturedAt <= TTL_MS) {
        return memoryAttribution;
      }
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<AdAttribution>;
    if (
      !parsed ||
      typeof parsed.capturedAt !== "number" ||
      !parsed.tag ||
      !parsed.platform
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    if (Date.now() - parsed.capturedAt > TTL_MS) {
      localStorage.removeItem(STORAGE_KEY);
      memoryAttribution = null;
      return null;
    }

    memoryAttribution = parsed as AdAttribution;
    return parsed as AdAttribution;
  } catch {
    if (memoryAttribution && Date.now() - memoryAttribution.capturedAt <= TTL_MS) {
      return memoryAttribution;
    }
    return null;
  }
}

export function formatAttributionRef(attr: AdAttribution): string {
  if (attr.tag === "GADS" && attr.id) {
    return `[Ref: GADS:${attr.id.slice(0, 16)}]`;
  }
  return `[Ref: ${attr.tag}]`;
}

/**
 * Append the clean current page URL (`Page: ${origin + pathname}` when no URL
 * is already in the message) and, if valid ad attribution exists in
 * localStorage, append the ad ref tag (`[Ref: GADS...]`, `[Ref: META]`, or
 * `[Ref: IG]`). Organic/SEO/Direct visitors get only `Page: ${cleanUrl}` with
 * no ad ref tag.
 */
export function appendWhatsAppAttribution(messageText: string): string {
  let result = messageText.trimEnd();

  const cleanUrl = getCleanCurrentPageUrl();
  if (cleanUrl && !URL_IN_TEXT_RE.test(result)) {
    result = result ? `${result}\nPage: ${cleanUrl}` : `Page: ${cleanUrl}`;
  }

  const attr = getAdAttribution();
  if (attr && !REF_TAG_RE.test(result)) {
    const refTag = formatAttributionRef(attr);
    result = result ? `${result}\n${refTag}` : refTag;
  }

  return result;
}

/**
 * Build a WhatsApp link (`wa.me` or `api.whatsapp.com`) with the clean current
 * page URL and (when present) ad attribution appended to its `text` parameter.
 */
export function buildAttributedWhatsAppUrl(
  baseUrl: string,
  defaultMessage?: string,
): string {
  if (typeof window === "undefined") return baseUrl;

  try {
    const parsed = new URL(baseUrl);
    const existingText = parsed.searchParams.get("text") ?? defaultMessage ?? "";
    const attributedText = appendWhatsAppAttribution(existingText);
    if (attributedText) {
      parsed.searchParams.set("text", attributedText);
    }
    return parsed.toString();
  } catch {
    return baseUrl;
  }
}

export const AD_ATTRIBUTION_EVENT = ATTRIBUTION_EVENT;
