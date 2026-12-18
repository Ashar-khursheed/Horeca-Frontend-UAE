"use client";

import Logo from "@/assets/logo.png";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Heart,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Search,
  ShoppingCart,
  User,
  X
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ProfileDropdown from "../profile-dropdown";

import FinancingModal from "@/components/financing-modal";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NAV_LINKS } from "@/data";
import { logoutUser } from "@/store/slices/auth/authSlice";
import { fetchAddresses } from "@/store/slices/customer-address/customerAddressSlice";
import {
  clearCounts,
  fetchCounts,
} from "@/store/slices/customer-counts/customerCountsSlice";
import {
  clearWishlist,
  fetchWishlist,
} from "@/store/slices/wishlist/wishlistSlice";
import { AppDispatch, RootState } from "@/store/store";
import { useCartId } from "@/utils/cartId";
import { useLocationData } from "@/utils/locationStorage";
import { isUaeAddressCountry } from "@/utils/uae-address";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import SearchBar from "./SearchBar";
import HeaderCountrySelect from "../country-select";

// ── Types ──────────────────────────────────────────────────────────────────────
interface CategoryName {
  en?: string;
  ar?: string;
}
interface Category {
  id: number;
  name: CategoryName | string;
  slug: string;
  image_url?: string;
  children?: Category[];
}

const getName = (name: CategoryName | string): string => {
  if (typeof name === "string") return name;
  return name?.en ?? name?.ar ?? "";
};

// ══════════════════════════════════════════════════════════════════════════════
// MobileNavItem — recursive accordion row
// ══════════════════════════════════════════════════════════════════════════════
interface MobileNavItemProps {
  item: Category;
  depth?: number;
  onClose: () => void;
  rootSlug?: string;
  parentSlug?: string;
}

