"use client";

import { useEffect, useState } from "react";
import {
  AD_ATTRIBUTION_EVENT,
  buildAttributedWhatsAppUrl,
} from "@/utils/ad-attribution";

/**
 * Hydration-safe hook that returns `baseUrl` on SSR/initial render and
 * updates to the attributed WhatsApp URL on the client when valid ad
 * attribution is stored in localStorage.
 */
export function useAttributedWhatsAppUrl(
  baseUrl: string,
  defaultMessage?: string,
): string {
  const [href, setHref] = useState(baseUrl);

  useEffect(() => {
    const sync = () => {
      setHref(buildAttributedWhatsAppUrl(baseUrl, defaultMessage));
    };

    sync();
    window.addEventListener(AD_ATTRIBUTION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AD_ATTRIBUTION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [baseUrl, defaultMessage]);

  return href;
}
