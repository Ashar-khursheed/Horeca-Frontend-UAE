import { cache } from 'react'
import type { Metadata } from 'next'
import { getLocale } from 'next-intl/server'
import { notFound, redirect } from 'next/navigation'

import { apiUrls } from '@/apis/api-endpoint'
import { makeApiCallSSR } from '@/apis/ssr-fetch'
import ProductDetailPage from '@/features/product-detail'
import ProductJsonLd from '@/features/product-detail/json-ld-schema'
import type { NutritionFact, ProductDetailResponse } from '@/features/product-detail/types'
import { cookies } from 'next/headers'
import { revalidate } from '@/utils'
import { SITE_URL, STORE_COUNTRY_CODE, STORE_CURRENCY } from '@/utils/site-url'
import { stripPrivateFields } from '@/utils/strip-private-fields'
import { normalizeProductSchema } from '@/utils/product-schema'
import { breadcrumbList, cleanTitle, labelFromSlug } from '@/utils/seo-jsonld'

interface PageProps {
  params: Promise<{
    categorySlug: string
    subCategorySlug: string
    'product-detail-page': string
  }>
}

const fetchProductCached = cache(
  async (slug: string, locale: string, countryCode: string) =>
    makeApiCallSSR<{ data: ProductDetailResponse }>(
      apiUrls.PRODUCT_DETAIL(slug),
      { lang: locale },
      { revalidate: revalidate, withAuth: false, countryCode },
    ),
)

async function fetchProduct(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  if (!withAuth) {
    return fetchProductCached(slug, locale, countryCode)
  }
  return makeApiCallSSR<{ data: ProductDetailResponse }>(
    apiUrls.PRODUCT_DETAIL(slug),
    { lang: locale },
    { revalidate: 0, withAuth: true, countryCode },
  )
}
async function fetchSimilarProductsForGuestUser(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: any[] }>(
    apiUrls.SIMILAR_PRODUCTS_FOR_GUEST_USERS(slug),
    { lang: locale },
    { revalidate: withAuth ? 0 : revalidate, withAuth, countryCode },
  )
}
async function fetchAlternateProducts(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: any[] }>(
    apiUrls.ALTERNATE_PRODUCTS_FOR_AUTHENTIC_USERS(slug),
    { lang: locale },
    { revalidate: withAuth ? 0 : revalidate, withAuth, countryCode },
  )
}
async function fetchNutritionFacts(productId: number, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: NutritionFact[] }>(
    apiUrls.NUTRITION_FACTS(productId),
    { lang: locale },
    { revalidate: withAuth ? 0 : revalidate, withAuth, countryCode },
  )
}
// const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://test-us.thehorecastore.co/api"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
// async function fetchSimilarProductsForAuthenticUser(slug: string, locale: string): Promise<any[] | null> {
//   try {
//     const cookieStore = await cookies()
//     const token = cookieStore.get("token")?.value

//     const url = `${API_BASE}/frontend/products/${slug}/similar?lang=${locale}`
//     const res = await fetch(url, {
//       next: { revalidate: 0 }, // no cache — auth-protected endpoint
//       headers: {
//         "Content-Type": "application/json",
//         ...(token ? { Authorization: `Bearer ${token}` } : {}),
//       },
//     })
//     if (!res.ok) return null
//     // eslint-disable-next-line @typescript-eslint/no-explicit-any
//     const json: any = await res.json()
//     // API returns { success: true, data: [...] }
//     return Array.isArray(json?.data) ? json.data : null
//   } catch {
//     return null
//   }
// }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const [{ 'product-detail-page': productSlug, categorySlug, subCategorySlug }, locale] = await Promise.all([
    params,
    getLocale(),
  ])

  // Prices are always shown in the store currency (OMR), whatever the
  // visitor's country.
  const res = await fetchProduct(productSlug, locale, false, STORE_COUNTRY_CODE)
  const product = res?.data
  // Missing product: render the not-found page's noindex without an
  // "index, follow" from this metadata. (The status stays 200 because the page
  // streams under loading.tsx; noindex keeps it out of the index.)
  if (!product) notFound()

  const seo = product.seo

  // cleanTitle removes doubled spaces/separators left by empty template fields.
  const title = cleanTitle(seo?.meta_title) || cleanTitle(seo?.title_tag) || product.name || productSlug
  const description = seo?.meta_description || undefined

  const ogTitle = seo?.og_title || seo?.meta_title || undefined
  const ogDesc = seo?.og_description || seo?.meta_description || undefined
  const ogImg = seo?.og_image_url && seo.og_image_url !== 'null' && seo.og_image_url !== ''
    ? seo.og_image_url
    : undefined
  const firstImg = product.images?.[0]

  return {
    title: title ?? undefined,
    description,
    // robots: liveProductRobots(),
    robots: {index: true, follow: true} ,
    alternates: {
      canonical: `${SITE_URL}/${categorySlug}/${subCategorySlug}/${productSlug}`,
    },
    openGraph: {
      title: ogTitle,
      description: ogDesc,
      url: `${SITE_URL}${product.url}`,
      images: ogImg
        ? [{ url: ogImg }]
        : firstImg
        ? [{ url: firstImg }]
        : undefined,
      type: 'website',
    },
  }
}

