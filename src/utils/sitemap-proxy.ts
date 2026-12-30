import { getCanonicalHostname, isLocalHost } from "@/utils/canonical-origin";
import { SITE_URL } from "@/utils/site-url";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://api.horecastore.ae/api/"
).replace(/([^/])$/, "$1/");

const SITEMAP_REVALIDATE_SECONDS = 3600;
const SITEMAP_FETCH_TIMEOUT_MS = 7000;

export function resolveSitemapDomain(requestHost?: string | null): string {
  if (requestHost && !isLocalHost(requestHost)) {
    return getCanonicalHostname(requestHost);
  }
  try {
    return new URL(SITE_URL).hostname;
  } catch {
    return "www.horecastore.ae";
  }
}

export async function proxyXml(
  backendPath: string,
  requestHost?: string | null,
): Promise<Response> {
  const domain = resolveSitemapDomain(requestHost);
  const sep = backendPath.includes("?") ? "&" : "?";
  const upstreamUrl = `${API}${backendPath}${sep}domain=${encodeURIComponent(domain)}`;

  try {
    const res = await fetch(upstreamUrl, {
      signal: AbortSignal.timeout(SITEMAP_FETCH_TIMEOUT_MS),
      headers: {
        "X-Site-Domain": domain,
      },
      next: { revalidate: SITEMAP_REVALIDATE_SECONDS },
    });
    if (!res.ok) {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`,
        {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Vary": "Host",
          },
        },
      );
    }
    const xml = await res.text();
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "Vary": "Host",
      },
    });
  } catch {
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`,
      {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Vary": "Host",
        },
      },
    );
  }
}
