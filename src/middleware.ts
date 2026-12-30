import { NextRequest, NextResponse } from "next/server";
import {
  getAuthCookieDomain,
  getBareHostname,
  getCanonicalHostname,
  getRequestHostname,
  getRequestProtocol,
  isLocalHost,
} from "@/utils/canonical-origin";
import { STORE_COUNTRY_CODE } from "@/utils/site-url";

const CUSTOMER_PROTECTED_ROUTES = ["/dashboard", "/checkout"];
const VENDOR_PROTECTED_ROUTES = ["/partner"];
const AUTH_ROUTES = [ "/forgot-password"];
const AUTH_MAX_MS = 259200 * 1000; // 72 hours
const NOINDEX_PREFIXES = [
  "/checkout",
  "/cart",
  "/account",
  "/dashboard",
  "/search",
];
const PRIVATE_NO_CACHE_PREFIXES = [
  "/cart",
  "/checkout",
  "/account",
  "/profile",
  "/orders",
  "/wishlist",
  "/quotes",
  "/dashboard",
  "/partner",
  "/payment",
  "/create-quotation",
  "/track-order",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/search",
];
const BOT_STRIP_QUERY_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "gad_source",
  "gad_campaignid",
  "srsltid",
  "parent",
];

function isPrivateNoCachePath(pathname: string): boolean {
  return PRIVATE_NO_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function hasCustomCurrencyOverride(request: NextRequest): boolean {
  if (request.nextUrl.searchParams.has(COUNTRY_QUERY_PARAM)) return true;
  if (request.cookies.get("hc_cc_manual")?.value === "1") return true;
  if (
    request.headers.get("x-country") ||
    request.headers.get("x-forced-country") ||
    request.headers.get("x-currency")
  ) {
    return true;
  }
  return false;
}
const BOT_USER_AGENT_RE =
  /Googlebot|bingbot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|PerplexityBot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|PageSpeed|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|Applebot|SemrushBot|AhrefsBot|Screaming Frog|bot\b|crawler|spider/i;

function isNoindexPath(pathname: string): boolean {
  return NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isCrawlerRequest(request: NextRequest): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return BOT_USER_AGENT_RE.test(ua);
}

function expireCookie(
  response: NextResponse,
  name: string,
  domain?: string,
) {
  response.cookies.set(name, "", {
    maxAge: 0,
    path: "/",
    ...(domain ? { domain } : {}),
  });
}

function clearAuthCookies(
  response: NextResponse,
  hostname?: string,
): NextResponse {
  const names = ["token", "login_time", "account_type"] as const;
  const domains = new Set<string | undefined>([undefined]);
  if (hostname && !isLocalHost(hostname)) {
    domains.add(hostname);
    domains.add(getBareHostname(hostname));
  }
  names.forEach((name) => {
    domains.forEach((domain) => expireCookie(response, name, domain));
  });
  return response;
}

const COUNTRY_QUERY_PARAM = "cc";

function isIsoCountry(value: string | null): value is string {
  return !!value && /^[A-Za-z]{2}$/.test(value);
}

function appendSetCookie(
  response: NextResponse,
  name: string,
  value: string,
  maxAge: number,
  domain?: string,
  secure = false,
) {
  const parts = [
    `${name}=${value}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "SameSite=Lax",
  ];
  if (domain) parts.push(`Domain=${domain}`);
  if (secure) parts.push("Secure");
  response.headers.append("Set-Cookie", parts.join("; "));
}

function persistCountryOnResponse(
  response: NextResponse,
  hostname: string,
  code: string,
  manual: boolean,
) {
  const maxAge = 60 * 60 * 24 * 365;
  const domain = getAuthCookieDomain(hostname);
  // HTTPS-only on real hosts; local dev (http://localhost) keeps working.
  const secure = !isLocalHost(hostname);
  appendSetCookie(response, "hc_cc", code, maxAge, undefined, secure);
  if (domain) appendSetCookie(response, "hc_cc", code, maxAge, domain, secure);
  if (manual) {
    appendSetCookie(response, "hc_cc_manual", "1", maxAge, undefined, secure);
    if (domain) appendSetCookie(response, "hc_cc_manual", "1", maxAge, domain, secure);
  }
}

/**
 * Resolve country code strictly without Geo-IP auto-switching:
 * - Crawlers/bots ALWAYS get STORE_COUNTRY_CODE ("AE" on horecastore.ae).
 * - Explicit `?cc=XX` query param (from the UI country switcher) sets country.
 * - Explicit user-selected cookie (`hc_cc` WITH `hc_cc_manual=1`) is honored.
 * - All other SSR and no-cookie requests strictly default to STORE_COUNTRY_CODE ("AE").
 */
function resolveCountryCode(request: NextRequest, isBot: boolean): string {
  if (isBot) return STORE_COUNTRY_CODE;

  const queryCountry = request.nextUrl.searchParams.get(COUNTRY_QUERY_PARAM);
  if (isIsoCountry(queryCountry)) return queryCountry.toUpperCase();

  const cookieCountry = request.cookies.get("hc_cc")?.value;
  const isManual = request.cookies.get("hc_cc_manual")?.value === "1";
  if (isManual && isIsoCountry(cookieCountry ?? null)) {
    return cookieCountry!.toUpperCase();
  }

  return STORE_COUNTRY_CODE;
}

function isPaymentGatewayReturn(request: NextRequest): boolean {
  const q = request.nextUrl.searchParams;
  return (
    q.has("encResp") ||
    q.has("response") ||
    q.get("success") === "1" ||
    q.get("success") === "0" ||
    q.has("transaction_id") ||
    q.has("order_no") ||
    q.has("order_number")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = getRequestHostname(request.headers, request.nextUrl.hostname);
  const proto = getRequestProtocol(request.headers, request.nextUrl.protocol);

  // Collapse http/https and www/non-www onto one origin before auth checks.
  // Payment gateways (and users) hit any of:
  // http://staging-uae..., https://www.staging-uae..., etc.
  const canonicalHost = getCanonicalHostname(hostname);
  if (proto !== "https" || canonicalHost !== hostname) {
    if (!isLocalHost(hostname)) {
      const url = request.nextUrl.clone();
      url.protocol = "https:";
      url.hostname = canonicalHost;
      url.port = "";
      return NextResponse.redirect(url, 308);
    }
  }

  const token        = request.cookies.get("token")?.value?.trim();
  const loginTimeStr = request.cookies.get("login_time")?.value;
  const accountType  = request.cookies.get("account_type")?.value;
  const isVendor     = accountType === "vendor";

  const loginTime    = loginTimeStr ? parseInt(loginTimeStr, 10) : null;
  const isTokenValid = !!token && !!loginTime && Date.now() - loginTime < AUTH_MAX_MS;
  const isCustomerProtected = CUSTOMER_PROTECTED_ROUTES.some((r) => pathname.startsWith(r));
  const isVendorProtected   = VENDOR_PROTECTED_ROUTES.some((r) => pathname.startsWith(r));
  const isAuthRoute  = AUTH_ROUTES.some((r) => pathname.startsWith(r));

  // Vendor-only pages: require a valid vendor session. A logged-out visitor
  // or a customer session gets sent to the vendor login instead.
  if (isVendorProtected && (!isTokenValid || !isVendor)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("type", "vendor");
    url.searchParams.set("redirect", pathname);
    return isTokenValid
      ? NextResponse.redirect(url)
      : clearAuthCookies(NextResponse.redirect(url), hostname);
  }

  // Customer-only pages: require a valid, non-vendor session. A vendor token
  // is valid but belongs to a different account type — these pages read from
  // the customer profile/redux state, which is never populated for a vendor
  // session, so letting them through here just renders a broken half-empty
  // page. Send vendor sessions to their own dashboard instead.
  if (isCustomerProtected) {
    const paymentReturn =
      pathname.startsWith("/checkout") && isPaymentGatewayReturn(request);

    if (!isTokenValid && !paymentReturn) {
      const url = new URL("/login", request.url);
      url.searchParams.set("redirect", pathname + request.nextUrl.search);
      // Do NOT clear cookies when none were sent — a CCAvenue/Touras return
      // often omits SameSite=Lax cookies; Set-Cookie max-age=0 would wipe
      // the real HTTPS session.
      const tokenExpired =
        !!token && !!loginTime && Date.now() - loginTime >= AUTH_MAX_MS;
      return tokenExpired
        ? clearAuthCookies(NextResponse.redirect(url), hostname)
        : NextResponse.redirect(url);
    }
    if (isTokenValid && isVendor) {
      return NextResponse.redirect(new URL("/partner/dashboard", request.url));
    }
  }

  if (isAuthRoute && isTokenValid) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Resolve store country without Geo-IP auto-switching and pass as request header.
  const isBot = isCrawlerRequest(request);

  // For crawlers/bots ONLY, strip tracking/junk query params via 308 redirect so
  // bots do not fragment CloudFront cache keys or trigger redundant SSR renders.
  // Human visitors keep all ad query params intact for client-side attribution & GA4.
  if (isBot && request.nextUrl.searchParams.size > 0) {
    const cleanUrl = request.nextUrl.clone();
    let stripped = false;
    for (const key of BOT_STRIP_QUERY_PARAMS) {
      if (cleanUrl.searchParams.has(key)) {
        cleanUrl.searchParams.delete(key);
        stripped = true;
      }
    }
    if (stripped) {
      return NextResponse.redirect(cleanUrl, 308);
    }
  }

  const countryCode = resolveCountryCode(request, isBot);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-country-code", countryCode);
  requestHeaders.set("x-pathname", pathname);

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  if (isNoindexPath(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  const queryCountry = request.nextUrl.searchParams.get(COUNTRY_QUERY_PARAM);
  const fromQuery = !isBot && isIsoCountry(queryCountry);
  const cookieCountry = request.cookies.get("hc_cc")?.value;
  const isManual =
    fromQuery || (!isBot && request.cookies.get("hc_cc_manual")?.value === "1");

  // Hard Safety Rule: NEVER allow CDN caching on private/mutation routes,
  // authenticated sessions, or explicit user-selected country/currency overrides.
  if (
    isPrivateNoCachePath(pathname) ||
    !!token ||
    (!isBot && hasCustomCurrencyOverride(request))
  ) {
    response.headers.set(
      "Cache-Control",
      "private, no-cache, no-store, max-age=0, must-revalidate",
    );
  }

  if (fromQuery) {
    persistCountryOnResponse(response, hostname, countryCode, true);
  } else if (!isBot && !isManual && cookieCountry && cookieCountry !== STORE_COUNTRY_CODE) {
    // Clear stale auto-detected Geo-IP cookies (e.g. hc_cc=SG/US/IN) so client
    // JS never reads a foreign currency when the user made no explicit choice.
    const domain = getAuthCookieDomain(hostname);
    expireCookie(response, "hc_cc");
    if (domain) expireCookie(response, "hc_cc", domain);
  }

  if (token && !isTokenValid) clearAuthCookies(response, hostname);

  return response;
}

export const config = {
  // Skip static assets, Next internals, API routes, sitemaps, and robots.txt
  // so they never invoke Amplify middleware compute.
  matcher: [
    "/((?!api|_next/static|_next/image|_next|_vercel|favicon\\.ico|robots\\.txt|sitemap\\.xml|sitemap-index\\.xml|sitemap-files|.*\\..*).*)",
  ],
};

// export const config = {
//   matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
// };
// // // import createMiddleware from 'next-intl/middleware';
// // // import { routing } from './src/i18n/routing';
// // // import { NextRequest } from 'next/server';

// // // const intlMiddleware = createMiddleware(routing);

// // // export default function middleware(request: NextRequest) {
// // //   console.log('🔥 Middleware running! Path:', request.nextUrl.pathname);
// // //   return intlMiddleware(request);
// // // }

// // // export const config = {
// // //   matcher: ['/', '/(ar|en)/:path*', '/((?!_next|api|_vercel|.*\\..*).*)'  ]
// // // };

// // import createMiddleware from 'next-intl/middleware';
// // import { routing } from './src/i18n/routing';
// // import { NextRequest } from 'next/server';

// // const intlMiddleware = createMiddleware(routing);

// // export default function middleware(request: NextRequest) {
// //   const pathname = request.nextUrl.pathname;
  
// //   // /en ko / pe redirect karo
// //   if (pathname.startsWith('/en')) {
// //     const newPath = pathname.replace('/en', '') || '/';
// //     return Response.redirect(new URL(newPath, request.url));
// //   }
  
// //   return intlMiddleware(request);
// // }

// // export const config = {
// //   matcher: ['/', '/(ar|en)/:path*', '/((?!_next|api|_vercel|.*\\..*).*)'  ]
// // };


// // src/middleware.ts
// import createMiddleware from "next-intl/middleware";

// export default createMiddleware({
//   // Supported locales
//   locales: ["en", "ar"],

//   // Default locale
//   defaultLocale: "en",

//   // URL prefix strategy:
//   // "always"  → /en/...  /ar/...
//   // "as-needed" → / (default locale no prefix), /ar/...
//   localePrefix: "as-needed" // Yeh ensure karta hai /en/ prefix rahe
// });

// export const config = {
//   // Middleware sirf in paths pe chalega
//   // API routes, static files, _next ko SKIP karo
//   matcher: [
//     // Match all pathnames except:
//     "/((?!api|_next|_vercel|.*\\..*).*)",
//   ],
// };

// import createMiddleware from "next-intl/middleware";
// import { NextRequest } from "next/server";

// const intlMiddleware = createMiddleware({
//   locales: ["en", "ar"],
//   defaultLocale: "en",
//   localePrefix: "never", // Koi bhi /en/ ya /ar/ prefix nahi
// });

// export default function middleware(request: NextRequest) {
//   return intlMiddleware(request);
// }

// export const config = {
//   matcher: [
//     "/((?!api|_next|_vercel|.*\\..*).*)",
//   ],
// };





// import { NextRequest, NextResponse } from "next/server";

// export default function middleware(request: NextRequest) {
//   return NextResponse.next(); // Kuch mat karo, bas pass karo
// }

// export const config = {
//   matcher: [
//     "/((?!api|_next|_vercel|.*\\..*).*)",
//   ],
// };

// import { NextRequest, NextResponse } from 'next/server';

// export default function middleware(_request: NextRequest) {
//   return NextResponse.next();
// }

// export const config = {
//   matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
// };






































///////////////////////////////////////////////////////////////




























// import { NextRequest, NextResponse } from "next/server";

// const PROTECTED_ROUTES = ["/dashboard", "/checkout", "/create-quotation"];
// const AUTH_ROUTES = [ "/forgot-password"];
// const AUTH_MAX_MS = 259200 * 1000; // 72 hours
// function clearAuthCookies(response: NextResponse): NextResponse {
//   response.cookies.set("token", "", { maxAge: 0, path: "/" });
//   response.cookies.set("login_time", "", { maxAge: 0, path: "/" });
//   return response;
// }

// // In-memory IP cache — avoids calling ip-api on every request
// const ipCache = new Map<string, { country: string; expires: number }>();
// const IP_CACHE_MS = 10 * 60 * 1000; // 10 minutes

// async function resolveCountryCode(request: NextRequest): Promise<string> {
//   // Vercel/Cloudflare inject geo header — zero latency, no API call needed
//   const geoCountry = request.headers.get("x-vercel-ip-country")
//     ?? request.headers.get("cf-ipcountry");
//   if (geoCountry && geoCountry !== "XX") return geoCountry;

//   // Cookie check — skips any network call on repeat visits
//   const cookieCountry = request.cookies.get("hc_cc")?.value;
//   if (cookieCountry) return cookieCountry;

//   const forwarded = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
//   const userIp    = forwarded?.split(",")[0]?.trim();

//   if (userIp) {
//     const cached = ipCache.get(userIp);
//     if (cached && Date.now() < cached.expires) return cached.country;

//     try {
//       // 400ms hard timeout — never block the request more than this
//       const controller = new AbortController();
//       const tid = setTimeout(() => controller.abort(), 400);
//       const res  = await fetch(`http://ip-api.com/json/${userIp}?fields=status,countryCode`, {
//         signal: controller.signal,
//       });
//       clearTimeout(tid);
//       const data = await res.json();
//       if (data.status === "success" && data.countryCode) {
//         ipCache.set(userIp, { country: data.countryCode, expires: Date.now() + IP_CACHE_MS });
//         return data.countryCode;
//       }
//     } catch {}
//   }

//   return "IN";
// }

// export async function middleware(request: NextRequest) {
//   const { pathname } = request.nextUrl;
//   const token        = request.cookies.get("token")?.value?.trim();
//   const loginTimeStr = request.cookies.get("login_time")?.value;

//   const loginTime    = loginTimeStr ? parseInt(loginTimeStr, 10) : null;
//   const isTokenValid = !!token && !!loginTime && Date.now() - loginTime < AUTH_MAX_MS;
//   const isProtected  = PROTECTED_ROUTES.some((r) => pathname.startsWith(r));
//   const isAuthRoute  = AUTH_ROUTES.some((r) => pathname.startsWith(r));

//   if (isProtected && !isTokenValid) {
//     const url = new URL("/login", request.url);
//     url.searchParams.set("redirect", pathname);
//     return clearAuthCookies(NextResponse.redirect(url));
//   }

//   if (isAuthRoute && isTokenValid) {
//     return NextResponse.redirect(new URL("/", request.url));
//   }

//   // Detect country and pass as request header so SSR reads it in the same request
//   const countryCode   = await resolveCountryCode(request);
//   const requestHeaders = new Headers(request.headers);
//   requestHeaders.set("x-country-code", countryCode);

//   const response = NextResponse.next({ request: { headers: requestHeaders } });

//   // Also set cookie so future requests skip the API call
//   if (!request.cookies.get("hc_cc")?.value) {
//     response.cookies.set("hc_cc", countryCode, { maxAge: 60 * 60 * 24 * 3, path: "/", sameSite: "lax" });
//   }

//   if (token && !isTokenValid) clearAuthCookies(response);

//   return response;
// }

// export const config = {
//   matcher: ["/((?!api|_next|_vercel|.*\\..*).*)",],
// };

// // export const config = {
// //   matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
// // };
// // // // import createMiddleware from 'next-intl/middleware';
// // // // import { routing } from './src/i18n/routing';
// // // // import { NextRequest } from 'next/server';

// // // // const intlMiddleware = createMiddleware(routing);

// // // // export default function middleware(request: NextRequest) {
// // // //   console.log('🔥 Middleware running! Path:', request.nextUrl.pathname);
// // // //   return intlMiddleware(request);
// // // // }

// // // // export const config = {
// // // //   matcher: ['/', '/(ar|en)/:path*', '/((?!_next|api|_vercel|.*\\..*).*)'  ]
// // // // };

// // // import createMiddleware from 'next-intl/middleware';
// // // import { routing } from './src/i18n/routing';
// // // import { NextRequest } from 'next/server';

// // // const intlMiddleware = createMiddleware(routing);

// // // export default function middleware(request: NextRequest) {
// // //   const pathname = request.nextUrl.pathname;
  
// // //   // /en ko / pe redirect karo
// // //   if (pathname.startsWith('/en')) {
// // //     const newPath = pathname.replace('/en', '') || '/';
// // //     return Response.redirect(new URL(newPath, request.url));
// // //   }
  
// // //   return intlMiddleware(request);
// // // }

// // // export const config = {
// // //   matcher: ['/', '/(ar|en)/:path*', '/((?!_next|api|_vercel|.*\\..*).*)'  ]
// // // };


// // // src/middleware.ts
// // import createMiddleware from "next-intl/middleware";

// // export default createMiddleware({
// //   // Supported locales
// //   locales: ["en", "ar"],

// //   // Default locale
// //   defaultLocale: "en",

// //   // URL prefix strategy:
// //   // "always"  → /en/...  /ar/...
// //   // "as-needed" → / (default locale no prefix), /ar/...
// //   localePrefix: "as-needed" // Yeh ensure karta hai /en/ prefix rahe
// // });

// // export const config = {
// //   // Middleware sirf in paths pe chalega
// //   // API routes, static files, _next ko SKIP karo
// //   matcher: [
// //     // Match all pathnames except:
// //     "/((?!api|_next|_vercel|.*\\..*).*)",
// //   ],
// // };

// // import createMiddleware from "next-intl/middleware";
// // import { NextRequest } from "next/server";

// // const intlMiddleware = createMiddleware({
// //   locales: ["en", "ar"],
// //   defaultLocale: "en",
// //   localePrefix: "never", // Koi bhi /en/ ya /ar/ prefix nahi
// // });

// // export default function middleware(request: NextRequest) {
// //   return intlMiddleware(request);
// // }

// // export const config = {
// //   matcher: [
// //     "/((?!api|_next|_vercel|.*\\..*).*)",
// //   ],
// // };





// // import { NextRequest, NextResponse } from "next/server";

// // export default function middleware(request: NextRequest) {
// //   return NextResponse.next(); // Kuch mat karo, bas pass karo
// // }

// // export const config = {
// //   matcher: [
// //     "/((?!api|_next|_vercel|.*\\..*).*)",
// //   ],
// // };

// // import { NextRequest, NextResponse } from 'next/server';

// // export default function middleware(_request: NextRequest) {
// //   return NextResponse.next();
// // }

// // export const config = {
// //   matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
// // };

