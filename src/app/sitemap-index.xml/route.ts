import { getRequestHostname } from "@/utils/canonical-origin";
import { resolveSitemapDomain } from "@/utils/sitemap-proxy";

export const revalidate = 3600;

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://api.horecastore.ae/api/"
).replace(/([^/])$/, "$1/");

const SITEMAP_FETCH_TIMEOUT_MS = 7000;

// Child sitemaps served from /sitemap-files/<name> (see that route).
const CHILD_SITEMAPS = [
  "pages",
  "categories",
  "blog",
  "brand",
  "image",
  ...Array.from({ length: 13 }, (_, i) => `products-${i + 1}`),
];

type Child = { loc: string; lastmod?: string };

/**
 * Reads a backend child sitemap and returns its newest <lastmod>, or null when
 * the file has no URLs. Empty child sitemaps are left out of the index: Search
 * Console reports them as errors and they waste crawl budget.
 */
async function inspectChild(
  name: string,
  domain: string,
  siteOrigin: string,
): Promise<Child | null> {
  try {
    const res = await fetch(
      `${API}frontend/${name}.xml?domain=${encodeURIComponent(domain)}`,
      {
        signal: AbortSignal.timeout(SITEMAP_FETCH_TIMEOUT_MS),
        headers: { "X-Site-Domain": domain },
        next: { revalidate: 3600 },
      },
    );
    if (!res.ok) return null;
    const xml = await res.text();
    if (!/<url>/i.test(xml)) return null;
    const dates = Array.from(xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g))
      .map((m) => Date.parse(m[1].trim()))
      .filter((n) => !Number.isNaN(n));
    const newest = dates.length ? new Date(Math.max(...dates)).toISOString() : undefined;
    return { loc: `${siteOrigin}/sitemap-files/${name}`, lastmod: newest };
  } catch {
    // On a backend error keep the entry (without lastmod) rather than
    // silently dropping thousands of product URLs from the index.
    return { loc: `${siteOrigin}/sitemap-files/${name}` };
  }
}

export async function GET(req: Request) {
  let fallbackHost = "";
  try {
    fallbackHost = new URL(req.url).hostname;
  } catch {}
  const requestHost = getRequestHostname(req.headers, fallbackHost);
  const domain = resolveSitemapDomain(requestHost);
  const siteOrigin = `https://${domain}`;

  const children = (
    await Promise.all(
      CHILD_SITEMAPS.map((name) => inspectChild(name, domain, siteOrigin)),
    )
  ).filter((c): c is Child => c !== null);

  // /sitemap.xml holds the home, blog, brands, faq and static pages; list it here
  // so the index (the sitemap declared in robots.txt) covers every URL.
  const entries: Child[] = [{ loc: `${siteOrigin}/sitemap.xml` }, ...children];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    ({ loc, lastmod }) =>
      `  <sitemap>\n    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""}\n  </sitemap>`,
  )
  .join("\n")}
</sitemapindex>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vary": "Host",
    },
  });
}
