"use client";

import { Megaphone, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Autoplay, EffectFade, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";

export type MarketingPromotion = {
  id: number;
  title: string;
  description: string;
  cta_button_text: string | null;
  link_type: "link" | "pdf" | string;
  link: string | null;
  pdf_url: string | null;
  image_url: string | null;
  is_active: boolean;
};

function stripHtml(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function promoTarget(promo: MarketingPromotion): {
  href: string;
  external: boolean;
} | null {
  if (promo.link_type === "pdf" && promo.pdf_url) {
    return { href: promo.pdf_url, external: true };
  }
  const url = promo.link?.trim();
  if (!url) return null;
  if (url.startsWith("/")) return { href: url, external: false };
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("horecastore")) {
      return {
        href: `${parsed.pathname}${parsed.search}${parsed.hash}` || "/",
        external: false,
      };
    }
    return { href: url, external: true };
  } catch {
    return { href: url, external: false };
  }
}

function PromoEmptyState() {
  return (
    <div className="relative w-full h-full rounded-[7px] border border-dashed border-[#c8e6d3] bg-[#edf7f1] flex flex-col items-center justify-center px-5 text-center">
      <div className="w-11 h-11 rounded-full bg-white border border-[#c8e6d3] flex items-center justify-center mb-3 shadow-sm">
        <Megaphone size={18} className="text-[#186737]" />
      </div>
      <p className="text-sm font-bold text-gray-800">No promotions found</p>
      <p className="text-[12px] text-gray-500 mt-1 max-w-[220px] leading-relaxed">
        There are no active marketing offers right now. Check back soon.
      </p>
    </div>
  );
}

function CtaButton({ label }: { label: string }) {
  return (
    <span className="mega-sale-pill mt-2 relative inline-flex items-center px-4 py-1.5 sm:px-5 sm:py-2 font-extrabold text-white text-xs sm:text-sm tracking-wider">
      <span className="relative z-10">{label}</span>
      <span className="confetti-ring" />
    </span>
  );
}

function PromoLink({
  target,
  className,
  children,
}: {
  target: { href: string; external: boolean } | null;
  className?: string;
  children: React.ReactNode;
}) {
  if (!target) return <div className={className}>{children}</div>;
  if (target.external) {
    return (
      <a
        href={target.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`block ${className ?? ""}`}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={target.href} className={`block ${className ?? ""}`}>
      {children}
    </Link>
  );
}

function PromoCard({
  promo,
  target,
}: {
  promo: MarketingPromotion;
  target: { href: string; external: boolean } | null;
}) {
  const cta = promo.cta_button_text?.trim();
  const desc = stripHtml(promo.description ?? "");
  const hasImage = !!promo.image_url?.startsWith("http");

  return (
    <div className="grid grid-cols-[70%_30%] h-full w-full bg-[#e2e8f033] rounded-[7px]">
      <div className="relative flex flex-col justify-center px-3 sm:px-4 pt-3 pb-8">
        <PromoLink target={target} className="outline-none">
          {promo.title && (
            <h3 className="text-[#186737] font-bold text-[9px] sm:text-[13px] 2xl:text-[16px] leading-snug line-clamp-2">
              {promo.title}
            </h3>
          )}
          {desc && (
            <p className="text-[#666666] text-[10px] sm:text-[12px] 2xl:text-[14px] my-2 font-medium line-clamp-2s leading-relaxed">
              {desc}
            </p>
          )}
        </PromoLink>
        <a
          href="tel:+971800467322"
          className="inline-flex w-fit items-center gap-1.5 text-[#186737] font-semibold text-sm sm:text-[15px] my-1"
        >
          <Phone size={16} strokeWidth={2.2} />
          800-467-322
        </a>
        {cta && (
          <PromoLink target={target} className="w-fit outline-none">
            <CtaButton label={cta} />
          </PromoLink>
        )}
      </div>
      <PromoLink target={target} className="relative h-full outline-none overflow-hidden">
        {hasImage ? (
          <Image
            src={promo.image_url!}
            alt={promo.title || "Promotion"}
            width={240}
            height={240}
            quality={75}
            className="w-full h-full object-cover object-top"
            sizes="(max-width: 1024px) 30vw, 12vw"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Megaphone size={28} className="text-[#186737]/30" />
          </div>
        )}
      </PromoLink>
    </div>
  );
}

export default function PromotionsSlider({
  promotions = [],
  mountAllSlides = true,
}: {
  promotions?: MarketingPromotion[];
  mountAllSlides?: boolean;
}) {
  const items = mountAllSlides ? promotions : promotions.slice(0, 1);

  if (items.length === 0) {
    return <PromoEmptyState />;
  }

  const canSlide = items.length > 1;

  return (
    <div className="relative w-full h-full">
      <Swiper
        modules={[Autoplay, Pagination, EffectFade]}
        effect="fade"
        fadeEffect={{ crossFade: true }}
        autoplay={
          canSlide
            ? {
                delay: 5000,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
              }
            : false
        }
        pagination={canSlide ? { clickable: true } : false}
        rewind={canSlide}
        watchOverflow={false}
        observer
        observeParents
        className="promo-swiper swiper-pagination-dark w-full h-full"
      >
        {items.map((promo) => {
          const target = promoTarget(promo);
          const card = <PromoCard promo={promo} target={target} />;

          return <SwiperSlide key={promo.id}>{card}</SwiperSlide>;
        })}
      </Swiper>
    </div>
  );
}
