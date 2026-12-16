"use client";

import FinancingModal from "@/components/financing-modal";
import { ApiCategory, ApiCategoryName } from "@/features/category";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import NewsletterForm from "./newsletter-form";

const getName = (name: ApiCategoryName | string, locale: string): string => {
  if (typeof name === "string") return name;
  return locale === "ar" ? name.ar || name.en : name.en || name.ar;
};

const getCategoryHref = (cat: ApiCategory): string =>
  cat.slug === "shop-by-brands" ? "/brands" : `/${cat.slug}`;

interface LinkItem {
  label: string;
  href: string;
  isModal?: boolean;
  modalTitle?: string;
}

const QUICK_LINKS: LinkItem[] = [
  { label: "About Us", href: "/pages/about-us" },
  { label: "Starting a Restaurant?", href: "/starting-a-restaurant" },
  // {
  //   label: "Financing Options",
  //   href: "#",
  //   isModal: true,
  //   modalTitle: "Financing Options",
  // },
  // {
  //   label: "Request a Quote",
  //   href: "#",
  //   isModal: true,
  //   modalTitle: "Request a Quote",
  // },
  { label: "Track Your Order", href: "/track-order" },
  { label: "Returns & Refunds", href: "/pages/return-policy" },
  { label: "Warranty Info", href: "/pages/extended-warranty" },
  { label: "Blog & Resources", href: "/blog" },
];

const SUPPORT_LINKS: LinkItem[] = [
  { label: "Help Center", href: "/pages/contact-us" },
  { label: "Contact Us", href: "/pages/contact-us" },
  { label: "FAQs", href: "/faq" },
  { label: "Shipping Policy", href: "/pages/shipping-policy" },
  { label: "Terms of Service", href: "/pages/cancellation-policy" },
  { label: "Privacy Policy", href: "/pages/privacy-policy" },
];

const BRAND_LINKS: LinkItem[] = [
  { label: "True Refrigeration", href: "/brands/true-refrigeration" },
  {
    label: "Medal Equipment",
    href: "/brands/medal-equipment-authorised-dealer",
  },
  { label: "Manitowoc", href: "/brands/manitowoc" },
  { label: "Arctic Air", href: "/brands/arctic-air" },
];

// ─── Category Accordion (Mobile) ─────────────────────────────────────────────
const CategoryAccordion = ({
  category,
  locale,
}: {
  category: ApiCategory;
  locale: string;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-gray-100">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-3 text-left"
      >
        <span className="text-sm font-semibold text-gray-800">
          {getName(category.name, locale)}
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#186737]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400" />
        )}
      </button>
      {open && (
        <div className="pb-3 pl-2 flex flex-col gap-1.5">
          {category.slug === "shop-by-brands"
            ? BRAND_LINKS.map((brand) => (
                <Link
                  key={brand.href}
                  href={brand.href}
                  className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors"
                >
                  {brand.label}
                </Link>
              ))
            : category.children?.slice(0, 4).filter((child) => child.slug).map((child) => (
                <Link
                  key={child.id}
                  href={`/${category.slug}/${child.slug}`}
                  className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors"
                >
                  {getName(child.name, locale)}
                </Link>
              ))}
          <Link
            href={getCategoryHref(category)}
            className="text-[12px] font-semibold text-[#186737] flex items-center gap-1 mt-1"
          >
            View All <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      )}
    </div>
  );
};

// ─── Links Accordion (Mobile) — Quick Links & Support ────────────────────────
const LinksAccordion = ({
  title,
  links,
  onModalOpen,
}: {
  title: string;
  links: LinkItem[];
  onModalOpen?: (title: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-gray-100">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-3 text-left"
      >
        <span className="text-sm font-semibold text-gray-800">{title}</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#186737]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400" />
        )}
      </button>
      {open && (
        <div className="pb-3 pl-2 flex flex-col gap-2">
          {links.map((link) =>
            link.isModal ? (
              <button
                key={link.label}
                onClick={() => onModalOpen?.(link.modalTitle ?? link.label)}
                className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors text-left"
              >
                {link.label}
              </button>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors"
              >
                {link.label}
              </Link>
            ),
          )}
        </div>
      )}
    </div>
  );
};

// ─── Footer Category Picks — top 5, Tableware swapped for Shop By Brands ────
const getFooterCategories = (navItemData: ApiCategory[]): ApiCategory[] => {
  const brandsCategory = navItemData.find((c) => c.slug === "shop-by-brands");
  const rest = navItemData.filter(
    (c) => c.slug !== "tableware" && c.slug !== "shop-by-brands",
  );
  const picks = rest.slice(0, brandsCategory ? 4 : 5);
  if (brandsCategory) picks.push(brandsCategory);
  return picks;
};

