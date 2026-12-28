/**
 * Removes internal commercial fields from API data before it reaches the
 * page. Anything passed to a component (or returned from a page) is
 * serialized into the public HTML, so supplier cost and supplier SKUs must
 * be dropped on the server, before the data is handed down.
 */
const PRIVATE_KEYS = new Set([
  "total_cost_per_item",
  "cost_per_item",
  "vendor_sku",
  "supplier_sku",
]);

export function stripPrivateFields<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripPrivateFields(v)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PRIVATE_KEYS.has(k)) continue;
      out[k] = stripPrivateFields(v);
    }
    return out as T;
  }
  return value;
}
