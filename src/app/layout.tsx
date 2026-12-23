import { apiUrls } from "@/apis/api-endpoint";
import { makeApiCallSSR } from "@/apis/ssr-fetch";
import GlobalLayout from "@/layouts/global-layout";
import type { ApiCategory } from "@/utils/types";
import { NextIntlClientProvider } from "next-intl";
import NextTopLoader from "nextjs-toploader";
import enMessages from "../../messages/en.json";

import { WebVitals } from "@/components/web-vitals/web-vitals";
import "./globals.css";
import CountryDetector from "@/components/country-detector";
import GlobalPrefetch from "@/components/global-prefetch";
import CustomScriptsRenderer from "@/components/custom-scripts-renderer";
import CanonicalOrigin from "@/components/canonical-origin";
import ForceClear from "@/components/force-clear";
import { SITE_URL, STORE_COUNTRY_CODE } from "@/utils/site-url";
import PostHogProvider from "@/components/posthog-provider";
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
  metadataBase: new URL(SITE_URL),
  verification: {
    google: "i5Slm2IXBKQSZSie_4ILsRhWAc_6JkL3oK54tUM76K8",
  },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Keep RootLayout 100% static/ISR-safe: do NOT call cookies() or headers()
  // here, otherwise Next.js marks every route in the app as dynamic
  // (Cache-Control: private, no-store) and CloudFront cannot cache public pages.
  // User-specific session, cart, wishlist, and manual currency overrides hydrate
  // client-side via GlobalLayout / AppInitializer.
  const locale = "en";
  const isRTL = false;
  const countryCode = STORE_COUNTRY_CODE;

  const [navData, customScriptsData] = await Promise.all([
    makeApiCallSSR<{ data: ApiCategory[] }>(
      apiUrls.NavigationAPI,
      {},
      { revalidate: 300, countryCode },
    ),
    makeApiCallSSR<CustomScriptsResponse>(
      apiUrls.CUSTOM_SCRIPTS,
      {},
      { revalidate: 300, countryCode },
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
          <NextIntlClientProvider locale={locale} messages={enMessages}>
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
