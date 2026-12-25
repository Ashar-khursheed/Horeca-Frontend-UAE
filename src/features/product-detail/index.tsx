"use client";

import Breadcrumb from "@/components/breadcum";
import { ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { makeApiRequest } from "@/apis/axios-instance";
import { apiUrls } from "@/apis/api-endpoint";

import AlternateAiProducts from "./alternate-ai-products";
import RecommendedProducts from "./recommended-products";
import { OverviewSection } from "./overview-section";
import { ProductGallery } from "./product-gallery";
import { ProductInfo } from "./product-info";
import { PurchasePanel } from "./purchase-panel";
import { QASection } from "./qa-section";
import { ReviewsSection } from "./reviews-section";
import { SpecificationsSection } from "./specifications-section";
import type {
  NutritionFact,
  ProductDetailResponse,
  ProductReview,
  VariantItem,
} from "./types";
import { useLocationData } from "@/utils/locationStorage";
import { ReportErrorModal } from "./report-error-modal";
import { trackGtmEvent } from "@/utils/gtm";
import AddReviewModal from "@/components/add-review-modal";
import { PriceComparisonCard } from "./price-comparison-card";
import RecentlyViewedSection from "../category/recently-viewed-section";
import SpinWheelModal from "./spin-wheel-modal";
import { CompareTray } from "@/components/compare/compare-tray";
import type { CompareProduct } from "@/utils/compareStorage";
import { getCountryCodeClient, isManualCountry } from "@/utils/country";
import { STORE_COUNTRY_CODE } from "@/utils/site-url";

interface Props {
  productData: ProductDetailResponse;
  locale: string;
  categorySlug: string;
  subCategorySlug: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  similarProductsGuest?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  alternateProducts?: any[];
  nutritionFacts?: NutritionFact[];
}

const slugToLabel = (slug: string) =>
  slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

// Resolve a value that may come from the API as a localized { en, ar } object or a plain string
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const resolveAttr = (v: any): string => {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object") return v.en ?? v.ar ?? String(v);
  return String(v);
};

const localeText = (value: unknown, locale: string) => {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "object") {
    const field = value as { en?: string | null; ar?: string | null };
    const picked = locale === "ar" ? field.ar : field.en;
    return typeof picked === "string" ? picked.trim() : "";
  }
  return "";
};

