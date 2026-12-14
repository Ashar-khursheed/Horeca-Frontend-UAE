"use client";

import { apiUrls } from "@/apis/api-endpoint";
import { makeApiRequest, setAuthToken } from "@/apis/axios-instance";
import Loader from "@/components/Loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetchCountryByName } from "@/store/slices/country/countrySlice";
import { useLocationData } from "@/utils/locationStorage";
import { loginUser } from "@/store/slices/auth/authSlice";
import { syncGuestWishlistAfterLogin } from "@/utils/syncGuestWishlist";
import { syncGuestCartAfterLogin } from "@/utils/syncGuestCart";
import type { AppDispatch, RootState } from "@/store/store";
import { registerSchema, vendorRegisterSchema } from "@/validation/schema";
import { useFormik } from "formik";
import {
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchCounts } from "@/store/slices/customer-counts/customerCountsSlice";
import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";
import { CustomerProfile, setProfile } from "@/store/slices/my-profile/profileSlice";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { usePhoneValidation } from "@/hooks/usePhoneValidation";
import { cacheDefaultAddress } from "../login/page";
import { goToAppAuthRedirect, isAppAuthRedirect } from "@/utils/app-auth-redirect";

const isUS = process.env.NEXT_PUBLIC_REGION === "US";

// Converts 2-letter ISO code → flag emoji ("AE" → "🇦🇪")
const getFlagEmoji = (isoCode: string): string =>
  isoCode
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65))
    .join("");

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853" />
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335" />
  </svg>
);

interface RegisterResponse {
  success: boolean;
  message: string;
  token: string;
  customer: Record<string, unknown>;
}

// ── Helper to clear Google State Cookie ──────────────────────────────────────
const clearGoogleStateCookie = () => {
  try {
    document.cookie = "g_state=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "g_state=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=" + window.location.hostname;
    const parts = window.location.hostname.split('.');
    if (parts.length > 2) {
      const parentDomain = parts.slice(1).join('.');
      document.cookie = "g_state=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=" + parentDomain;
    }
  } catch (e) {
    console.error("Failed to clear Google state cookie", e);
  }
};

