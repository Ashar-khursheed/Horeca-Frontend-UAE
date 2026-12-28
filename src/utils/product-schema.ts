/**
 * Clean-up for the Product JSON-LD that the API returns in `seo.seo_schema`.
 *
 * - `offers.url` is set to the page's canonical URL (the API sometimes points
 *   it at a different category path).
 * - `priceValidUntil` is dropped when it is already in the past: an expired
 *   date tells Google the price is no longer valid.
 *
 * - When `page` is given, price and currency are overwritten with what the
 *   page shows (the stored schema carries a stale AED price, often 0).
 */

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasType(node: Json, type: string): boolean {
  const t = node["@type"];
  return t === type || (Array.isArray(t) && t.includes(type));
}

export type PagePrice = {
  /** Price exactly as shown on the page (sale price when there is one). */
  price: number;
  /** ISO code of the currency shown on the page, e.g. "OMR". */
  currency: string;
  inStock?: boolean;
};

const REGION_FIELDS = ["addressCountry", "applicableCountry"];

function applyPagePrice(offer: Json, page: PagePrice): void {
  offer.priceCurrency = page.currency;
  offer.price = page.price;
  if (Array.isArray(offer.priceSpecification)) {
    for (const spec of offer.priceSpecification) {
      if (isObject(spec)) {
        spec.priceCurrency = page.currency;
        spec.price = page.price;
      }
    }
  }
  if (page.inStock !== undefined) {
    offer.availability = page.inStock
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";
  }
  // The stored schema was written for the UAE store (country "AE").
  const fixCountry = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(fixCountry);
    if (!isObject(node)) return;
    for (const [k, v] of Object.entries(node)) {
      if (REGION_FIELDS.includes(k) && v === "AE") node[k] = "OM";
      else fixCountry(v);
    }
  };
  fixCountry(offer.shippingDetails);
  fixCountry(offer.hasMerchantReturnPolicy);
}

function cleanOffer(
  offer: unknown,
  canonicalUrl: string,
  today: string,
  page?: PagePrice,
): void {
  if (!isObject(offer)) return;
  offer.url = canonicalUrl;
  if (page) applyPagePrice(offer, page);
  const validUntil = offer.priceValidUntil;
  if (typeof validUntil === "string" && validUntil.slice(0, 10) < today) {
    delete offer.priceValidUntil;
  }
}

function cleanProduct(
  node: Json,
  canonicalUrl: string,
  today: string,
  page?: PagePrice,
): void {
  // A price of 0 (or none) is not a valid offer: drop it instead of
  // publishing "price 0".
  if (page && !(page.price > 0)) {
    delete node.offers;
    return;
  }
  const offers = node.offers;
  const list = Array.isArray(offers) ? offers : [offers];
  for (const offer of list) {
    cleanOffer(offer, canonicalUrl, today, page);
    // AggregateOffer nests its offers one level deeper.
    if (isObject(offer) && offer.offers) {
      const nested = Array.isArray(offer.offers)
        ? offer.offers
        : [offer.offers];
      for (const n of nested) cleanOffer(n, canonicalUrl, today, page);
    }
  }
}

export function normalizeProductSchema(
  schema: unknown,
  canonicalUrl: string,
  page?: PagePrice,
  locale?: string,
): unknown {
  if (!schema) return schema;

  let parsed: unknown = schema;
  if (typeof schema === "string") {
    try {
      parsed = JSON.parse(schema);
    } catch {
      return schema; // leave unparseable input untouched
    }
  }

  // The API stores the schema per language: { en: {...}, ar: {...} }.
  // Emit only the one matching the page language.
  if (isObject(parsed) && !parsed["@type"] && !parsed["@graph"]) {
    const localized = parsed[locale ?? "en"] ?? parsed.en ?? parsed.ar;
    if (localized) parsed = localized;
  }

  const today = new Date().toISOString().slice(0, 10);
  const roots = Array.isArray(parsed) ? parsed : [parsed];
  for (const root of roots) {
    if (!isObject(root)) continue;
    const nodes = Array.isArray(root["@graph"]) ? root["@graph"] : [root];
    for (const node of nodes) {
      if (isObject(node) && hasType(node, "Product")) {
        cleanProduct(node, canonicalUrl, today, page);
      }
    }
  }
  return parsed;
}