const ProductDetailPage = ({
  productData: initialProductData,
  locale = "en",
  categorySlug,
  subCategorySlug,
  similarProductsGuest: initialSimilarProducts = [],
  alternateProducts: initialAlternateProducts = [],
  nutritionFacts = [],
}: Props) => {
  const [productData, setProductData] = useState<ProductDetailResponse>(initialProductData);
  const [similarProductsGuest, setSimilarProductsGuest] = useState(initialSimilarProducts);
  const [alternateProducts, setAlternateProducts] = useState(initialAlternateProducts);

  useEffect(() => {
    setProductData(initialProductData);
    setSimilarProductsGuest(initialSimilarProducts);
    setAlternateProducts(initialAlternateProducts);
  }, [initialProductData, initialSimilarProducts, initialAlternateProducts]);

  // ISR HTML is cached in STORE_COUNTRY_CODE ("AE" / AED). When the user
  // manually switched to another country (e.g. Saudi Arabia -> SAR), refetch
  // live product & recommendation prices in the selected currency.
  useEffect(() => {
    if (!isManualCountry()) return;
    let cancelled = false;
    getCountryCodeClient().then((code) => {
      if (cancelled || !code || code === STORE_COUNTRY_CODE) return;
      const slug =
        initialProductData.url?.split("/").filter(Boolean).pop() ||
        window.location.pathname.split("/").filter(Boolean).pop() ||
        "";
      if (!slug) return;
      Promise.all([
        makeApiRequest<{ data: ProductDetailResponse }>(apiUrls.PRODUCT_DETAIL(slug), {
          params: { lang: locale },
        }).catch(() => null),
        makeApiRequest<{ data: any[] }>(apiUrls.SIMILAR_PRODUCTS_FOR_GUEST_USERS(slug), {
          params: { lang: locale },
        }).catch(() => null),
        makeApiRequest<{ data: any[] }>(apiUrls.ALTERNATE_PRODUCTS_FOR_AUTHENTIC_USERS(slug), {
          params: { lang: locale },
        }).catch(() => null),
      ]).then(([prodRes, simRes, altRes]) => {
        if (cancelled) return;
        if (prodRes?.data) setProductData(prodRes.data);
        if (simRes?.data) setSimilarProductsGuest(simRes.data);
        if (altRes?.data) setAlternateProducts(altRes.data);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [initialProductData.id, initialProductData.url, locale]);

  const name = productData.name ?? "";
  const images = productData.images ?? [];
  const description = productData.description ?? [];
  const benefitsFeatures = productData.benefits_features ?? [];
  const state = useLocationData();
  const router = useRouter();
  useEffect(() => {
    if (!productData.id) return;
    const token = localStorage.getItem("token");
    if (token) {
      makeApiRequest(apiUrls.ADD_RECENT_PRODUCT, {
        method: "POST",
        data: { product_id: String(productData.id) },
      }).catch(() => {});
    } else {
      makeApiRequest(apiUrls.GUEST_VIEW_PRODUCT, {
        method: "POST",
        data: { product_id: String(productData.id) },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      })
        .then((res: any) => {
          if (res?.guest_token) {
            localStorage.setItem("guest_token", res.guest_token);
          }
        })
        .catch(() => {});
    }
  }, [productData.id]);

  // GTM view_item event
  useEffect(() => {
    if (!productData.id) return;

    const price = productData.sale_price > 0 ? productData.sale_price : productData.price;
    const sku = productData.sku ?? "";
    const itemName = typeof productData.name === "string" ? productData.name : (productData.name as any)?.en ?? "";
    const currency = productData.currency?.symbol || "AED";
    const vendorId = productData.suppliers?.[0]?.vendor_id ?? "";

    void trackGtmEvent("view_item", {
      currency,
      value: price,
      items: [
        {
          item_id: sku || String(productData.id),
          item_name: itemName || "Unknown Product",
          index: 0,
          item_brand: "",
          item_category: categorySlug || "",
          item_list_id: String(productData.id),
          item_list_name: itemName || "Unknown Product",
          item_variant: "",
          location_id: String(vendorId),
          price,
          quantity: 1,
        },
      ],
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productData.id]);

  const supplier = productData.suppliers?.[0] ?? null;
  const activePrice =
    productData.sale_price > 0 ? productData.sale_price : productData.price;
  const unit =
    resolveAttr(productData.selling_type?.attribute_value_unit) || "Each";
  const currencySymbol = productData.currency?.symbol ?? "";
  const brand =
    resolveAttr(
      productData.attributes?.find(
        (a) => resolveAttr(a.attribute_name) === "Manufacturer",
      )?.attribute_value,
    ) ?? "";

  const allSpecs = (productData.attributes ?? []).map((a) => {
    const attrVal = resolveAttr(a.attribute_value);
    return {
      attribute_name: resolveAttr(a.attribute_name),
      attribute_value: a.measurement_unit
        ? `${attrVal} ${a.measurement_unit}`
        : attrVal,
    };
  });
  const mid = Math.ceil(allSpecs.length / 2);
  const specifications = {
    left: allSpecs.slice(0, mid),
    right: allSpecs.slice(mid),
  };

  const overview = description.join("");
  const qaItems = (productData.faqs ?? [])
    .map((f) => ({
      id: f.id,
      question: localeText(f.question, locale),
      answer: localeText(f.answer, locale),
    }))
    .filter((f) => f.question || f.answer);

  const avgRating = productData.avg_rating ?? 0;
  const variantGroups = new Map<string, VariantItem[]>();

  const compareProduct: CompareProduct = {
    id: productData.id,
    name,
    image: images[0] ?? "",
    url: `/${categorySlug}/${subCategorySlug}/${productData.url?.split("/").pop() ?? ""}`,
    price: productData.price,
    salePrice: productData.sale_price > 0 ? productData.sale_price : undefined,
    currency: currencySymbol,
    brand,
    sku: productData.sku,
    rating: avgRating,
    totalReviews: productData.total_reviews,
    specs: allSpecs.slice(0, 16).map((s) => ({ name: s.attribute_name, value: s.attribute_value })),
    vendorId: supplier?.vendor_id,
    minQuantity: (supplier as { min_quantity?: number } | null)?.min_quantity,
    isFixed: !!(supplier as { is_fixed?: boolean | number } | null)?.is_fixed,
    quoteAvailable: !!(productData as unknown as { quote_available?: boolean | number }).quote_available,
  };

  const reviews = (productData.reviews ?? []).map((r) => ({
    id: r.id,
    author: r.customer_name,
    verified: true,
    date: r.created_at,
    rating: r.star,
    title: "",
    body: r.comment,
    helpful: 0,
    images: r.images,
  }));

  const ratingDist = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((r) => r.rating === stars).length,
  }));

  const [selectedVariants, setSelectedVariants] = useState<
    Record<string, VariantItem>
  >({});
  const [openOverview, setOpenOverview] = useState(false);
  const [openReviews, setOpenReviews] = useState(false);
  const [openFaq, setOpenFaq] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const selectVariant = (label: string, variant: VariantItem) => {
    setSelectedVariants((prev) => ({ ...prev, [label]: variant }));
  };

  const crumbs =
    productData.breadcrumbs && productData.breadcrumbs.length > 0
      ? [
          { label: "Home", href: "/" },
          ...productData.breadcrumbs.map((b) => ({
            label: b.name,
            href: b.url,
          })),
          { label: name, href: null },
        ]
      : [
          { label: "Home", href: "/" },
          { label: slugToLabel(categorySlug), href: `/${categorySlug}` },
          {
            label: slugToLabel(subCategorySlug),
            href: `/${categorySlug}/${subCategorySlug}`,
          },
          { label: name, href: null },
        ];

  return (
    <div>
      <main className="min-h-screen bg-gray-50">
        <Breadcrumb crumbs={crumbs} />

        <div className="global-container mx-auto px-4 sm:px-6 md:py-6 py-0 ">
          <div className="grid grid-cols-1 xl:hidden">
            <div className="relative lg:sticky lg:top-4">
              <ProductGallery
                images={images}
                productName={name}
                productId={productData.id}
                inWishlist={productData.in_wishlist}
                rawProduct={productData}
                compareProduct={compareProduct}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[35%_36%_26%] 2xl:grid-cols-[36%_38%_26%] gap-4 items-start md:mt-11 mt-11 xl:mt-0">
            <div className="relative lg:sticky lg:top-4 hidden xl:block">
              <ProductGallery
                images={images}
                productName={name}
                productId={productData.id}
                inWishlist={productData.in_wishlist}
                rawProduct={productData}
                compareProduct={compareProduct}
              />
            </div>

            <ProductInfo
              name={name}
              model={productData.sku}
              avgRating={avgRating}
              totalReviews={productData.total_reviews}
              benefitsFeatures={benefitsFeatures}
              variantGroups={variantGroups}
              selectedVariants={selectedVariants}
              onSelectVariant={selectVariant}
              variants={
                (productData.variants ?? []) as import("./types").VariantItem[]
              }
              parentId={productData.id}
              activePrice={activePrice}
              activeOriginal={productData.price}
              unit={unit}
              currency={productData.currency?.symbol || "AED"}
              freeShipping={supplier?.free_shipping ?? false}
              deliveryDays={supplier?.delivery_days ?? ""}
              returnPolicy={supplier?.return_policy ?? ""}
              accessories={productData.accessories ?? []}
              product={productData}
            />

            <PurchasePanel
              activePrice={activePrice}
              activeOriginal={productData.price}
              unit={unit}
              currency={productData.currency?.symbol || "AED"}
              freeShipping={supplier?.free_shipping ?? false}
              deliveryDays={supplier?.delivery_days ?? ""}
              shipTo={
                supplier
                  ? `${supplier.vendor.city}, ${supplier.vendor.country}`
                  : ""
              }
              returnPolicy={supplier?.return_policy ?? ""}
              accessories={productData.accessories ?? []}
              phone=""
              brand={brand}
              brandLogo=""
              brandUrl=""
              productData={productData}
              nutritionFacts={nutritionFacts}
            />

           <div className="md:hidden block">
             <PriceComparisonCard productData={productData} />
           </div>
          </div>

          <AlternateAiProducts
            similarProductsGuest={similarProductsGuest}
            alternateProducts={alternateProducts}
          />

          <div className="mt-3 bg-white rounded-[7px] border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-300">
              <h2 className="heading-font-size font-bold text-gray-900">
                Key Specification
              </h2>
            </div>
            <div className="p-6">
              <SpecificationsSection specifications={specifications} />
            </div>
          </div>

          {overview && (
            <div className="mt-3 bg-white rounded-[7px] border border-gray-100 shadow-sm overflow-hidden">
              {/* Mobile: accordion header */}
              <button
                className="md:hidden w-full flex items-center justify-between px-6 py-4 text-left"
                onClick={() => setOpenOverview((v) => !v)}
              >
                <h2 className="heading-font-size font-bold text-gray-900">
                  Product Description
                </h2>
                {openOverview ? (
                  <ChevronUp size={18} className="text-gray-500 shrink-0" />
                ) : (
                  <ChevronDown size={18} className="text-gray-500 shrink-0" />
                )}
              </button>
              {/* Desktop: static header */}
              <div className="hidden md:block px-6 py-4 border-b border-gray-300">
                <h2 className="heading-font-size font-bold text-gray-900">
                  Product Description
                </h2>
              </div>
              <div
                className={`px-6 py-5 ${openOverview ? "block" : "hidden"} md:block`}
              >
                <OverviewSection overview={overview} />
              </div>
            </div>
          )}

          {/* {avgRating > 0 && ( */}
          <div className="mt-3 bg-white rounded-[7px] border border-gray-100 shadow-sm overflow-hidden">
            {/* Mobile: accordion header */}
            <button
              className="md:hidden w-full flex items-center justify-between px-6 py-4 text-left"
              onClick={() => setOpenReviews((v) => !v)}
            >
              <h2 className="heading-font-size font-bold text-gray-900">
                Customer Ratings &amp; Reviews
              </h2>
              {openReviews ? (
                <ChevronUp size={18} className="text-gray-500 shrink-0" />
              ) : (
                <ChevronDown size={18} className="text-gray-500 shrink-0" />
              )}
            </button>
            {/* Desktop: static header */}
            <div className="hidden md:flex px-6 py-4 border-b border-gray-300 flex-col sm:flex-row sm:items-center gap-4 justify-between">
              <div>
                <h2 className="heading-font-size font-bold text-gray-900">
                  Customer Ratings &amp; Reviews
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Real reviews from hotels, restaurants, and chefs who&apos;ve
                  used this product.
                </p>
              </div>
              <button
                onClick={() => setReviewModalOpen(true)}
                className="bg-[#186737] px-4 hover:bg-[#145c30] text-white text-sm font-bold py-2.5 rounded-[7px] transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle size={15} strokeWidth={2} />
                Leave a Review
              </button>
            </div>
            {reviews.length > 0 && (
              <div className={`p-6 ${openReviews ? "block" : "hidden"} md:block`}>
                <ReviewsSection
                  avgRating={avgRating}
                  reviews={reviews}
                  ratingDist={ratingDist}
                  productId={productData.id}
                />
              </div>
            )}
          </div>
          {/* )} */}

          {qaItems.length > 0 && (
            <div className="mt-3 bg-white rounded-[7px] border border-gray-100 shadow-sm overflow-hidden">
              {/* Mobile: accordion header */}
              <button
                className="md:hidden w-full flex items-center justify-between px-6 py-4 text-left"
                onClick={() => setOpenFaq((v) => !v)}
              >
                <h2 className="heading-font-size font-bold text-gray-900">
                  Questions from buyers like you
                </h2>
                {openFaq ? (
                  <ChevronUp size={18} className="text-gray-500 shrink-0" />
                ) : (
                  <ChevronDown size={18} className="text-gray-500 shrink-0" />
                )}
              </button>
              {/* Desktop: static header */}
              <div className="hidden md:block px-6 py-4 border-b border-gray-300">
                <h2 className="heading-font-size font-bold text-gray-900">
                  Questions from buyers like you
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Answered to help you make right decisions
                </p>
              </div>
              <div className={`p-6 ${openFaq ? "block" : "hidden"} md:block`}>
                <QASection items={qaItems} productId={productData.id} />
              </div>
            </div>
          )}

          <RecommendedProducts
            productSlug={productData.url.split("/").pop() ?? ""}
          />
          <RecentlyViewedSection excludeId={productData.id} container={false} />
          {/* Report error trigger */}
          {/* <div className="mt-3 flex items-center justify-center gap-1.5 py-3">
            <span className="text-sm text-gray-400">Spot something off?</span>
            <button
              onClick={() => setReportOpen(true)}
              className="text-sm text-[#186737] font-semibold hover:underline transition"
            >
              Help us improve this page.
            </button>
          </div> */}
          <AddReviewModal
            isOpen={reviewModalOpen}
            onClose={() => setReviewModalOpen(false)}
            productId={productData.id}
            onSuccess={() => router.refresh()}
          />
          <ReportErrorModal
            isOpen={reportOpen}
            onClose={() => setReportOpen(false)}
            productId={productData.id}
          />
        </div>
      </main>
      {/* <SpinWheelModal />
      <CompareTray /> */}
    </div>
  );
};

export default ProductDetailPage;
