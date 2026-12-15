export const SITE = {
  name: "Vetrillai Clothing",
  shortName: "Vetrillai",
  tagline: "Wear Your Story",
  promise: "Wear Your Confidence",
  description:
    "Vetrillai Clothing — handpicked kurtis, maxi dresses and co-ord sets in breathable cotton, linen and handloom. Crafted for elegance; stylish, comfortable and affordable.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://vetrillai-clothing.vercel.app",
  instagram: "https://www.instagram.com/vetrillai_clothing/",
  instagramHandle: "@vetrillai_clothing",
  email: "hello@vetrillai.in",
  phone: "+91 00000 00000",
  whatsapp: "https://wa.me/910000000000",
  address: "Tamil Nadu, India",
  dispatch: "Dispatch in 10–12 days",
  logo: {
    emblem: "/assets/logo/vetrillai-emblem.png",
    emblemLight: "/assets/logo/vetrillai-emblem-light.png",
    wordmark: "/assets/logo/vetrillai-wordmark.png",
    wordmarkLight: "/assets/logo/vetrillai-wordmark-light.png",
    wordmarkText: "/assets/logo/vetrillai-wordmark-text.png",
    wordmarkTextLight: "/assets/logo/vetrillai-wordmark-light-text.png",
    original: "/assets/logo/vetrillai-logo-1200.webp",
    leaf: "/assets/logo/vetrillai-leaf-square.png",
  },
} as const;

export const CURRENCY = "INR";
export const FREE_SHIPPING_THRESHOLD = 1999;
export const SHIPPING_FEE = 99;
export const COD_FEE = 49;

export const ANNOUNCEMENTS = [
  "Complimentary shipping on orders above ₹1,999",
  "New — the Kalamkari three-piece edit has arrived",
  "Every piece fully lined · Sizes XS to XXL",
  "Dispatch in 10–12 days · Made in small batches",
];

export const NAV_LINKS = [
  { label: "New In", href: "/shop?sort=newest" },
  { label: "Three-Piece Sets", href: "/shop?category=three-piece-sets" },
  { label: "Co-ords", href: "/shop?category=co-ord-sets" },
  { label: "Maxi", href: "/shop?category=maxi-dresses" },
  { label: "Kurtis", href: "/shop?category=kurtis" },
  { label: "Our Story", href: "/about" },
];

export const FOOTER_LINKS = {
  Shop: [
    { label: "All Products", href: "/shop" },
    { label: "New Arrivals", href: "/shop?sort=newest" },
    { label: "Best Sellers", href: "/shop?sort=popular" },
    { label: "Collections", href: "/collections/the-kalamkari-edit" },
    { label: "Wishlist", href: "/wishlist" },
  ],
  Help: [
    { label: "Contact Us", href: "/contact" },
    { label: "FAQ", href: "/faq" },
    { label: "Shipping Policy", href: "/shipping-policy" },
    { label: "Returns & Refunds", href: "/returns" },
    { label: "Track Order", href: "/account/orders" },
  ],
  House: [
    { label: "Our Story", href: "/about" },
    { label: "My Account", href: "/account" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms & Conditions", href: "/terms" },
  ],
};