function RegisterPageInner() {
    const router       = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const isVendor = searchParams.get("type") === "vendor";
  const locationFromRedux = useLocationData();
  const country = useSelector((s: RootState) => s.country);
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleKey, setGoogleKey] = useState(0);

  useEffect(() => {
    clearGoogleStateCookie();
  }, []);
  // Fetch country details (once) using sessionStorage first, then Redux fallback
  useEffect(() => {
    const cached = locationFromRedux;
    if (cached) {
      const data = cached;
      if (data?.country) {
        dispatch(fetchCountryByName(data.country));
        return;
      }
    }
    if (locationFromRedux?.country) {
      dispatch(fetchCountryByName(locationFromRedux.country));
    }
  }, [locationFromRedux?.country, dispatch]);

  // Derived display values from Redux country + location
  const dialCode = country.data?.phone_code ?? "";
  const isoCode = locationFromRedux?.countryCode ?? "";
  const flagEmoji = isoCode ? getFlagEmoji(isoCode) : country?.data?.icon;
  const detectedCountry = country.data?.name ?? locationFromRedux?.country ?? "";
  const isUSPhone = isoCode === "US" || dialCode === "+1";

  const formatUSPhone = (value: string): string => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits.length ? `(${digits}` : "";
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isUSPhone) {
      const formatted = formatUSPhone(e.target.value);
      formik.setFieldValue("mobile_number", formatted);
    } else {
      formik.handleChange(e);
    }
  };

  const formik = useFormik({
    initialValues: {
      type: isVendor ? "Business" : "",
      business_name: "",
      vendor_type: "",
      name: "",
      email: "",
      mobile_number: "",
      password: "",
      password_confirmation: "",
      consent: false,
    },
    validationSchema: isVendor ? vendorRegisterSchema : registerSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values) => {
      setLoading(true);
      setApiError("");
      setSuccessMsg("");
      try {
        if (isVendor) {
          const res = await makeApiRequest<{ success: boolean; message: string }>(
            apiUrls.VENDOR_REGISTER,
            {
              method: "POST",
              data: {
                vendor_name: values.name.trim(),
                vendor_country_id: country.data?.id,
                type: values.vendor_type,
                name: values.name.trim(),
                email: values.email.trim(),
                password: values.password,
                password_confirmation: values.password_confirmation,
              },
            },
          );

          setSuccessMsg(res.message || "Registration submitted successfully.");
          setTimeout(() => router.push("/login?type=vendor"), 2000);
          return;
        }

        const formData = new FormData();
        formData.append("name", values.name.trim());
        formData.append("email", values.email.trim());
        formData.append("password", values.password);
        formData.append("password_confirmation", values.password_confirmation);
        formData.append("type", values.type);
        formData.append("country_code", dialCode);
        formData.append("mobile_number", values.mobile_number.replace(/\D/g, ""));
        if (values.type === "Business" && values.business_name) {
          formData.append("business_name", values.business_name.trim());
        }

        await makeApiRequest<RegisterResponse>(apiUrls.REGISTER, {
          method: "POST",
          data: formData,
        });

        // Auto-login after successful registration
        await dispatch(
          loginUser({ email: values.email.trim(), password: values.password })
        ).unwrap();
        // Sync guest wishlist & cart in parallel for maximum speed
        const syncPromises = [];
        const guestWishlist = localStorage.getItem("horeca_wishlist");
        if (guestWishlist && JSON.parse(guestWishlist)?.length > 0) {
          syncPromises.push(syncGuestWishlistAfterLogin());
        }
        const guestCart = localStorage.getItem("horeca_cart");
        if (guestCart && JSON.parse(guestCart)?.length > 0) {
          syncPromises.push(syncGuestCartAfterLogin());
        }
        if (syncPromises.length > 0) {
          await Promise.all(syncPromises);
        }

        router.push("/");
        router.refresh();
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response
            ?.data?.message ?? "Registration failed. Please try again.";
        setApiError(msg);
      } finally {
        setLoading(false);
      }
    },
  });

  const phoneValidation = usePhoneValidation(
    formik.values.mobile_number.replace(/\D/g, ""),
    isoCode
  );

  const handleGoogleSuccess = async (credentialResponse: any) => {
    if (!credentialResponse.credential) {
      setApiError("Google login failed. No credential received.");
      return;
    }
    setGoogleLoading(true);
    setApiError("");
    try {
      const res = await makeApiRequest<{
        success: boolean;
        token: string;
        customer: CustomerProfile;
      }>(apiUrls.GOOGLE_AUTH, {
        method: "POST",
        data: { credential: credentialResponse.credential },
      });
           setAuthToken(res.token);
      const profileRes = await makeApiRequest<{ success: boolean; customer: CustomerProfile }>(
        apiUrls.GETMYPROFILE
      );
      localStorage.setItem("user", JSON.stringify(profileRes.customer));
      dispatch(setProfile(profileRes.customer));
 await cacheDefaultAddress();
      // Sync guest wishlist & cart in parallel for maximum speed
      const syncPromises = [];
      const guestWishlist = localStorage.getItem("horeca_wishlist");
      if (guestWishlist && JSON.parse(guestWishlist)?.length > 0) {
        syncPromises.push(syncGuestWishlistAfterLogin());
      }
      const guestCart = localStorage.getItem("horeca_cart");
      if (guestCart && JSON.parse(guestCart)?.length > 0) {
        syncPromises.push(syncGuestCartAfterLogin());
      }
      if (syncPromises.length > 0) {
        await Promise.all(syncPromises);
      }

      const redirect = searchParams.get("redirect") ?? "/";
      if (isAppAuthRedirect(redirect)) {
        goToAppAuthRedirect(redirect, { token: res.token, user: profileRes.customer });
        return;
      }
      router.push(redirect);
      router.refresh();
    } catch {
      setApiError("Google login failed. Please try again.");
      setGoogleLoading(false);
    }
  };

  const err = (field: string): string | undefined => {
    const touched = formik.touched[field as keyof typeof formik.touched];
    const error = formik.errors[field as keyof typeof formik.errors];
    return touched ? (error as string | undefined) : undefined;
  };

  const inputClass = (field: string, padding = "pl-10 pr-4") =>
    `w-full h-11 ${padding} rounded-[9px] border text-sm outline-none transition-all placeholder:text-gray-300 bg-white ${
      err(field)
        ? "border-red-400 focus:ring-2 focus:ring-red-100"
        : "border-gray-200 focus:border-[#186737] focus:ring-2 focus:ring-[#186737]/10"
    }`;

  return (
    <div className="min-h-screens md:py-12 py-0 md:bg-gray-50 bg-white flex flex-col">
      <main className="flex-1 flex items-center justify-center py-10 px-4">
        <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-gray-100 p-8 sm:p-10">

          <h1 className="text-2xl font-black text-gray-900 mb-1">Create Account</h1>
          <p className="text-sm text-gray-500 mb-6">Fill in your details to get started.</p>

          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (phoneValidation.isInvalid || phoneValidation.validating) return;
              formik.handleSubmit(e);
            }}
          >

            {/* Row 1 – Type + Full Name */}
            <div className={`grid grid-cols-1 ${!isVendor ? 'sm:grid-cols-2' : ''} gap-4`}>

              {/* Are You Buying For (type) — hidden for vendor signups */}
              {!isVendor && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Are You Buying For <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={formik.values.type}
                    onValueChange={(v) => {
                      formik.setFieldValue("type", v);
                      formik.setFieldTouched("type", true, false);
                      if (v !== "Business") formik.setFieldValue("business_name", "");
                    }}
                  >
                    <SelectTrigger
                      className={`w-full h-11 rounded-[9px] border text-sm focus:ring-offset-0 text-gray-700 ${
                        err("type")
                          ? "border-red-400 focus:ring-2 focus:ring-red-100"
                          : "border-gray-200 focus:border-[#186737] focus:ring-2 focus:ring-[#186737]/10"
                      }`}
                    >
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Business">Business</SelectItem>
                      <SelectItem value="Private">Private</SelectItem>
                    </SelectContent>
                  </Select>
                  {err("type") && (
                    <p className="text-[11px] text-red-500 mt-1">{err("type")}</p>
                  )}
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    name="name"
                    value={formik.values.name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="Enter your full name"
                    className={inputClass("name")}
                  />
                </div>
                {err("name") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("name")}</p>
                )}
              </div>
            </div>

            {/* Business Name – customer flow only, when Business is selected */}
            {!isVendor && formik.values.type === "Business" && (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Business Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    name="business_name"
                    value={formik.values.business_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="Enter your business name"
                    className={inputClass("business_name")}
                  />
                </div>
                {err("business_name") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("business_name")}</p>
                )}
              </div>
            )}

            {/* Select Type – vendor flow only */}
            {isVendor && (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Select Type <span className="text-red-500">*</span>
                </label>
                <Select
                  value={formik.values.vendor_type}
                  onValueChange={(v) => {
                    formik.setFieldValue("vendor_type", v);
                    formik.setFieldTouched("vendor_type", true, false);
                  }}
                >
                  <SelectTrigger
                    className={`w-full h-11 rounded-[9px] border text-sm focus:ring-offset-0 text-gray-700 ${
                      err("vendor_type")
                        ? "border-red-400 focus:ring-2 focus:ring-red-100"
                        : "border-gray-200 focus:border-[#186737] focus:ring-2 focus:ring-[#186737]/10"
                    }`}
                  >
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sales">Sales</SelectItem>
                    <SelectItem value="Account/Finance">Account/Finance</SelectItem>
                    <SelectItem value="Order Processing">Order Processing</SelectItem>
                    <SelectItem value="Marketing">Marketing</SelectItem>
                    <SelectItem value="Customer Service">Customer Service</SelectItem>
                    <SelectItem value="Ecommerce">Ecommerce</SelectItem>
                    <SelectItem value="Product Specialist">Product Specialist</SelectItem>
                    <SelectItem value="Administration">Administration</SelectItem>
                    <SelectItem value="Owner/Director">Owner/Director</SelectItem>
                  </SelectContent>
                </Select>
                {err("vendor_type") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("vendor_type")}</p>
                )}
              </div>
            )}

            {/* Row 2 – Email + Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    value={formik.values.email}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className={inputClass("email")}
                  />
                </div>
                {err("email") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("email")}</p>
                )}
              </div>

              {/* Phone (mobile_number) */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <div
                  className={`flex h-11 rounded-[9px] border overflow-hidden transition-all ${
                    err("mobile_number") || phoneValidation.isInvalid
                      ? "border-red-400"
                      : "border-gray-200 focus-within:border-[#186737] focus-within:ring-2 focus-within:ring-[#186737]/10"
                  }`}
                >
                  {/* Auto-detected flag + dial code from Redux */}
                  <div className="flex items-center gap-1.5 px-3 bg-gray-50 border-r border-gray-200 shrink-0">
                    {country.loading ? (
                      <span className="text-xs text-gray-400 animate-pulse">...</span>
                    ) : (
                      <>
                        <img src={country?.data?.icon ?? undefined} alt="Country Image" className="w-5 h-5" />
                        {/* <span className="text-base leading-none">{flagEmoji || }</span> */}
                        <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                          {dialCode || country?.data?.phone_code}
                        </span>
                      </>
                    )}
                  </div>
                  <input
                    type="tel"
                    name="mobile_number"
                    value={formik.values.mobile_number}
                    onChange={handlePhoneChange}
                    onBlur={formik.handleBlur}
                    placeholder={isUSPhone ? "(432) 423-4234" : "501234567"}
                    inputMode="numeric"
                    className="flex-1 px-3 text-sm outline-none bg-white placeholder:text-gray-300"
                  />
                </div>
                {detectedCountry && !err("mobile_number") && !phoneValidation.isInvalid && !phoneValidation.validating && (
                  <p className="text-[11px] text-gray-400 mt-1">
                    Detected: {detectedCountry}
                  </p>
                )}
                {phoneValidation.validating && !err("mobile_number") && (
                  <p className="text-[11px] text-gray-400 mt-1">Validating...</p>
                )}
                {err("mobile_number") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("mobile_number")}</p>
                )}
                {!err("mobile_number") && phoneValidation.isInvalid && (
                  <p className="text-[11px] text-red-500 mt-1">{phoneValidation.errorMsg}</p>
                )}
              </div>
            </div>

            {/* Row 3 – Password + Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPass ? "text" : "password"}
                    name="password"
                    value={formik.values.password}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={`w-full h-11 pl-10 pr-11 rounded-[9px] border text-sm outline-none transition-all placeholder:text-gray-300 bg-white ${
                      err("password")
                        ? "border-red-400 focus:ring-2 focus:ring-red-100"
                        : "border-gray-200 focus:border-[#186737] focus:ring-2 focus:ring-[#186737]/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    tabIndex={-1}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {err("password") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("password")}</p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showConfirmPass ? "text" : "password"}
                    name="password_confirmation"
                    value={formik.values.password_confirmation}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={`w-full h-11 pl-10 pr-11 rounded-[9px] border text-sm outline-none transition-all placeholder:text-gray-300 bg-white ${
                      err("password_confirmation")
                        ? "border-red-400 focus:ring-2 focus:ring-red-100"
                        : "border-gray-200 focus:border-[#186737] focus:ring-2 focus:ring-[#186737]/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass((v) => !v)}
                    tabIndex={-1}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {err("password_confirmation") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("password_confirmation")}</p>
                )}
              </div>
            </div>

            {/* Consent – only shown in US region */}
            {isUS && (
              <div>
                <label className="flex items-start gap-2.5 cursor-pointer group">
                  <div className="relative mt-0.5 shrink-0">
                    <input
                      type="checkbox"
                      name="consent"
                      checked={formik.values.consent}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      className="sr-only peer"
                    />
                    <div
                      className={`w-4 h-4 rounded border-2 transition-all flex items-center justify-center ${
                        formik.values.consent
                          ? "border-[#186737] bg-[#186737]"
                          : err("consent")
                          ? "border-red-400"
                          : "border-gray-300"
                      }`}
                    >
                      {formik.values.consent && (
                        <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                          <path d="M1.5 4.5l2 2L7.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-gray-500 leading-relaxed">
                    By submitting this form, you consent to receive promotional offers from Horecastore at the number provided. Consent is not a condition of purchase. Message &amp; data rates may apply. Message frequency varies. Unsubscribe by replying STOP. Reply HELP for help. Phone numbers aren&apos;t shared with third parties.{" "}
                    <Link href="/pages/privacy-policy" className="text-[#186737] hover:underline">Privacy Policy</Link>{" "}&amp;{" "}
                    <Link href="/pages/refund-policy" className="text-[#186737] hover:underline">Terms and Conditions</Link>.
                  </span>
                </label>
                {err("consent") && (
                  <p className="text-[11px] text-red-500 mt-1">{err("consent")}</p>
                )}
              </div>
            )}

            {/* API Error */}
            {apiError && (
              <p className="text-[11px] text-red-500 text-center">{apiError}</p>
            )}

            {/* Success */}
            {successMsg && (
              <p className="text-[12px] font-medium text-[#186737] text-center bg-[#186737]/5 border border-[#186737]/20 rounded-[9px] py-2 px-3">
                {successMsg}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading || !!successMsg}
              className="w-full h-11 rounded-[9px] bg-[#186737] hover:bg-[#145c30] disabled:opacity-70 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-sm hover:shadow-md"
            >
              {loading || successMsg ? <Loader /> : <>{!isVendor ? 'Create an Account' : 'Become a Partner'}</>}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-gray-100" />
            <span className="text-xs text-gray-400 font-medium">Or</span>
            <div className="flex-1 h-px bg-gray-100" />
          </div>

          {/* Google */}
          <div className="w-full flex justify-center min-h-[40px]">
            {googleLoading ? (
              <div className="w-full h-10 border border-gray-200 rounded-[9px] flex items-center justify-center bg-gray-50">
                <Loader />
              </div>
            ) : (
              <div className="w-full flex justify-center [&>div]:!w-full [&_iframe]:!w-full [&_iframe]:!min-w-full">
                <GoogleLogin
                  key={googleKey}
                  onSuccess={handleGoogleSuccess}
                  onError={() => {
                    setApiError("Google login failed. Please try again.");
                    clearGoogleStateCookie();
                    setGoogleKey((v) => v + 1);
                  }}
                  theme="outline"
                  size="large"
                  shape="rectangular"
                  width="100%"
                />
              </div>
            )}
          </div>

          {/* Login link */}
          <p className="text-center text-xs text-gray-500 mt-6">
            Already have an account?{" "}
            <Link href="/login" className="text-[#186737] font-semibold hover:underline">
              Welcome Back – Sign In to Continue
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <GoogleOAuthProvider clientId="96165540519-5abr44463l214dog6teceibk8nmqlfm1.apps.googleusercontent.com">
      <RegisterPageInner />
    </GoogleOAuthProvider>
  );
}