// ─── Main Footer ──────────────────────────────────────────────────────────────
export const Footer = ({ navItemData }: { navItemData: ApiCategory[] }) => {
  const locale = useLocale();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const footerCategories = getFooterCategories(navItemData);

  const openModal = (title: string) => {
    setModalTitle(title);
    setModalOpen(true);
  };

  return (
    <>
      <footer className="bg-white border-t border-gray-100">
        {/* ── Top CTA Banner ── */}
        <div className="bg-[#f3f4f8] ">
          <div className="global-container py-8 sm:py-10">
            <div className="flex flex-col md:flex-row flex-wrap items-center jmd:ustify-between justify-center md:gap-6">
              <div className="text-center sm:text-left">
                <p className="text-[#7e859b] text-sm font-medium tracking-wide uppercase mb-1 md:flex hidden">
                  Need Help Getting Started?
                </p>
                <p className="text-[#7e859b] text-[12px] font-medium tracking-wide uppercase mb-1 md:hidden block">
                  Our team is here to guide you with the best solutions for your
                  restaurant.
                </p>
                <div className="text-black text-xl sm:text-2xl font-bold md:hidden block">
                  Need Expert Assistance?
                </div>
                <div className="text-black text-xl sm:text-2xl font-bold md:block hidden">
                  We're Always Here To Help
                </div>
              </div>
              <div className="md:flex hidden flex-row flex-wrap items-center justify-center gap-4">
                <a
                  href="tel:+96899794123"
                  className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 text-black px-5 py-3 rounded-[7px] transition-all duration-200"
                >
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                    <Phone className="w-4 h-4 text-black" />
                  </div>
                  <div className="text-center md:text-left">
                    <p className="text-[#7e859b] text-[15px] font-medium uppercase tracking-wide">
                      Call Us
                    </p>
                    <p className="text-black font-semibold text-base">
                      +968 9979 4123
                    </p>
                  </div>
                </a>
                <a
                  href="https://wa.me/96892550903"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 text-black px-5 py-3 rounded-[7px] transition-all duration-200"
                >
                  <div className="w-8 h-8 rounded-full bg-[#25D366] flex items-center justify-center">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-4 h-4"
                      fill="white"
                      aria-hidden="true"
                    >
                      <path d="M20.5 3.5A11 11 0 0 0 2.1 16.8L1 23l6.3-1.1A11 11 0 0 0 12 23a11 11 0 0 0 8.5-19.5zM12 21a9 9 0 0 1-4.6-1.3l-.3-.2-3.7.7.7-3.6-.2-.3A9 9 0 1 1 12 21zm5-6.8c-.3-.1-1.6-.8-1.8-.9s-.4-.1-.6.1-.7.9-.8 1-.3.2-.6.1a7.4 7.4 0 0 1-2.2-1.4 8.2 8.2 0 0 1-1.5-1.9c-.2-.3 0-.4.1-.6l.4-.4.2-.4a.5.5 0 0 0 0-.5c-.1-.1-.6-1.4-.8-1.9s-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.8 4.8 0 0 0 1 2.5 11 11 0 0 0 4.4 3.9 3.5 3.5 0 0 0 1.6.4 2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.2-.3-.2-.6-.3z" />
                    </svg>
                  </div>
                  <div className="text-center md:text-left">
                    <p className="text-[#7e859b] text-[15px] font-medium uppercase tracking-wide">
                      WhatsApp
                    </p>
                    <p className="text-black font-semibold text-base">
                      +968 9255 0903
                    </p>
                  </div>
                </a>
                <a
                  href="mailto:hello@horecastoreoman.com"
                  className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 text-white px-5 py-3 rounded-[7px] transition-all duration-200"
                >
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                    <Mail className="w-4 h-4 text-black" />
                  </div>
                  <div className="text-center md:text-left">
                    <p className="text-[#7e859b] text-[15px] font-medium uppercase tracking-wide">
                      Email Support
                    </p>
                    <p className="text-black font-semibold text-base">
                      hello@horecastoreoman.com
                    </p>
                  </div>
                </a>
              </div>

              <div className="block md:hidden ">
                {/* Mobile CTA Buttons */}
                <a
                  href="tel:+96899794123"
                  className="bg-[#186737] relative top-2.5 p-2.5 text-white 2xl:px-4 px-2.5 2xl:py-3 py-1.5 rounded  2xl:text-[14px] text-[12px] "
                >
                  Talk to Our Expert Now
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════
          DESKTOP — Category Grid (md+)
      ══════════════════════════════════════════ */}
        <div className="global-container py-10 hidden md:block">
          <div className="grid grid-cols-3 lg:grid-cols-5 gap-8">
            {footerCategories.map((cat, index) => (
              <div key={cat.id} className={index >= 3 ? "hidden lg:block" : ""}>
                <Link
                  href={getCategoryHref(cat)}
                  className="group flex items-center gap-1 mb-4"
                >
                  <div className="text-sm font-bold text-gray-900 group-hover:text-[#186737] transition-colors">
                    {getName(cat.name, locale)}
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#186737] transition-colors opacity-0 group-hover:opacity-100" />
                </Link>
                <ul className="flex flex-col gap-2">
                  {cat.slug === "shop-by-brands"
                    ? BRAND_LINKS.map((brand) => (
                        <li key={brand.href}>
                          <Link
                            href={brand.href}
                            className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors leading-relaxed"
                          >
                            {brand.label}
                          </Link>
                        </li>
                      ))
                    : cat.children?.slice(0, 4).filter((child) => child.slug).map((child) => (
                        <li key={child.id}>
                          <Link
                            href={`/${cat.slug}/${child.slug}`}
                            className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors leading-relaxed"
                          >
                            {getName(child.name, locale)}
                          </Link>
                        </li>
                      ))}
                  <li>
                    <Link
                      href={getCategoryHref(cat)}
                      className="text-[12px] font-semibold text-[#186737] flex items-center gap-1 mt-1 hover:underline"
                    >
                      View All <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* ══════════════════════════════════════════
          MOBILE — All Accordions (< md)
      ══════════════════════════════════════════ */}
        <div className="global-container py-4 block md:hidden">
          {/* Categories */}
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-3 pb-1">
            Browse Categories
          </p>
          {footerCategories.map((cat) => (
            <CategoryAccordion key={cat.id} category={cat} locale={locale} />
          ))}

          {/* Quick Links */}
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-4 pb-1">
            Company
          </p>
          <LinksAccordion
            title="Quick Links"
            links={QUICK_LINKS}
            onModalOpen={openModal}
          />

          {/* Support */}
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-4 pb-1">
            Help
          </p>
          <LinksAccordion title="Customer Support" links={SUPPORT_LINKS} />
        </div>

        {/* ── Divider ── */}
        <div className="global-container">
          <div className="border-t border-gray-100" />
        </div>

        {/* ══════════════════════════════════════════
          Middle Row — Desktop: 4 cols | Mobile: stacked
      ══════════════════════════════════════════ */}
        <div className="global-container py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Quick Links — Desktop only */}
            <div className="hidden md:block">
              <div className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-4 bg-[#186737] rounded-full inline-block" />
                Quick Links
              </div>
              <ul className="flex flex-col gap-2">
                {QUICK_LINKS.map((link) => (
                  <li key={link.label}>
                    {link.isModal ? (
                      <button
                        onClick={() => openModal(link.modalTitle ?? link.label)}
                        className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors text-left"
                      >
                        {link.label}
                      </button>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Support — Desktop only */}
            <div className="hidden md:block">
              <div className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-4 bg-[#186737] rounded-full inline-block" />
                Customer Support
              </div>
              <ul className="flex flex-col gap-2">
                {SUPPORT_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[13px] text-gray-500 hover:text-[#186737] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Info — always visible */}
            <div>
              <div className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-4 bg-[#186737] rounded-full inline-block" />
                Contact Info
              </div>
              <ul className="flex flex-col gap-3">
                <li className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-[7px] bg-green-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Phone className="w-3.5 h-3.5 text-[#186737]" />
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 font-medium">
                      Phone
                    </p>
                    <a
                      href="tel:+96899794123"
                      className="text-[13px] text-gray-700 hover:text-[#186737] transition-colors font-medium"
                    >
                      +968 9979 4123
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-[7px] bg-green-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Mail className="w-3.5 h-3.5 text-[#186737]" />
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 font-medium">
                      Email
                    </p>
                    <a
                      href="mailto:hello@horecastoreoman.com"
                      className="text-[13px] text-gray-700 hover:text-[#186737] transition-colors font-medium"
                    >
                      hello@horecastoreoman.com
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-[7px] bg-green-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#186737]" />
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-400 font-medium">
                      Address
                    </p>
                    <p className="text-[13px] text-gray-700 leading-relaxed">
                      Shatti Al Qurum, Muscat, Sultanate of Oman.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Newsletter — always visible */}
            <div>
              <div className="text-sm font-bold text-gray-900 mb-1 flex items-center gap-2">
                <span className="w-1 h-4 bg-[#186737] rounded-full inline-block" />
                Newsletter
              </div>
              <p className="text-[12px] text-gray-400 mb-4 leading-relaxed">
                Get deals, new products & restaurant tips straight to your
                inbox.
              </p>
              <NewsletterForm />
            </div>
          </div>
        </div>

        {/* ── Divider ── */}
        <div className="global-container">
          <div className="border-t border-gray-100" />
        </div>

        {/* ── Bottom Bar ── */}
        <div className="global-container py-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-[12px] text-gray-400 text-center sm:text-left">
              © 2026 HorecaStore. All Rights Reserved.
            </p>
            {/* <div className="flex items-center gap-2">
            <span className="text-[11px] text-gray-400 mr-1">We Accept:</span>
            {["VISA", "MC", "AMEX", "PayPal", "CASH"].map((method) => (
              <div key={method} className="h-7 px-2 border border-gray-200 rounded-[7px] flex items-center justify-center bg-gray-50">
                <span className="text-[10px] font-bold text-gray-500">{method}</span>
              </div>
            ))}
          </div> */}
            {/* <div className="flex items-center gap-4">
            {[
              { label: "Privacy", href: "/privacy" },
              { label: "Terms", href: "/terms" },
              { label: "Sitemap", href: "/sitemap" },
            ].map((link) => (
              <Link key={link.href} href={link.href} className="text-[12px] text-gray-400 hover:text-[#186737] transition-colors">
                {link.label}
              </Link>
            ))}
          </div> */}
          </div>
        </div>
      </footer>

      <FinancingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
      />
    </>
  );
};

export default Footer;
