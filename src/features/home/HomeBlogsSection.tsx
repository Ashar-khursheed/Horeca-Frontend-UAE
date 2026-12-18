"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ApiBlog } from "@/components/blog-card";
import { makeApiRequest } from "@/apis/axios-instance";
import { apiUrls } from "@/apis/api-endpoint";

const BlogsCard = dynamic(
  () => import("@/components/blog-card").then((m) => m.BlogsCard),
  { ssr: false },
);

export function HomeBlogsSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [blogs, setBlogs] = useState<ApiBlog[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasRequested, setHasRequested] = useState(false);

  useEffect(() => {
    // Section is hidden on mobile (< 768px) — avoid fetching blogs & images on mobile.
    if (typeof window === "undefined" || window.innerWidth < 768) return;
    if (hasRequested) return;

    const triggerFetch = () => {
      setHasRequested(true);
      setLoading(true);
      makeApiRequest<{ data: ApiBlog[] }>(apiUrls.BLOGS, {
        params: { per_page: 10, lang: "en", page: 1 },
      })
        .then((res) => setBlogs(res?.data ?? []))
        .catch(() => setBlogs([]))
        .finally(() => setLoading(false));
    };

    const el = containerRef.current;
    if (!el || !("IntersectionObserver" in window)) {
      triggerFetch();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          triggerFetch();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasRequested]);

  return (
    <div ref={containerRef}>
      {loading ? (
        <section className="w-full bg-white py-8">
          <div className="global-container">
            <div className="h-8 w-48 bg-slate-100 rounded animate-pulse mb-6" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-64 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        </section>
      ) : blogs.length > 0 ? (
        <BlogsCard showAll={false} blogs={blogs} />
      ) : null}
    </div>
  );
}
