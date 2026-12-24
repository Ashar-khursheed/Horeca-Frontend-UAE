"use client";

import { fetchCountryByName } from "@/store/slices/country/countrySlice";
import { fetchProfile, setLoading } from "@/store/slices/my-profile/profileSlice";
import { logoutUser } from "@/store/slices/auth/authSlice";
import { hydrateCart } from "@/store/slices/cart/cartSlice";
import { hydrateGuestSaveItems } from "@/store/slices/save-for-later/saveForLaterSlice";
import { AppDispatch } from "@/store/store";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { usePathname, useRouter } from "next/navigation";
import { getLocationData } from "@/utils/locationStorage";
import { isManualCountry, readCountryCookie, stripCountryQueryFromUrl } from "@/utils/country";
import { syncGuestCartPricesIfNeeded, syncQuotePricesIfNeeded } from "@/utils/refresh-guest-cart";
import { STORE_COUNTRY_CODE, STORE_COUNTRY_NAME } from "@/utils/site-url";
import { captureAdAttribution } from "@/utils/ad-attribution";

const AUTH_MAX_MS    = 24 * 60 * 60 * 1000;
const LOCATION_EVENT = "hc_location_updated";

export default function AppInitializer() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const pathname = usePathname();

  // Capture paid ad attribution (Google Ads / Shopping, Meta, Instagram) on landing
  useEffect(() => {
    captureAdAttribution();
  }, [pathname]);

  // Auto-logout: check 24h expiry on mount and schedule timer for remainder
  useEffect(() => {
    const loginTimeStr = localStorage.getItem("login_time");
    if (!loginTimeStr) return;
    const loginTime = parseInt(loginTimeStr, 10);
    if (isNaN(loginTime)) return;
    const elapsed = Date.now() - loginTime;
    const performLogout = () => {
      dispatch(logoutUser()).finally(() => { window.location.href = "/login"; });
    };
    if (elapsed >= AUTH_MAX_MS) { performLogout(); return; }
    const timer = setTimeout(performLogout, AUTH_MAX_MS - elapsed);
    return () => clearTimeout(timer);
  }, [dispatch]);

  // Country/currency initialization: NEVER auto-switch via Geo-IP.
  // Only honor an explicit manual selection; otherwise default strictly to the
  // store country (United Arab Emirates / AE / AED on horecastore.ae).
  useEffect(() => {
    const urlCountry = new URLSearchParams(window.location.search).get("cc");
    const forcedManual = isManualCountry() || !!urlCountry;
    stripCountryQueryFromUrl();

    const cached = getLocationData();
    if (forcedManual && cached?.country) {
      dispatch(fetchCountryByName(cached.country));
      return;
    }

    dispatch(fetchCountryByName(STORE_COUNTRY_NAME));
  }, [dispatch, router]);

  // Re-trigger country fetch when location updates (e.g. after manual change or VPN change)
  useEffect(() => {
    const handler = () => {
      const loc = getLocationData();
      if (loc?.country) {
        dispatch(fetchCountryByName(loc.country));
      }
      const token = localStorage.getItem("token")?.trim();
      const code = loc?.countryCode;
      if (code) {
        syncQuotePricesIfNeeded(code).catch(() => {});
      }
      if (token || !code) return;
      syncGuestCartPricesIfNeeded(code)
        .then((updated) => {
          if (!updated) return;
          dispatch(hydrateCart());
          dispatch(hydrateGuestSaveItems());
        })
        .catch(() => {});
    };
    window.addEventListener(LOCATION_EVENT, handler);
    return () => window.removeEventListener(LOCATION_EVENT, handler);
  }, [dispatch]);

  // Guest cart + quote list live in localStorage — refetch live prices when country changed.
  useEffect(() => {
    const token = localStorage.getItem("token")?.trim();
    const manual = isManualCountry();
    const code = (
      (manual ? getLocationData()?.countryCode || readCountryCookie() : "") ||
      STORE_COUNTRY_CODE
    ).toUpperCase();
    if (!code) return;

    let cancelled = false;
    syncQuotePricesIfNeeded(code).catch(() => {});
    if (token) return;
    syncGuestCartPricesIfNeeded(code)
      .then((updated) => {
        if (cancelled || !updated) return;
        dispatch(hydrateCart());
        dispatch(hydrateGuestSaveItems());
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  // Profile: only fetch if token exists — and only for customer accounts,
  // since a vendor token 401s on this customer-only endpoint.
  useEffect(() => {
    const token = localStorage.getItem("token")?.trim();
    const isVendorAccount = localStorage.getItem("account_type") === "vendor";
    if (token && !isVendorAccount) {
      dispatch(fetchProfile());
    } else {
      dispatch(setLoading(false));
    }
  }, [dispatch]);

  return null;
}
