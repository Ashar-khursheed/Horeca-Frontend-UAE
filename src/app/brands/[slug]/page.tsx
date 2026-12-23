import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { makeApiCallSSR } from "@/apis/ssr-fetch";
import { apiUrls } from "@/apis/api-endpoint";
import BrandDetailFeature, { type BrandDetailResponse } from "@/features/brand-detail";
import ProductJsonLd from "@/features/product-detail/json-ld-schema";
import { buildSelfCanonicalUrl, STORE_COUNTRY_CODE } from "@/utils/site-url";

export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const countryCode = STORE_COUNTRY_CODE;
  const data = await makeApiCallSSR<BrandDetailResponse>(
    apiUrls.BRAND_BY_SLUG(slug),
    {},
    { revalidate: 300, countryCode },
  );

  const brand = data?.data;
  // Missing brand: no "index, follow" next to the not-found page's noindex.
  if (!brand) notFound();
  const seo   = brand?.seo_url;

  const safe = (v?: string | null) => (!v || v === "undefined" ? undefined : v);

  const titleTag  = safe(seo?.title_tag?.en);
  const metaTitle = safe(seo?.meta_title?.en);
  const metaDesc  = safe(seo?.meta_description?.en);
  const ogTitle   = safe(seo?.og_title?.en) ?? metaTitle;
  const ogDesc    = safe(seo?.og_description?.en) ?? metaDesc;
  const bannerImg = safe(seo?.banner_image_url?.en);
  const bannerAlt = safe(seo?.banner_image_alt_text?.en);

  const canonicalUrl = buildSelfCanonicalUrl("brands", slug);

  return {
    title:       titleTag ?? metaTitle ?? brand?.name?.en ?? slug,
    description: metaDesc ?? undefined,
    robots: { index: true, follow: true },
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title:       ogTitle ?? undefined,
      description: ogDesc  ?? undefined,
      url:  canonicalUrl,
      type: "website",
      images: bannerImg ? [{ url: bannerImg, alt: bannerAlt ?? "" }] : undefined,
    },
  };
}

export default async function BrandDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const countryCode = STORE_COUNTRY_CODE;
  const data = await makeApiCallSSR<BrandDetailResponse>(
    apiUrls.BRAND_BY_SLUG(slug),
    { page: 1 },
    { revalidate: 300, countryCode },
  );
  const schemaObj = data?.data?.seo_url?.seo_schema?.en;
  const schema: string | null | undefined = typeof schemaObj === "string"
    ? schemaObj
    : schemaObj
    ? JSON.stringify(schemaObj)
    : undefined;

  if (!data?.success || !data?.data) notFound();

  return (
    <>
      <ProductJsonLd schema={schema} />
      <BrandDetailFeature data={data.data} brandSlug={slug} />
    </>
  )
}
