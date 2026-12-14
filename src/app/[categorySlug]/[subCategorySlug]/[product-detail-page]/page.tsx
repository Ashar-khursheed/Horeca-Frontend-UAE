import type { Metadata } from 'next'
import { getLocale } from 'next-intl/server'
import { notFound, redirect } from 'next/navigation'

import { apiUrls } from '@/apis/api-endpoint'
import { makeApiCallSSR } from '@/apis/ssr-fetch'
import ProductDetailPage from '@/features/product-detail'
import ProductJsonLd from '@/features/product-detail/json-ld-schema'
import type { NutritionFact, ProductDetailResponse } from '@/features/product-detail/types'
import { cookies, headers } from 'next/headers'
import { revalidate } from '@/utils'
import { buildSelfCanonicalUrl, STORE_COUNTRY_CODE } from '@/utils/site-url'
import { normalizeProductSchema } from '@/utils/product-schema'
import { breadcrumbList, cleanTitle, labelFromSlug } from '@/utils/seo-jsonld'

interface PageProps {
  params: Promise<{
    categorySlug: string
    subCategorySlug: string
    'product-detail-page': string
  }>
}

async function fetchProduct(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: ProductDetailResponse }>(
    apiUrls.PRODUCT_DETAIL(slug),
    { lang: locale },
    { revalidate: revalidate, withAuth, countryCode },
  )
}
async function fetchSimilarProductsForGuestUser(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: any[] }>(
    apiUrls.SIMILAR_PRODUCTS_FOR_GUEST_USERS(slug),
    { lang: locale },
    { revalidate: revalidate, withAuth, countryCode },
  )
}
async function fetchAlternateProducts(slug: string, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: any[] }>(
    apiUrls.ALTERNATE_PRODUCTS_FOR_AUTHENTIC_USERS(slug),
    { lang: locale },
    { revalidate: revalidate, withAuth, countryCode },
  )
}
async function fetchNutritionFacts(productId: number, locale: string, withAuth: boolean, countryCode: string) {
  return makeApiCallSSR<{ data: NutritionFact[] }>(
    apiUrls.NUTRITION_FACTS(productId),
    { lang: locale },
    { revalidate: revalidate, withAuth, countryCode },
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
  const { 'product-detail-page': productSlug, categorySlug, subCategorySlug } = await params
  const locale = await getLocale()

  const [cookieStore, reqHeaders] = await Promise.all([cookies(), headers()])
  const countryCode =
    reqHeaders.get('x-country-code') ??
    cookieStore.get('hc_cc')?.value ??
    'US'

  const res = await fetchProduct(productSlug, locale, false, countryCode)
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

  const canonicalUrl = product.url
    ? buildSelfCanonicalUrl(product.url)
    : buildSelfCanonicalUrl(categorySlug, subCategorySlug, productSlug)

  return {
    title: title ?? undefined,
    description,
    // robots: liveProductRobots(),
    robots: { index: true, follow: true },
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: ogTitle,
      description: ogDesc,
      url: canonicalUrl,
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
  const { 'product-detail-page': productSlug, categorySlug, subCategorySlug } = await params
  const [cookieStore, reqHeaders] = await Promise.all([cookies(), headers()]);
  const isLoggedIn  = !!cookieStore.get("token")?.value;
  const countryCode =
    reqHeaders.get('x-country-code') ??
    cookieStore.get('hc_cc')?.value ??
    'US'
  const locale = await getLocale()

  const productData = await fetchProduct(productSlug, locale, isLoggedIn, countryCode)

  if (!productData?.data) notFound()

  const [similarProductsGuest, alternateProducts, nutritionFacts] = await Promise.all([
    fetchSimilarProductsForGuestUser(productSlug, locale, isLoggedIn, countryCode),
    fetchAlternateProducts(productSlug, locale, isLoggedIn, countryCode),
    fetchNutritionFacts(productData.data.id, locale, isLoggedIn, countryCode),
  ])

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
  // converted amount labelled AED/USD. Always build structured data from the
  // store-country response. Guest fetch, cached like the main product fetch.
  const schemaSource =
    countryCode === STORE_COUNTRY_CODE
      ? productData
      : await fetchProduct(productSlug, locale, false, STORE_COUNTRY_CODE)
  const canonicalUrl = buildSelfCanonicalUrl(categorySlug, subCategorySlug, productSlug)
  const schema = normalizeProductSchema(
    schemaSource?.data?.seo?.seo_schema,
    canonicalUrl,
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
        productData={productData.data}
        locale={locale}
        categorySlug={categorySlug}
        subCategorySlug={subCategorySlug}
        similarProductsGuest={similarProductsGuest?.data ?? []}
        alternateProducts={alternateProducts?.data ?? []}
        nutritionFacts={nutritionFacts?.data ?? []}
      />
    </>
  )
}
