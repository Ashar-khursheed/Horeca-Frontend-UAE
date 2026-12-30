import { apiUrls } from "@/apis/api-endpoint";
import { makeApiCallSSR } from "@/apis/ssr-fetch";
import GlobalLayout from "@/layouts/global-layout";
import type { ApiCategory } from "@/utils/types";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import NextTopLoader from "nextjs-toploader";
import { headers } from "next/headers";

import { WebVitals } from "@/components/web-vitals/web-vitals";
import "./globals.css";
import CountryDetector from "@/components/country-detector";
import GlobalPrefetch from "@/components/global-prefetch";
import CustomScriptsRenderer from "@/components/custom-scripts-renderer";
import CanonicalOrigin from "@/components/canonical-origin";
import ForceClear from "@/components/force-clear";
import { revalidate } from "@/utils";
import { STORE_COUNTRY_CODE } from "@/utils/site-url";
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
  verification: {
    google: "i5Slm2IXBKQSZSie_4ILsRhWAc_6JkL3oK54tUM76K8",
  },
};
const NO_REDIRECT_LOOKUP_PREFIXES = [
  "/cart",
  "/checkout",
  "/payment",
  "/payment-success",
  "/payment-decline",
  "/thanks",
  "/wishlist",
  "/track-order",
  "/create-quotation",
  "/dashboard",
  "/partner",
  "/login",
  "/loginOrder",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/search",
  "/compare",
  "/video-call",
  "/sales",
  "/api",
  "/sitemap",
];

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, messages, reqHeaders] = await Promise.all([
    getLocale(),
    getMessages(),
    headers(),
  ]);
  const isRTL = locale === "ar";

  // ── Redirect lookup + non-price global data in parallel ───────────────────
  // Skip app feature routes — their paths embed per-session/dynamic tokens
  // (e.g. /cart/<generated-guest-id>) that will never match a configured
  // CMS redirect. Non-price global fetches use STORE_COUNTRY_CODE so Next's
  // Data Cache shares one entry instead of fragmenting per visitor country.
  const pathname = reqHeaders.get("x-pathname");
  const skipRedirectLookup =
    !pathname ||
    pathname === "/" ||
    NO_REDIRECT_LOOKUP_PREFIXES.some((p) => pathname.startsWith(p));

  const [redirectRes, navData, customScriptsData] = await Promise.all([
    skipRedirectLookup
      ? Promise.resolve(null)
      : makeApiCallSSR<{ success: boolean; to: string }>(
          `redirects/from${pathname}`,
          {},
          { revalidate: 300, countryCode: STORE_COUNTRY_CODE, timeoutMs: 3000 },
        ),
    makeApiCallSSR<{ data: ApiCategory[] }>(
      apiUrls.NavigationAPI,
      {},
      { revalidate: revalidate, countryCode: STORE_COUNTRY_CODE },
    ),
    makeApiCallSSR<CustomScriptsResponse>(
      apiUrls.CUSTOM_SCRIPTS,
      {},
      { revalidate: revalidate, countryCode: STORE_COUNTRY_CODE },
    ),
  ]);

  if (redirectRes?.success && redirectRes?.to) redirect(redirectRes.to);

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
              <WhatsAppFloat />
            </GlobalLayout>
          </NextIntlClientProvider>
        </PostHogProvider>
        <CustomScriptsRenderer scripts={scripts?.body_bottom ?? []} />
      </body>
    </html>
  );
}
