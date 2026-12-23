import type { Metadata } from "next";
import { STATIC_SEO } from "@/data/seo/static-pages-seo";

export const dynamic = "force-dynamic";

const s = STATIC_SEO.paymentDecline;

export const metadata: Metadata = {
  title: s.title,
  description: s.description,
  robots: s.robots,
  alternates: { canonical: s.canonical },
};

export default function PaymentDeclineLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
