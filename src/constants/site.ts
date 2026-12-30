export const SITE = {
  name: "Vetrillai Clothing",
  shortName: "Vetrillai",
  tagline: "Wear Your Story",
  promise: "Wear Your Confidence",
  description:
    "Vetrillai Clothing — handpicked kurtis, maxi dresses and co-ord sets in breathable cotton, linen and handloom. Crafted for elegance; stylish, comfortable and affordable.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://vetrillai-clothing.vercel.app",
  instagram: "https://www.instagram.com/vetrillai_clothing?lqvp=cWF0ZGMzMWJtbjhs",
  instagramHandle: "@vetrillai_clothing",
  email: "hello@vetrillai.in",
  whatsapp: "https://wa.me/918610788698",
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

/** Shown word for word wherever the store mentions exchanges or returns. */
export const RETURN_POLICY = "No Exchanges or Returns 🚫";

export const FREE_SHIPPING_THRESHOLD = 1999;
export const COD_FEE = 49;
