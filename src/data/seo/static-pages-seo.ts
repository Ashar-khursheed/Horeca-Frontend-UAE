import { IS_UAE_REGION, SITE_URL } from "@/utils/site-url";

const SITE = SITE_URL;

export const STATIC_SEO = {
  cart: {
    title: "Your Cart | HorecaStore",
    description: "Review and manage items in your HorecaStore shopping cart before proceeding to checkout.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/cart`,
  },
  checkout: {
    title: "Checkout | HorecaStore",
    description: "Complete your purchase securely at HorecaStore. Fast, safe, and hassle-free checkout.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/checkout`,
  },
  wishlist: {
    title: "My Wishlist | HorecaStore",
    description: "View and manage your saved products on HorecaStore.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/wishlist`,
  },
  trackOrder: {
    title: "Track Your Order | HorecaStore",
    description: "Track the status and delivery of your HorecaStore order in real time.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/track-order`,
  },
  paymentSuccess: {
    title: "Payment Successful | HorecaStore",
    description: "Your payment was processed successfully. Thank you for shopping with HorecaStore.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/payment-success`,
  },
  paymentDecline: {
    title: "Payment Declined | HorecaStore",
    description: "Your payment could not be processed. Please try again or use a different payment method.",
    robots: { index: false, follow: false },
    canonical: `${SITE}/payment-decline`,
  },
  aboutUs: {
    title: IS_UAE_REGION
      ? "About HorecaStore | Kitchen Equipment Supplier UAE"
      : "About HorecaStore | Trusted Commercial Kitchen Equipment Supplier",
    description: IS_UAE_REGION
      ? "HorecaStore is a Dubai-based supplier of commercial kitchen equipment, restaurant supplies and hotel supplies for businesses across the UAE."
      : "Learn about HorecaStore — your trusted U.S. supplier for commercial kitchen equipment, restaurant supplies, and hospitality solutions. Serving hotels, restaurants, and cafés nationwide.",
    robots: { index: true, follow: true },
    canonical: `${SITE}/pages/about-us`,
    og: {
      title: "About HorecaStore – Trusted Commercial Kitchen Equipment Supplier",
      description: IS_UAE_REGION
        ? "Discover the story behind HorecaStore. We supply commercial kitchen equipment and restaurant supplies to hospitality businesses across the UAE."
        : "Discover the story behind HorecaStore. We supply commercial kitchen equipment and restaurant supplies to hospitality businesses across the United States.",
    },
  },
  contactUs: {
    title: "Contact HorecaStore | Get Expert Support",
    description: "Get in touch with the HorecaStore team for product inquiries, quotes, order support, and expert advice on commercial kitchen equipment.",
    robots: { index: true, follow: true },
    canonical: `${SITE}/pages/contact-us`,
    og: {
      title: "Contact HorecaStore – Expert Support for Restaurant Equipment",
      description: "Have questions about commercial kitchen equipment? Contact HorecaStore for fast, expert support via phone or email.",
    },
  },
  business: {
    title: "Shop by Business | Kitchen Equipment for Every Concept | HorecaStore",
    description:
      "Equip fine dining, cafés, pizza shops, bakeries, cloud kitchens, catering and grocery stores. HorecaStore points each business to the commercial equipment it actually uses.",
    robots: { index: true, follow: true },
    canonical: `${SITE}/business`,
    og: {
      title: "What kind of business do you run? | HorecaStore",
      description:
        "Pick your concept and shop the commercial kitchen equipment, refrigeration and supplies chosen for it.",
    },
  },
  startingARestaurant: {
    title: "Starting a Restaurant? | HorecaStore Equipment Guide",
    description: "Planning to open a restaurant? HorecaStore helps you source the right commercial kitchen equipment, from cooking ranges to refrigeration, all in one place.",
    robots: { index: true, follow: true },
    canonical: `${SITE}/starting-a-restaurant`,
    og: {
      title: "Starting a Restaurant? Get the Right Equipment with HorecaStore",
      description: "Everything you need to equip your new restaurant — from commercial ovens to prep tables. HorecaStore is your one-stop restaurant equipment supplier.",
    },
  },
};
