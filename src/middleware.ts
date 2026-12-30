import { NextRequest, NextResponse } from "next/server";
import { IS_OMAN_REGION, STORE_COUNTRY_CODE } from "@/utils/site-url";
import {
  getAuthCookieDomain,
  getBareHostname,
  getCanonicalHostname,
  getRequestHostname,
  getRequestProtocol,
  isLocalHost,
} from "@/utils/canonical-origin";

const CUSTOMER_PROTECTED_ROUTES = ["/dashboard", "/checkout"];
const VENDOR_PROTECTED_ROUTES = ["/partner"];
const AUTH_ROUTES = [ "/forgot-password"];
const AUTH_MAX_MS = 259200 * 1000; // 72 hours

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

// In-memory IP cache — avoids calling ip-api on every request
const ipCache = new Map<string, { country: string; expires: number }>();
const IP_CACHE_MS = 10 * 60 * 1000; // 10 minutes

const COUNTRY_QUERY_PARAM = "cc";

const TRACKING_QUERY_PARAMS = [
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
  "msclkid",
  "_gl",
  "mc_cid",
  "mc_eid",
];

const NO_CACHE_ROUTE_PREFIXES = [
  "/cart",
  "/checkout",
  "/account",
  "/profile",
  "/my-account",
  "/orders",
  "/wishlist",
  "/quotes",
  "/create-quotation",
  "/dashboard",
  "/partner",
  "/login",
  "/loginOrder",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/payment",
  "/thanks",
  "/track-order",
  "/compare",
  "/search",
  "/video-call",
  "/sales",
  "/api",
];

const BOT_UA_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|twitterbot|linkedinbot|whatsapp|applebot|lighthouse|semrush|ahrefs|mj12bot|dotbot|bytespider|gptbot|claudebot|perplexitybot/i;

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

async function resolveCountryCode(request: NextRequest): Promise<string> {
  // Oman storefront: every visitor (US included) gets Oman prices in OMR.
  if (IS_OMAN_REGION) return STORE_COUNTRY_CODE;

  const queryCountry = request.nextUrl.searchParams.get(COUNTRY_QUERY_PARAM);
  if (isIsoCountry(queryCountry)) return queryCountry.toUpperCase();

  const cookieCountry = request.cookies.get("hc_cc")?.value;
  const isManual = request.cookies.get("hc_cc_manual")?.value === "1";
  if (isManual && cookieCountry) return cookieCountry;

  // 1. CDN headers — zero latency, 100% accurate on production
  const geoCountry = request.headers.get("x-vercel-ip-country")
    ?? request.headers.get("cf-ipcountry");
  if (geoCountry && geoCountry !== "XX") return geoCountry;

  // 2. Cookie check — avoids slow API calls for returning visitors
  if (cookieCountry) return cookieCountry;

  // 3. Fallback to GeoIP by client IP (only when not localhost)
  const forwarded = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
  const userIp    = forwarded?.split(",")[0]?.trim();
  const isLocalhost = !userIp || userIp === "::1" || userIp === "127.0.0.1";

  if (!isLocalhost && userIp) {
    const cached = ipCache.get(userIp);
    if (cached && Date.now() < cached.expires) return cached.country;

    try {
      // 400ms hard timeout — never block the request more than this
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 400);
      const res  = await fetch(`http://ip-api.com/json/${userIp}?fields=status,countryCode`, {
        signal: controller.signal,
      });
      clearTimeout(tid);
      const data = await res.json();
      if (data.status === "success" && data.countryCode) {
        ipCache.set(userIp, { country: data.countryCode, expires: Date.now() + IP_CACHE_MS });
        return data.countryCode;
      }
    } catch {}
  }

  return "OM";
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

  const bareHost = hostname.replace(/^www\./, "");
  if (bareHost === "horecastore.ae") {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = "horecastoreoman.com";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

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

  // Detect country and pass as request header so SSR reads it in the same request
  const countryCode   = await resolveCountryCode(request);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-country-code", countryCode);
  requestHeaders.set("x-pathname", pathname);

  const isReadMethod = request.method === "GET" || request.method === "HEAD";
  const isNoCacheRoute = NO_CACHE_ROUTE_PREFIXES.some((p) =>
    pathname.startsWith(p),
  );

  // Strip tracking params (utm_*, fbclid, gclid, etc.) via internal rewrite
  // before SSR so SSR renders/caches do not fragment while preserving the
  // browser URL for client-side analytics attribution.
  const cleanUrl = request.nextUrl.clone();
  let strippedTracking = false;
  if (isReadMethod && !isNoCacheRoute) {
    for (const key of TRACKING_QUERY_PARAMS) {
      if (cleanUrl.searchParams.has(key)) {
        cleanUrl.searchParams.delete(key);
        strippedTracking = true;
      }
    }
  }

  const response = strippedTracking
    ? NextResponse.rewrite(cleanUrl, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });

  const queryCountry = request.nextUrl.searchParams.get(COUNTRY_QUERY_PARAM);
  const fromQuery = isIsoCountry(queryCountry);
  const cookieCountry = request.cookies.get("hc_cc")?.value;
  const isManual =
    fromQuery || request.cookies.get("hc_cc_manual")?.value === "1";
  const isBot = BOT_UA_RE.test(request.headers.get("user-agent") ?? "");

  // Skip Set-Cookie for bots on single-region Oman storefront so CDN can cache
  // public catalog responses without leaking or suppressing cookies.
  if (
    !(IS_OMAN_REGION && isBot) &&
    (fromQuery || cookieCountry !== countryCode)
  ) {
    persistCountryOnResponse(response, hostname, countryCode, isManual);
  }

  if (token && !isTokenValid) clearAuthCookies(response, hostname);

  // Safe CDN Cache-Control:
  // NEVER cache authenticated, currency/country-switched, or private routes,
  // and NEVER attach public s-maxage to responses that set cookies or carry
  // dynamic filter/pagination query params.
  const hasAuthCookie = Boolean(
    token ||
    request.cookies.get("account_type")?.value ||
    request.cookies.get("next-auth.session-token")?.value ||
    request.cookies.get("__Secure-next-auth.session-token")?.value,
  );
  const hasCustomCountryOrCurrency = Boolean(
    fromQuery ||
    isManual ||
    (cookieCountry && cookieCountry.toUpperCase() !== STORE_COUNTRY_CODE) ||
    request.headers.get("x-country") ||
    request.headers.get("x-forced-country") ||
    request.headers.get("x-currency"),
  );
  const hasSetCookie = response.headers.has("set-cookie");
  const hasDynamicQuery = Array.from(cleanUrl.searchParams.keys()).length > 0;

  if (hasAuthCookie || hasCustomCountryOrCurrency || isNoCacheRoute) {
    response.headers.set("Cache-Control", "private, no-store");
  } else if (isReadMethod && !hasSetCookie && !hasDynamicQuery) {
    response.headers.set(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)",],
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

