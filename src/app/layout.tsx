import { apiUrls } from "@/apis/api-endpoint";
import { makeApiCallSSR } from "@/apis/ssr-fetch";
import GlobalLayout from "@/layouts/global-layout";
import type { ApiCategory } from "@/utils/types";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import NextTopLoader from "nextjs-toploader";
import { cookies, headers } from "next/headers";

import { WebVitals } from "@/components/web-vitals/web-vitals";
import "./globals.css";
import CountryDetector from "@/components/country-detector";
import GlobalPrefetch from "@/components/global-prefetch";
import CustomScriptsRenderer from "@/components/custom-scripts-renderer";
import CanonicalOrigin from "@/components/canonical-origin";
import ForceClear from "@/components/force-clear";
import { revalidate } from "@/utils";
import PostHogProvider from "@/components/posthog-provider";
import { redirect } from "next/navigation";
import WhatsAppFloat from "@/components/whatsapp-float";

interface CustomScript {
  id: number;
  title: string;
  script_code: string;
  placement: string;
  is_active: boolean;
}

interface CustomScriptsResponse {
  success: boolean;
  data: {
    head_top: CustomScript[];
    head_bottom: CustomScript[];
    body_top: CustomScript[];
    body_bottom: CustomScript[];
  };
}

export const metadata = {
  metadataBase: new URL("https://horecastoreoman.com"),
  verification: {
    google: "i5Slm2IXBKQSZSie_4ILsRhWAc_6JkL3oK54tUM76K8",
  },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const isRTL = locale === "ar";

  // Read country code ONCE for the layout — the getLocale() call above already
  // makes this layout dynamic, so these extra reads cost nothing in terms of
  // rendering mode but do remove 6 redundant header/cookie reads that used to
  // happen inside every makeApiCallSSR call below.
  const [cookieStore, reqHeaders] = await Promise.all([cookies(), headers()]);
  const countryCode =
    reqHeaders.get("x-country-code") ??
    cookieStore.get("hc_cc")?.value ??
    "OM";

  // ── Redirect lookup ────────────────────────────────────────────────────────
  // Skip app feature routes — their paths embed per-session/dynamic tokens
  // (e.g. /cart/<generated-guest-id>) that will never match a configured
  // CMS redirect, so looking them up just wastes an uncacheable backend call
  // on every single visit.
  const NO_REDIRECT_LOOKUP_PREFIXES = [
    "/cart",
    "/checkout",
    "/payment",
    "/wishlist",
    "/track-order",
    "/create-quotation",
    "/dashboard",
    "/login",
    "/register",
    "/forgot-password",
    "/search",
  ];
  const pathname = reqHeaders.get("x-pathname");
  const skipRedirectLookup =
    !pathname ||
    pathname === "/" ||
    NO_REDIRECT_LOOKUP_PREFIXES.some((p) => pathname.startsWith(p));
  if (!skipRedirectLookup) {
    const redirectRes = await makeApiCallSSR<{ success: boolean; to: string }>(
      `redirects/from${pathname}`,
      {},
      { revalidate: 300, countryCode },
    );
    if (redirectRes?.success && redirectRes?.to) redirect(redirectRes.to);
  }

  const [navData, customScriptsData] = await Promise.all([
    makeApiCallSSR<{ data: ApiCategory[] }>(
      apiUrls.NavigationAPI,
      {},
      { revalidate: revalidate, countryCode },
    ),
    makeApiCallSSR<CustomScriptsResponse>(
      apiUrls.CUSTOM_SCRIPTS,
      {},
      { revalidate: revalidate, countryCode },
    ),
  ]);
  const navItemData = navData?.data ?? [];
  const scripts = customScriptsData?.data;

  return (
    <html lang={locale} dir={isRTL ? "rtl" : "ltr"} className="font-sans" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="preconnect" href="https://d1p9kdrbe10xzz.cloudfront.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://d1p9kdrbe10xzz.cloudfront.net" />
        <link rel="preconnect" href="https://pim.thehorecastore.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://pim.thehorecastore.co" />
        <link rel="preconnect" href="https://web.squarecdn.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://web.squarecdn.com" />
        <CustomScriptsRenderer scripts={scripts?.head_top ?? []} />
        <CustomScriptsRenderer scripts={scripts?.head_bottom ?? []} />
      </head>

      <body suppressHydrationWarning>
        <CustomScriptsRenderer scripts={scripts?.body_top ?? []} />
        <NextTopLoader
          color="#186737"
          height={4}
          speed={200}
          easing="ease"
          showSpinner={false}
        />
        <PostHogProvider>
          <NextIntlClientProvider messages={messages}>
            <GlobalLayout navItemData={navItemData}>
              <CanonicalOrigin />
              <ForceClear />
              <WebVitals />
              <CountryDetector />
              <GlobalPrefetch />
              {children}
              {/* <WhatsAppFloat /> */}
            </GlobalLayout>
          </NextIntlClientProvider>
        </PostHogProvider>
        <CustomScriptsRenderer scripts={scripts?.body_bottom ?? []} />
      </body>
    </html>
  );
}
