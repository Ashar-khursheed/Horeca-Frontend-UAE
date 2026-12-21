import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Home, Phone } from "lucide-react";

const PHONE_DISPLAY = "800-467-322";
const PHONE_HREF = "tel:800467322";

const HERO =
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=2000&q=80";

type Business = {
  name: string;
  focus: string;
  href: string;
  image: string;
};

const BUSINESSES: Business[] = [
  {
    name: "Fine Dining Restaurants",
    focus: "Ranges, ovens and chinaware",
    href: "/kitchen-equipment/cooking-equipment",
    image:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Cafés & Coffee Shops",
    focus: "Espresso machines and grinders",
    href: "/kitchen-equipment/commercial-coffee-machines",
    image:
      "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Pizza Shops",
    focus: "Pizza ovens, peels and pans",
    href: "/kitchen-equipment/pizza-ovens?parent=commercial-ovens",
    image:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Fast Food Restaurants",
    focus: "Fryers, grills and warmers",
    href: "/kitchen-equipment/commercial-fryers?parent=cooking-equipment",
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Bakeries & Pastry Shops",
    focus: "Mixers, ovens and pastry tools",
    href: "/kitchen-equipment/bakery-equipment",
    image:
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Cloud Kitchens",
    focus: "Prep, cooking and cold storage",
    href: "/kitchen-equipment/food-preparation-equipment",
    image:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Catering Companies",
    focus: "Chafing dishes and transport",
    href: "/tableware-kitchen-utensils/buffet-food-display",
    image:
      "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Ice Cream & Dessert Shops",
    focus: "Ice cream machines and display",
    href: "/refrigeration/commercial-ice-cream-machines",
    image:
      "https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Juice Shops",
    focus: "Juicers, blenders and dispensers",
    href: "/kitchen-equipment/juicer-machines?parent=beverage-equipment",
    image:
      "https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Cafeterias",
    focus: "Warmers, prep tables and service",
    href: "/kitchen-equipment/food-warmer-displays?parent=cooking-equipment",
    image:
      "https://images.unsplash.com/photo-1567521464027-f127ff144326?auto=format&fit=crop&w=1000&q=80",
  },
  {
    name: "Groceries and Supermarket",
    focus: "Food supplies and display chillers",
    href: "/restaurant-food-supplies",
    image:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1000&q=80",
  },
];

const POINTS = [
  "Equipment chosen for the way you serve",
  "Kitchen, refrigeration and tabletop in one place",
  "A specialist can build the list with you",
];

export default function BusinessPage() {
  return (
    <div className="bg-[#f6f7f4] min-h-screen">
      <section className="relative isolate overflow-hidden">
        <img
          src={HERO}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c2418]/80 via-[#145c2e]/72 to-[#0c2418]/88" />

        <div className="relative global-container pt-4 pb-12 md:pb-16">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1 text-xs text-white/80">
              <li>
                <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
                  <Home size={12} />
                  Home
                </Link>
              </li>
              <li className="inline-flex items-center">
                <ChevronRight size={12} className="mx-1 text-white/50" />
                <span className="font-semibold text-white">Shop by Business</span>
              </li>
            </ol>
          </nav>

          <div className="mx-auto max-w-3xl pt-10 md:pt-14 text-center">
            <p className="text-[11px] md:text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
              Shop by business
            </p>
            <h1 className="mt-3 text-[28px] leading-tight md:text-5xl font-extrabold text-white">
              What kind of business do you run?
            </h1>
            <p className="mt-4 text-sm md:text-base leading-relaxed text-white/85">
              Pick your business and we&apos;ll open the equipment and supplies that fit it.
              Start with the category that matters most, or shop every category yourself.
            </p>
            <ul className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white">
              {POINTS.map((point) => (
                <li key={point} className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
                    <Check size={12} className="text-amber-300" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="global-container py-8 md:py-12">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
          {BUSINESSES.map((business) => (
            <Link
              key={business.name}
              href={business.href}
              className="group relative block overflow-hidden rounded-2xl aspect-[3/4] bg-[#123524] shadow-sm ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#186737]"
            >
              <img
                src={business.image}
                alt={business.name}
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/10" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                <h2 className="text-white font-bold text-[15px] sm:text-lg leading-snug">
                  {business.name}
                </h2>
                <p className="mt-1 text-[12px] sm:text-[13px] font-medium text-amber-300">
                  {business.focus}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-[12px] sm:text-sm font-semibold text-white">
                  Start shopping
                  <ArrowRight
                    size={14}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </span>
              </div>
            </Link>
          ))}

          <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl aspect-[3/4] bg-[#145c2e] p-4 sm:p-6 text-white shadow-sm ring-1 ring-black/5">
            <div
              className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10"
              aria-hidden
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                Something else
              </p>
              <h2 className="mt-2 text-xl sm:text-2xl font-extrabold leading-tight">
                Don&apos;t see your business?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                Shop every category, or call{" "}
                <a href={PHONE_HREF} className="font-semibold text-white underline underline-offset-2">
                  {PHONE_DISPLAY}
                </a>{" "}
                and we&apos;ll put the list together.
              </p>
            </div>
            <div className="mt-6 flex flex-col gap-2">
              <Link
                href="/categories"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#145c2e] transition hover:bg-amber-300"
              >
                Browse all
                <ArrowRight size={14} />
              </Link>
              <a
                href={PHONE_HREF}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Phone size={14} />
                {PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
