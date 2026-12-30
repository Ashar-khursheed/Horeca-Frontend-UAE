import { revalidate } from ".";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://apius.thehorecastore.co/api/"
).replace(/([^/])$/, "$1/");

export const SITEMAP_DOMAIN = "horecastoreoman.com";
export const SITEMAP_SITE_URL = "https://www.horecastoreoman.com";
export const SITEMAP_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";

export function buildBackendSitemapUrl(backendPath: string): string {
  const separator = backendPath.includes("?") ? "&" : "?";
  return `${API}${backendPath}${separator}domain=${SITEMAP_DOMAIN}`;
}

export async function fetchBackendSitemapXml(
  backendPath: string,
): Promise<Response> {
  return fetch(buildBackendSitemapUrl(backendPath), {
    signal: AbortSignal.timeout(8000),
    headers: {
      "X-Site-Domain": SITEMAP_DOMAIN,
    },
    next: { revalidate },
  });
}

export function rewriteSitemapXmlDomain(xml: string): string {
  return xml.replace(
    /https?:\/\/(?:www\.)?(?:horecastore\.ae|horecastoreoman\.com)\b/gi,
    SITEMAP_SITE_URL,
  );
}

export async function proxyXml(backendPath: string): Promise<Response> {
  try {
    const res = await fetchBackendSitemapXml(backendPath);
    if (!res.ok) {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`,
        {
          status: 200,
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        },
      );
    }
    const xml = rewriteSitemapXmlDomain(await res.text());
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": SITEMAP_CACHE_CONTROL,
      },
    });
  } catch {
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`,
      {
        status: 200,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      },
    );
  }
}
