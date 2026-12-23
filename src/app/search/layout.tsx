import type { Metadata } from "next";
import { SITE_URL } from "@/utils/site-url";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search | HorecaStore",
  description: "Search commercial kitchen equipment and restaurant supplies at HorecaStore.",
  robots: { index: false, follow: false },
  alternates: { canonical: `${SITE_URL}/search` },
};

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
