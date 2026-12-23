import { makeApiCallSSR } from "@/apis/ssr-fetch";
import Image from "next/image";
import Link from "next/link";

type HomeCategoryItem = {
  id: number;
  name: { en: string } | string;
  image_url: string;
  slug: string;
  parent_slug: string;
  super_parent_slug: string;
  products_count: number;
};

export default async function ShopByCategories() {
  const res = await makeApiCallSSR<{ data: HomeCategoryItem[] }>(
    "frontend-categories",
    { category_type: "home" },
    { revalidate: 300 },
  );
  const categories = res?.data ?? [];

  return (
    <section className="w-full bg-white py-6 md:pb-6 pb-1">
      <div className="global-container mx-auto">

        <div className="flex items-center justify-between mb-5">
          <h2 className="heading-font-size font-bold text-slate-900 tracking-tight">
            Shop by Categories
          </h2>
          <Link
            href="/categories"
            className="sub-heading-font-size font-semibold text-[#186737] hover:underline underline-offset-2"
          >
            All Categories
          </Link>
        </div>

        {/* Single responsive category grid (avoids rendering duplicate mobile + desktop images) */}
        <div className="max-sm:overflow-x-auto max-sm:pb-2 max-sm:-mx-4 max-sm:px-4 hide-scrollbar">
          <div className="grid max-sm:grid-rows-2 max-sm:grid-flow-col max-sm:gap-x-3 max-sm:gap-y-3 max-sm:w-max sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 sm:gap-3">
            {categories.map((cat, i) => {
              const href = `/${cat.super_parent_slug}/${cat.slug}`;
              const name = typeof cat.name === "string" ? cat.name : cat.name.en;
              const desktopVisibility =
                i >= 14
                  ? " sm:hidden 2xl:flex"
                  : i >= 12
                    ? " sm:hidden xl:flex"
                    : i >= 10
                      ? " sm:hidden lg:flex"
                      : "";
              return (
                <Link
                  key={cat.id}
                  href={href}
                  className={`group flex flex-col items-center max-sm:w-17 sm:justify-between sm:bg-gray-50 sm:border sm:border-slate-200 sm:rounded-[7px] sm:overflow-hidden sm:hover:border-[#186737] sm:hover:shadow-md sm:hover:-translate-y-1 transition-all duration-200${desktopVisibility}`}
                >
                  <div className="max-sm:w-16 max-sm:h-16 max-sm:rounded-[7px] max-sm:bg-[#f5f5f5] max-sm:flex max-sm:items-center max-sm:justify-center max-sm:p-2 max-sm:mb-1.5 sm:w-full sm:aspect-square sm:relative sm:p-3">
                    <Image
                      src={cat.image_url}
                      alt={name}
                      width={160}
                      height={160}
                      quality={75}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain sm:group-hover:scale-105 sm:transition-transform sm:duration-300 sm:drop-shadow-sm"
                      sizes="(max-width: 640px) 64px, (max-width: 768px) 25vw, (max-width: 1024px) 20vw, (max-width: 1280px) 16vw, 12vw"
                    />
                  </div>
                  <p className="w-full text-center leading-tight line-clamp-2 max-sm:text-[11px] max-sm:font-medium max-sm:text-slate-700 sm:bg-white sm:text-[12px] sm:font-semibold sm:text-gray-800 sm:group-hover:text-[#186737] sm:leading-snug sm:px-2 sm:py-2.5 sm:transition-colors sm:duration-200">
                    {name}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <style>{`
          .hide-scrollbar::-webkit-scrollbar { display: none; }
          .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        `}</style>

      </div>
    </section>
  );
}