function MobileNavItem({ item, depth = 0, onClose, rootSlug, parentSlug }: MobileNavItemProps) {
  const [open, setOpen] = useState(false);
  const hasChildren = (item.children?.length ?? 0) > 0;

  let href: string;
  if (item.slug === "shop-by-brands") {
    href = "/brands";
  } else if (depth === 0) {
    href = `/${item.slug}`;
  } else if (depth === 1) {
    href = `/${rootSlug}/${item.slug}`;
  } else {
    href = `/${rootSlug}/${item.slug}?parent=${parentSlug}`;
  }
  const rowPadLeft =
    depth === 0 ? "px-5" : depth === 1 ? "pl-7 pr-5" : "pl-10 pr-5";
  const labelSize =
    depth === 0
      ? "text-[15px] font-normal"
      : depth === 1
        ? "text-[13.5px] font-medium"
        : "text-[12.5px] font-normal";
  const labelColor = depth === 0 ? "text-gray-900" : "text-gray-700";

  if (!hasChildren) {
    return (
      <Link
        href={href}
        onClick={onClose}
        className={`flex items-center ${rowPadLeft} py-[13px] border-b border-gray-100 transition-colors hover:bg-gray-50 active:bg-gray-100`}
      >
        <span className={`${labelSize} ${labelColor}`}>
          {getName(item.name)}
        </span>
      </Link>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between ${rowPadLeft} py-[13px] border-b border-gray-100 transition-colors hover:bg-gray-50 active:bg-gray-100`}
      >
        <span className={`${labelSize} ${labelColor} text-left`}>
          {getName(item.name)}
        </span>
        {open ? (
          <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight size={16} className="text-gray-400 flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="bg-gray-50/70">
          {item.children!.map((child) => (
            <MobileNavItem
              key={child.id}
              item={child}
              depth={depth + 1}
              onClose={onClose}
              rootSlug={depth === 0 ? item.slug : rootSlug}
              parentSlug={item.slug}
            />
          ))}
          <Link
            href={href}
            onClick={onClose}
            className={`flex items-center ${depth === 0 ? "pl-7 pr-5" : "pl-10 pr-5"} py-[11px] border-b border-gray-100 hover:bg-gray-100`}
          >
            <span className="text-[12.5px] font-semibold text-[#186737]">
              View all {getName(item.name)}
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// NavigationStatic
// ══════════════════════════════════════════════════════════════════════════════
export default function NavigationStatic({
  navItemData = [],
}: {
  navItemData?: Category[];
}) {
  const reduxCustomer = useSelector((s: any) => s.profile.customer);
  const cartId = useCartId();
  const locationData = useLocationData();
  const profileLoading = useSelector((s: any) => s.profile.loading);
  const customer = reduxCustomer;
  const dispatch = useDispatch<AppDispatch>();

  const addressesLoading = useSelector(
    (s: RootState) => s.customerAddress.loading,
  );
  const cachedDefault = useSelector(
    (s: any) => s.customerAddress.cachedDefault,
  );
  const liveDefault = useSelector(
    (s: RootState) =>
      s.customerAddress.addresses.find((a) => a.is_default) ?? null,
  );

  useEffect(() => {
    if (customer) {
      dispatch(fetchAddresses());
      dispatch(fetchCounts());
      dispatch(fetchWishlist());
    }
  }, [customer, dispatch]);

  // Priority: live API default → cached localStorage default → locationData
  const resolvedDefault = liveDefault ?? cachedDefault;
  const isResolvingAddress = !!customer && addressesLoading && !cachedDefault && !locationData;

  const deliverCity = (resolvedDefault?.city || locationData?.city || "").trim();
  const deliverCountry = (
    resolvedDefault?.country ||
    resolvedDefault?.related_country?.name ||
    locationData?.country ||
    locationData?.countryCode ||
    ""
  ).trim();
  const deliverLabel = [deliverCity, deliverCountry].filter(Boolean).join(", ") || null;

  // ── Dynamic counts ──────────────────────────────────────────────────────────
  const countsLoaded = useSelector((s: RootState) => s.customerCounts.loaded);
  const wishlistApiCount = useSelector(
    (s: RootState) => s.customerCounts.wishlist_count,
  );
  const cartApiQtySum = useSelector(
    (s: RootState) => s.customerCounts.cart_quantity_sum,
  );
  const wishlistLocalCount = useSelector(
    (s: RootState) => s.wishlist.ids.length,
  );
  const cartGuestQty = useSelector((s: RootState) =>
    s.cart.items.reduce((sum, i) => sum + i.quantity, 0),
  );
  // Logged-in → use server counts (with optimistic updates); guest → use local counts
  const wishlistCount = customer ? wishlistApiCount : wishlistLocalCount;
  const cartCount = customer ? cartApiQtySum : cartGuestQty;
  const cartLabel = cartCount > 99 ? "99+" : String(cartCount);
  const loggingOut = useSelector((s: RootState) => s.auth.loading);
  const router = useRouter();
  const pathname = usePathname();

  const [showProfile, setShowProfile] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [addressShow, setAddressShow] = useState(false);
  const contactRef = useRef<HTMLDivElement>(null);
  const addressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowProfile(false);
  }, [pathname]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        contactRef.current &&
        !contactRef.current.contains(e.target as Node)
      ) {
        setShowContact(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        addressRef.current &&
        !addressRef.current.contains(e.target as Node)
      ) {
        setAddressShow(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState({
    modalOne: false,
  });

  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleProfileEnter = () => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowProfile(true);
  };
  const handleProfileLeave = () => {
    hideTimeoutRef.current = setTimeout(() => setShowProfile(false), 120);
  };

  const handleModalOpen = () => {
    setIsModalOpen({ ...isModalOpen, modalOne: true });
  };

  const handleModalClose = () => {
    setIsModalOpen({ ...isModalOpen, modalOne: false });
  };

  return (
    <>
      <div className="w-full font-sans">
        {/* ── Main Nav ──────────────────────────────────────────────────────── */}
        <div className="md:bg-white bg-gray-50 nav-shadows z-40">
          <div className="global-container mx-auto px-4 lg:px-6">
            <div className="flex items-center justify-between gap-3 lg:gap-4 xl:gap-3 2xl:gap-5 h-[68px]">
              {/* ── Logo ── */}
              <div className="flex-shrink-0">
                <Link href="/">
                  <Image src={Logo} alt="HorecaStore" className="w-28" />
                </Link>
              </div>

              {/* ── Delivery Location (xl only) ── */}
              {/* ── Delivery Location Dropdown ── */}
              <div className="relative hidden xl:block shrink-0" ref={addressRef}>
                <button
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => setAddressShow((v) => !v)}
                  className={`flex items-center gap-1.5 border rounded-full px-2 xl:px-2.5 2xl:px-3 h-10 transition-colors group min-w-[150px] xl:min-w-[150px] 2xl:min-w-[170px] ${addressShow ? "border-[#186737]" : "border-gray-200 hover:border-[#186737]"}`}
                >
                  <MapPin size={15} className="text-[#186737] shrink-0" />
                  <div className="flex flex-col items-start overflow-hidden">
                    <span className="text-[10px] text-gray-400 leading-none">Deliver To</span>
                    {isResolvingAddress ? (
                      <span className="w-20 h-3 bg-gray-200 animate-pulse rounded inline-block" />
                    ) : (
                      <span
                        suppressHydrationWarning
                        className="text-xs text-gray-700 font-semibold leading-tight truncate max-w-27.5"
                      >
                        {deliverLabel || "Select location"}
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    size={13}
                    className={`text-gray-400 shrink-0 transition-transform duration-200 ml-auto ${addressShow ? "rotate-180 text-[#186737]" : "group-hover:text-[#186737]"}`}
                  />
                </button>

                {addressShow && (
                  <div
                    className="absolute top-full left-0 mt-3 w-72 bg-white rounded-xl z-50 overflow-hidden"
                    style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.13), 0 4px 20px rgba(24,103,55,0.08)" }}
                  >
                    <div className="h-1 bg-linear-to-r from-[#186737] to-[#22a350]" />

                    {customer ? (
                      /* ── Logged in ── */
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-7 h-7 rounded-full bg-[#186737]/10 flex items-center justify-center shrink-0">
                            <MapPin size={13} className="text-[#186737]" />
                          </div>
                          <p className="text-sm font-bold text-gray-900">Delivery Address</p>
                        </div>

                        {resolvedDefault ? (
                          <div className="bg-gray-50 rounded-lg p-3 mb-3 text-xs text-gray-600 leading-relaxed space-y-0.5">
                            <p className="font-medium text-gray-800">
                              {[
                                resolvedDefault.address?.replace(/,\s*$/, ""),
                                resolvedDefault.city,
                                isUaeAddressCountry(resolvedDefault.country)
                                  ? null
                                  : resolvedDefault.state,
                              ].filter(Boolean).join(", ")}
                              {!isUaeAddressCountry(resolvedDefault.country) &&
                              resolvedDefault.zip_code
                                ? ` ${resolvedDefault.zip_code}`
                                : ""}
                            </p>
                            <p className="text-gray-500">{resolvedDefault.country}</p>
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400 mb-3 italic">No default address saved.</p>
                        )}

                        <Link
                          href="/dashboard/my-profile#addresses"
                          onClick={() => setAddressShow(false)}
                          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-[#186737] hover:bg-[#145c30] text-white text-xs font-semibold transition-colors"
                        >
                          <MapPin size={12} />
                          Manage Addresses
                        </Link>
                      </div>
                    ) : (
                      /* ── Not logged in ── */
                      <div className="p-4 text-center">
                        <div className="w-12 h-12 rounded-full bg-[#186737]/10 flex items-center justify-center mx-auto mb-3">
                          <MapPin size={20} className="text-[#186737]" />
                        </div>
                        <p className="text-sm font-bold text-gray-900 mb-1">Set Delivery Address</p>
                        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                          Login to view and manage your saved delivery addresses.
                        </p>
                        <Link
                          href="/login"
                          onClick={() => setAddressShow(false)}
                          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-[#186737] hover:bg-[#145c30] text-white text-xs font-semibold transition-colors"
                        >
                          Login to continue
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ── Search ── */}
              <SearchBar />

              {/* ── Phone / Contact Dropdown (xl only) ── */}
              <div
                className="relative hidden xl:block shrink-0"
                ref={contactRef}
              >
                <div
                  className={`flex items-center gap-1 xl:gap-1.5 border rounded-full px-2 xl:px-2.5 2xl:px-3 h-10 transition-colors group   ${showContact ? "border-[#186737]" : "border-gray-200 hover:border-[#186737]"}`}
                >
                  <a
                    href="tel:+971800467322"
                    className="flex items-center gap-1 xl:gap-1.5"
                  >
                    <div className="w-6 h-6 rounded-full bg-[#186737]/10 flex items-center justify-center shrink-0">
                      <Phone size={12} className="text-[#186737]" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] text-gray-400 leading-none">
                        Call Us
                      </span>
                      <span className="text-[10px] xl:text-[11px] 2xl:text-xs font-semibold text-green-900 leading-tight group-hover:text-[#186737] transition-colors">
                        800-467-322
                      </span>
                    </div>
                  </a>
                  <button
                    type="button"
                    aria-label="More contact options"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => setShowContact((v) => !v)}
                    className="flex items-center"
                  >
                    <ChevronDown
                      size={12}
                      className={`text-gray-400 transition-transform duration-200 ${showContact ? "rotate-180 text-[#186737]" : ""}`}
                    />
                  </button>
                </div>

                {showContact && (
                  <div
                    className="absolute top-full right-0 mt-3 w-70 bg-white rounded-xl z-50 overflow-hidden"
                    style={{
                      boxShadow:
                        "0 20px 60px rgba(0,0,0,0.13), 0 4px 20px rgba(24,103,55,0.08)",
                    }}
                  >
                    {/* Top green bar */}
                    <div className="h-1 bg-linear-to-r from-[#186737] to-[#22a350]" />

                    {/* Specialist info */}
                    <div className="p-4 pb-0">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-full bg-linear-to-br from-gray-200 to-gray-300 shrink-0 flex items-center justify-center border-2 border-white shadow-sm overflow-hidden">
                          <User size={22} className="text-gray-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-gray-900 text-[15px] leading-tight">
                            Need Help?
                          </p>
                          <p className="text-[12px] text-gray-500 leading-snug mt-0.5">
                            Opening a Restaurant?
                          </p>
                          <button className="text-[11px] text-[#186737] hover:underline mt-1 text-left">
                            From kitchen equipment to financing, we’ve got you
                            covered.
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex  border-gray-100s  w-[80%] mx-auto ">
                      <a
                        href="tel:+971800467322"
                        className="flex-1 flex flex-col items-center gap-1.5 py-3 hover:bg-[#f8fdf9] transition-colors group border-gray-100"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#186737]/10 flex items-center justify-center group-hover:bg-[#186737] transition-colors">
                          <Phone
                            size={15}
                            className="text-[#186737] group-hover:text-white transition-colors"
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-gray-600 group-hover:text-[#186737] transition-colors">
                          Call
                        </span>
                      </a>
                      <Link
                        className="flex-1 flex flex-col items-center gap-1.5 py-3 hover:bg-[#f8fdf9] transition-colors group  border-gray-100"
                        // onClick={handleModalOpen}
                        href="/create-quotation"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#186737]/10 flex items-center justify-center group-hover:bg-[#186737] transition-colors">
                          <MessageSquare
                            size={15}
                            className="text-[#186737] group-hover:text-white transition-colors"
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-gray-600 group-hover:text-[#186737] transition-colors">
                Create Quotation
                        </span>
                      </Link>
                      {/* <button className="flex-1 flex flex-col items-center gap-1.5 py-3.5 hover:bg-[#f8fdf9] transition-colors group">
                      <div className="w-9 h-9 rounded-full bg-[#186737]/10 flex items-center justify-center group-hover:bg-[#186737] transition-colors">
                        <Clock size={15} className="text-[#186737] group-hover:text-white transition-colors" />
                      </div>
                      <span className="text-[11px] font-semibold text-gray-600 group-hover:text-[#186737] transition-colors">Hours</span>
                    </button> */}
                    </div>
                  </div>
                )}
              </div>

              {/* ── Right Icons (desktop) ── */}
              <div className="hidden xl:flex items-center gap-1 flex-shrink-0">
                {/* Profile / Sign In */}
                {profileLoading ? (
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse" />
                    <div className="flex flex-col gap-1">
                      <div className="w-16 h-2 rounded bg-gray-100 animate-pulse" />
                      <div className="w-20 h-2.5 rounded bg-gray-100 animate-pulse" />
                    </div>
                  </div>
                ) : customer ? (
                  <div
                    className="relative"
                    onMouseEnter={handleProfileEnter}
                    onMouseLeave={handleProfileLeave}
                  >
                    <button className="flex items-center gap-2 px-2 py-1.5 rounded-[7px] hover:bg-gray-50 transition-colors group">
                      <div className="w-8 h-8 rounded-full bg-[#186737]/10 flex items-center justify-center">
                        <User size={16} className="text-[#186737]" />
                      </div>
                      <div className="flex flex-col items-start">
                        <span className="text-[10px] text-gray-400 leading-none">
                          My Account
                        </span>
                        <span className="text-xs font-semibold text-gray-800 flex items-center gap-0.5 leading-tight">
                          {customer.name}
                          <ChevronDown size={11} className="opacity-60" />
                        </span>
                      </div>
                    </button>
                    <ProfileDropdown show={showProfile} />
                  </div>
                ) : (
                <Link
  href="/login"
  className="flex items-center gap-2 px-2 py-1.5 rounded-[7px] hover:bg-gray-50 transition-colors group"
>
  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-[#186737]/10 transition-colors">
    <User
      size={16}
      className="text-gray-500 group-hover:text-[#186737] transition-colors"
    />
  </div>

  <div className="flex flex-col gap-1 items-start">
    <span className="text-[13px] text-black leading-none group-hover:text-[#186737] transition-colors">
      Sign in
    </span>
  </div>
</Link>
                )}

                <div className="w-px h-6 bg-gray-200 mx-1" />

                {/* Wishlist */}
                <Link
                  href="/wishlist"
                  aria-label={wishlistCount > 0 ? `Wishlist (${wishlistCount})` : "Wishlist"}
                  className="relative w-10 h-10 flex items-center justify-center rounded-[7px] hover:bg-gray-50 transition-colors group"
                >
                  <Heart
                    size={20}
                    className="text-gray-500 group-hover:text-[#186737] transition-colors"
                  />
                  {wishlistCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 min-w-4.5 h-4.5 bg-[#186737] text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none"
                    >
                      {wishlistCount > 99 ? "99+" : wishlistCount}
                    </span>
                  )}
                </Link>

                {/* Cart */}
                <Link
                  href={cartId ? `/cart/${cartId}` : "/cart"}
                  className="flex items-center gap-2 bg-[#186737] hover:bg-[#145c2e] transition-colors text-white rounded-[7px] pl-3 pr-4 h-10"
                >
                  <div className="relative">
                    <ShoppingCart size={18} />
                    {cartCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2 min-w-4.5 h-4.5 bg-white text-[#186737] text-[10px] font-black rounded-full flex items-center justify-center px-1 leading-none border border-[#186737]"
                      >
                        {cartLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold">Cart</span>
                </Link>
              </div>

              {/* ── Mobile Right (hamburger) ── */}
              <div className="flex xl:hidden items-center gap-1">
                {/* Mobile cart icon */}
                <Link
                  href="/cart"
                  aria-label={cartCount > 0 ? `Cart (${cartLabel})` : "Cart"}
                  className="relative w-9 h-9 sm:flex hidden items-center justify-center rounded-[7px] text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <ShoppingCart size={20} />
                  {cartCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 min-w-4 h-4 bg-[#186737] text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none"
                    >
                      {cartLabel}
                    </span>
                  )}
                </Link>
                <Link
                  href="/wishlist"
                  aria-label={wishlistCount > 0 ? `Wishlist (${wishlistCount})` : "Wishlist"}
                  className="relative w-9 h-9 sm:flex hidden items-center justify-center rounded-[7px] text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <Heart size={20} />
                  {wishlistCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 min-w-4 h-4 bg-[#186737] text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none"
                    >
                      {wishlistCount > 99 ? "99+" : wishlistCount}
                    </span>
                  )}
                </Link>
                <button
                  onClick={() => router.push("/search")}
                  aria-label="Search"
                  className="relative w-9 h-9 flex lg:hidden items-center justify-center rounded-[7px] text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <Search size={20} />
                </button>

                {/* Hamburger */}
                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                  <button
                    aria-label="Open menu"
                    className="w-9 h-9 flex items-center justify-center rounded-[7px] text-gray-600 hover:bg-gray-100 transition-colors"
                    onClick={() => setSheetOpen(true)}
                  >
                    <Menu size={20} />
                  </button>

                  <SheetContent
                    side="right"
                    className="p-0 w-[340px] sm:w-[380px] flex flex-col"
                  >
                    {/* Header */}
                    <SheetHeader className="flex flex-row items-center justify-between px-5 py-4 border-b border-gray-100">
                      <Image src={Logo} alt="HorecaStore" className="w-28" />
                      <SheetClose asChild>
                        <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
                          <X size={18} className="text-gray-500" />
                        </button>
                      </SheetClose>
                      <SheetTitle className="sr-only">
                        Navigation Menu
                      </SheetTitle>
                    </SheetHeader>

                    <div className="flex-1 overflow-y-auto">
                      {/* ── Auth section ── */}
                      {profileLoading ? (
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gray-100 animate-pulse flex-shrink-0" />
                          <div className="flex flex-col gap-1.5 flex-1">
                            <div className="w-24 h-3 rounded bg-gray-100 animate-pulse" />
                            <div className="w-16 h-2.5 rounded bg-gray-100 animate-pulse" />
                          </div>
                        </div>
                      ) : customer ? (
                        <div className="px-5 py-4 border-b border-gray-100 bg-[#f8fdf9]">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-[#186737]/15 flex items-center justify-center">
                                <User size={17} className="text-[#186737]" />
                              </div>
                              <div>
                                <p className="text-[13px] font-semibold text-gray-800">
                                  {customer.name}
                                </p>
                                <Link
                                  href="/dashboard"
                                  onClick={() => setSheetOpen(false)}
                                  className="text-[11px] text-[#186737] font-medium"
                                >
                                  View Profile
                                </Link>
                              </div>
                            </div>
                            <button
                              disabled={loggingOut}
                              onClick={async () => {
                                await dispatch(logoutUser());
                                dispatch(clearWishlist());
                                dispatch(clearCounts());
                                window.location.href = "/";
                              }}
                              className="flex items-center gap-1.5 text-[12px] text-red-500 font-medium border border-red-100 rounded-full px-3 py-1.5 hover:bg-red-50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {loggingOut ? (
                                <span className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <LogOut size={13} />
                              )}
                              Logout
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
                          <Link
                            href="/login"
                            onClick={() => setSheetOpen(false)}
                            className="flex-1 h-10 rounded-[9px] bg-[#186737] text-white text-sm font-semibold flex items-center justify-center hover:bg-[#145c2e] transition-colors"
                          >
                            Sign In
                          </Link>
                          <Link
                            href="/register"
                            onClick={() => setSheetOpen(false)}
                            className="flex-1 h-10 rounded-[9px] border border-gray-200 text-gray-700 text-sm font-semibold flex items-center justify-center hover:border-[#186737] hover:text-[#186737] transition-colors"
                          >
                            Register
                          </Link>
                        </div>
                      )}

                      <div
                        className="px-5 py-3 border-b border-gray-100 xl:hidden relative z-20"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                          Country
                        </p>
                        <HeaderCountrySelect fullWidth />
                      </div>

                      {/* Nav links */}
                      {NAV_LINKS.map((link) => {
                        const isQuote = link.label === "Request a Quote";
                        const isSale = link.label === "Mega Sale";

                        const rowClass = isQuote
                          ? "flex items-center gap-2.5 px-5 py-[13px] border-b border-gray-100 text-[15px] font-bold bg-[#f0f9f4] text-[#186737] hover:bg-[#e5f4ea] transition-colors"
                          : `flex items-center px-5 py-[14px] border-b border-gray-100 text-[15px] font-medium hover:bg-gray-50 transition-colors ${isSale ? "text-red-500" : "text-gray-900"}`;

                        const content = isQuote ? (
                          <>
                            <span className="w-7 h-7 rounded-full bg-[#186737] flex items-center justify-center shrink-0">
                              <FileText size={13} className="text-white" />
                            </span>
                            <span className="flex-1">{link.label}</span>
                            <span className="text-[9px] font-bold uppercase tracking-wide bg-[#186737] text-white px-2 py-0.5 rounded-full shrink-0">
                              Free
                            </span>
                          </>
                        ) : (
                          link.label
                        );

                        return link.isModal ? (
                          <button key={link.label} onClick={handleModalOpen} className={rowClass}>
                            {content}
                          </button>
                        ) : (
                          <Link key={link.label} href={link.href} className={rowClass}>
                            {content}
                          </Link>
                        );
                      })}
                      {/* <Link
                                          href={"/brands"}
                                        className={`flex items-center px-5 py-[14px] border-b border-gray-100 text-[15px] font-medium  hover:bg-gray-50 transition-colors "text-gray-900"}` }
                                        >
                                       Shop by Brands
                                        </Link> */}
                      {/* {NAV_LINKS.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setSheetOpen(false)}
                        className={`flex items-center px-5 py-[14px] border-b border-gray-100 text-[15px] font-medium  hover:bg-gray-50 transition-colors ${link.label==="Mega Sale" ?"text-red-500" : "text-gray-900"}` }
                      >
                        {link.label}
                      </Link>
                    ))} */}

                      {/* Categories label */}
                      <div className="px-5 pt-4 pb-2">
                        <span className="text-[10px] font-bold tracking-widest uppercase text-gray-400">
                          Categories
                        </span>
                      </div>

                      {/* Category accordion */}
                      {navItemData.map((cat) => (
                        <MobileNavItem
                          key={cat.id}
                          item={cat}
                          depth={0}
                          onClose={() => setSheetOpen(false)}
                        />
                      ))}

                      <div className="h-6" />
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
            </div>
          </div>
        </div>
      </div>
      <FinancingModal
        isOpen={isModalOpen.modalOne}
        onClose={handleModalClose}
        title="Get a Financing Quote"
      />
    </>
  );
}
