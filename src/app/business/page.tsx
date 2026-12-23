import type { Metadata } from "next";
import BusinessPage from "@/features/business";
import { STATIC_SEO } from "@/data/seo/static-pages-seo";

const s = STATIC_SEO.business;

export const metadata: Metadata = {
  title: s.title,
  description: s.description,
  robots: s.robots,
  alternates: { canonical: s.canonical },
  openGraph: {
    title: s.og.title,
    description: s.og.description,
    url: s.canonical,
    type: "website",
  },
};

export default function Page() {
  return <BusinessPage />;
}
