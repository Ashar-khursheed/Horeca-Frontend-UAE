"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AD_ATTRIBUTION_EVENT,
  buildAttributedWhatsAppUrl,
} from "@/utils/ad-attribution";

/**
 * Hydration-safe hook that returns `baseUrl` on SSR/initial render and
 * updates to the attributed WhatsApp URL (with current clean `Page:` URL and
 * optional ad `[Ref: ...]`) on mount and every route change.
 */
export function useAttributedWhatsAppUrl(
  baseUrl: string,
  defaultMessage?: string,
): string {
  const pathname = usePathname();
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
  }, [baseUrl, defaultMessage, pathname]);

  return href;
}
