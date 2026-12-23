import type { MetadataRoute } from "next";
import { SITE_URL } from "@/utils/site-url";

const privateDisallow = [
  "/admin/", "/backend/", "/dashboard", "/dashboard/",
  "/account", "/account/", "/my-account/", "/login/", "/register/", "/wishlist/",
  "/cart", "/cart/", "/carts/", "/checkout", "/checkout/", "/orders/", "/payment/",
  "/search", "/search/",
  "/cgi-bin/", "/tmp/", "/private/", "/scripts/", "/test/", "/staging/",
  "/tracking/", "/cdn/shop/files/", "/meta.json",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/*.css$", "/*.js$", "/static/", "/assets/", "/images/", "/media/", "/fonts/"],
        disallow: [
          ...privateDisallow,
          "/wpm", "/wpm@",
          "/login_with_shop", "/services/login_with_shop",
          "/compare/", "/tracking/", "/*.atom",
        ],
      },
      {
        userAgent: "Googlebot",
        allow: "/",
        disallow: privateDisallow,
      },
      { userAgent: "googlebot-image", allow: "/", disallow: privateDisallow },
      { userAgent: "Googlebot-News", allow: "/", disallow: privateDisallow },
      { userAgent: "Googlebot-Video", allow: "/", disallow: privateDisallow },
      { userAgent: "googlebot-mobile", allow: "/", disallow: privateDisallow },
      { userAgent: "Googlebot-Smartphone", allow: "/", disallow: privateDisallow },
      { userAgent: "Google-InspectionTool", allow: "/", disallow: privateDisallow },
      { userAgent: "Google-Extended", allow: "/", disallow: privateDisallow },

      // AI search crawlers — allow public pages so AI Search rankings stay intact
      { userAgent: "OAI-SearchBot", allow: "/", disallow: privateDisallow },
      { userAgent: "ChatGPT-User", allow: "/", disallow: privateDisallow },
      { userAgent: "PerplexityBot", allow: "/", disallow: privateDisallow },
      { userAgent: "Perplexity-User", allow: "/", disallow: privateDisallow },
      { userAgent: "Applebot", allow: "/", disallow: privateDisallow },
      { userAgent: "GPTBot", allow: "/", disallow: privateDisallow },
      { userAgent: "ClaudeBot", allow: "/", disallow: privateDisallow },
      { userAgent: "Claude-SearchBot", allow: "/", disallow: privateDisallow },
      { userAgent: "Claude-User", allow: "/", disallow: privateDisallow },
      { userAgent: "DuckAssistBot", allow: "/", disallow: privateDisallow },

      // Social / other major crawlers
      {
        userAgent: "Bingbot",
        allow: "/",
        disallow: privateDisallow,
      },
      { userAgent: "FacebookBot", allow: "/", disallow: privateDisallow },
      { userAgent: "LinkedInBot", allow: "/", disallow: privateDisallow },

      // Block aggressive scrapers, SEO crawlers, and bulk AI training bots
      { userAgent: "Bytespider", disallow: "/" },
      { userAgent: "CCBot", disallow: "/" },
      { userAgent: "Amazonbot", disallow: "/" },
      { userAgent: "Meta-ExternalAgent", disallow: "/" },
      { userAgent: "Meta-ExternalFetcher", disallow: "/" },
      { userAgent: "Diffbot", disallow: "/" },
      { userAgent: "cohere-ai", disallow: "/" },
      { userAgent: "cohere-training-data-crawler", disallow: "/" },
      { userAgent: "SemrushBot", disallow: "/" },
      { userAgent: "SemrushBot-SA", disallow: "/" },
      { userAgent: "AhrefsBot", disallow: "/" },
      { userAgent: "PetalBot", disallow: "/" },
      { userAgent: "MJ12bot", disallow: "/" },
      { userAgent: "DotBot", disallow: "/" },

      // Block legacy / low-quality bots
      { userAgent: "MSNBot", disallow: "/" },
      { userAgent: "Slurp", disallow: "/" },
      { userAgent: "Gigabot", disallow: "/" },
      { userAgent: "Robozilla", disallow: "/" },
      { userAgent: "Nutch", disallow: "/" },
      { userAgent: "ia_archiver", disallow: "/" },
      { userAgent: "baiduspider", disallow: "/" },
      { userAgent: "naverbot", disallow: "/" },
      { userAgent: "yeti", disallow: "/" },
      { userAgent: "yahoo-mmcrawler", disallow: "/" },
      { userAgent: "psbot", disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap-index.xml`,
  };
}