export default async function ProductDetailSlugPage({ params }: PageProps) {
  const [{ 'product-detail-page': productSlug, categorySlug, subCategorySlug }, cookieStore, locale] = await Promise.all([
    params,
    cookies(),
    getLocale(),
  ])
  const isLoggedIn  = !!cookieStore.get("token")?.value;
  // Every visitor (including the US) sees OMR prices.
  const countryCode = STORE_COUNTRY_CODE

  // Fetch product, similar products, and alternate products in parallel —
  // only nutritionFacts depends on productData.data.id.
  const [productData, similarProductsGuest, alternateProducts] = await Promise.all([
    fetchProduct(productSlug, locale, isLoggedIn, countryCode),
    fetchSimilarProductsForGuestUser(productSlug, locale, isLoggedIn, countryCode),
    fetchAlternateProducts(productSlug, locale, isLoggedIn, countryCode),
  ])

  if (!productData?.data) notFound()

  const nutritionFacts = await fetchNutritionFacts(productData.data.id, locale, isLoggedIn, countryCode)

  // If category/subcategory in the URL don't match the product's canonical path,
  // redirect to product.data.url instead of 404ing a product that exists.
  // Product URL format: /categorySlug/subCategorySlug/productSlug
  const productUrl = productData.data.url ?? ""
  const urlParts = productUrl.replace(/^\//, "").split("/")
  const expectedCategory = urlParts[0]
  const expectedSubCategory = urlParts[1]

  if (
    expectedCategory &&
    expectedSubCategory &&
    (categorySlug !== expectedCategory || subCategorySlug !== expectedSubCategory)
  ) {
    const requestedUrl = `/${categorySlug}/${subCategorySlug}/${productSlug}`
    const canonicalUrl = productUrl.startsWith("/") ? productUrl : `/${productUrl}`
    console.warn("[product-pdp] category path mismatch — redirecting", {
      requestedUrl,
      canonicalUrl,
      productSlug,
    })
    redirect(canonicalUrl)
  }

  // The API converts prices to the visitor's country but the schema keeps the
  // store currency, so a visitor (or crawler) outside the store country got a
  // converted amount labelled OMR/USD. Always build structured data from the
  // store-country response. Guest fetch, cached like the main product fetch.
  const canonicalUrl = `${SITE_URL}/${categorySlug}/${subCategorySlug}/${productSlug}`
  // Price in the schema = the price shown on the page (sale price if set).
  const shownPrice =
    productData.data.sale_price > 0
      ? productData.data.sale_price
      : productData.data.price
  const inStock = productData.data.suppliers?.some((sp) => sp.in_stock)
  const schema = normalizeProductSchema(
    productData.data.seo?.seo_schema,
    canonicalUrl,
    { price: shownPrice, currency: STORE_CURRENCY, inStock },
    locale,
  )



  return (
    <>
      <ProductJsonLd schema={schema} />
      <ProductJsonLd
        schema={breadcrumbList([
          { name: 'Home', path: '/' },
          { name: labelFromSlug(categorySlug), path: `/${categorySlug}` },
          { name: labelFromSlug(subCategorySlug), path: `/${categorySlug}/${subCategorySlug}` },
          { name: productData.data.name ?? labelFromSlug(productSlug), path: `/${categorySlug}/${subCategorySlug}/${productSlug}` },
        ])}
      />
      <ProductDetailPage
        productData={stripPrivateFields(productData.data)}
        locale={locale}
        categorySlug={categorySlug}
        subCategorySlug={subCategorySlug}
        similarProductsGuest={stripPrivateFields(similarProductsGuest?.data ?? [])}
        alternateProducts={stripPrivateFields(alternateProducts?.data ?? [])}
        nutritionFacts={nutritionFacts?.data ?? []}
      />
    </>
  )
}
