import type { Coupon, Review, Testimonial } from "@/types";

/*
 * PLACEHOLDER CONTENT
 * Reviews and testimonials below are sample copy for layout only.
 * Replace them with real customer feedback (e.g. from the Instagram
 * "Testimonials" highlight) before launch.
 */

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    quote:
      "The Kalamkari set looks even better in person. The lining is so neat that it feels like something made just for me.",
    author: "Priya R.",
    location: "Chennai",
    product: "Noir Kalamkari Three-Piece Set",
  },
  {
    id: "t2",
    quote: "Pockets in a maxi! Wore the Madras maxi to a wedding lunch and got asked where it was from four times.",
    author: "Keerthana S.",
    location: "Coimbatore",
    product: "Midnight Madras Maxi",
  },
  {
    id: "t3",
    quote: "Fabric is breathable even in May. Sizing was exactly as the chart said — ordering the plum set next.",
    author: "Divya M.",
    location: "Bengaluru",
    product: "Marigold Cotton Three-Piece Set",
  },
  {
    id: "t4",
    quote: "Packed beautifully with a little handwritten note. Feels like supporting a real person, not a big brand.",
    author: "Nandhini K.",
    location: "Madurai",
    product: "Rose Madras Linen Co-ord",
  },
];

const REVIEW_BODIES = [
  ["Exactly like the pictures", "Colour is true to the photos and the fabric is soft. The lining makes it feel premium."],
  ["Perfect fit", "Ordered my usual size and it fits beautifully. Pant waist with rope is very comfortable."],
  ["Lovely finishing", "Neat stitching, no loose threads. Packaging was thoughtful too."],
  ["Worth the wait", "Took about 11 days to dispatch as mentioned, but completely worth it."],
  ["Breathable and elegant", "Wore it for a full day outdoors and stayed comfortable. Getting so many compliments."],
];
const AUTHORS = [
  ["Meera", "Chennai"],
  ["Ananya", "Trichy"],
  ["Lakshmi", "Salem"],
  ["Sowmya", "Hyderabad"],
  ["Harini", "Pondicherry"],
];
const SIZES = ["S", "M", "L", "XL", "S"] as const;

export function sampleReviews(productId: string): Review[] {
  const seed = productId.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return REVIEW_BODIES.map(([title, body], i) => {
    const [author, location] = AUTHORS[(i + seed) % AUTHORS.length];
    return {
      id: `${productId}-r${i}`,
      productId,
      author,
      location,
      rating: i === 3 ? 4 : 5,
      title,
      body,
      size: SIZES[i],
      date: new Date(2026, 11, 14 - i * 3 - (seed % 3)).toISOString(),
      verified: i !== 4,
    };
  });
}

export const coupons: Coupon[] = [
  { code: "WELCOME10", description: "10% off your first order", type: "percent", value: 10, minSubtotal: 0, active: true, usageCount: 318, expiresAt: "2027-03-31" },
  { code: "VETRILLAI500", description: "₹500 off orders above ₹4,999", type: "flat", value: 500, minSubtotal: 4999, active: true, usageCount: 92, expiresAt: "2027-01-31" },
  { code: "FREESHIP", description: "Free shipping, any order", type: "shipping", value: 0, minSubtotal: 0, active: true, usageCount: 141, expiresAt: "2027-02-28" },
  { code: "DIWALI25", description: "25% festive offer", type: "percent", value: 25, minSubtotal: 2999, active: false, usageCount: 506, expiresAt: "2026-11-05" },
];

export const instagramGallery = [
  { src: "/assets/campaigns/reel-kalamkari-01.webp", alt: "Kalamkari set reel cover", href: "https://www.instagram.com/reel/DgzB4M2SwNg/" },
  { src: "/assets/products/rose-madras-linen-coord/rose-madras-linen-coord-02.webp", alt: "Rose linen co-ord portrait", href: "https://www.instagram.com/p/DgefjCAjjKS/" },
  { src: "/assets/campaigns/reel-maxi-01.webp", alt: "Midnight maxi reel cover", href: "https://www.instagram.com/reel/DguMlxwz54v/" },
  { src: "/assets/products/plum-mulchanderi-set/plum-mulchanderi-set-02.webp", alt: "Ikat dupatta detail", href: "https://www.instagram.com/p/DgmROPWjiID/" },
  { src: "/assets/campaigns/reel-cotton-01.webp", alt: "Marigold set reel cover", href: "https://www.instagram.com/reel/DghFp8khP-A/" },
  { src: "/assets/products/pebble-grey-cotton-set/pebble-grey-cotton-set-01.webp", alt: "Pebble grey cotton set", href: "https://www.instagram.com/p/DgkAIa5DvO1/" },
  { src: "/assets/campaigns/reel-linen-01.webp", alt: "Linen co-ord reel cover", href: "https://www.instagram.com/reel/DgeeMCUJ3kq/" },
  { src: "/assets/products/midnight-madras-maxi/midnight-madras-maxi-04.webp", alt: "Madras maxi seated", href: "https://www.instagram.com/p/DguN0Thjimi/" },
];

export const faqs: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: "Orders & Dispatch",
    items: [
      { q: "When will my order ship?", a: "Each piece is prepared in small batches. Orders are dispatched within 10–12 days, and you'll receive tracking details by SMS and email as soon as your parcel leaves our studio." },
      { q: "Can I change or cancel my order?", a: "Write to us within 24 hours of placing your order and we'll do our best to change the size or cancel it before production begins." },
      { q: "Do you ship outside India?", a: "We currently ship across India. International shipping is on our roadmap — follow us on Instagram for updates." },
    ],
  },
  {
    group: "Sizing & Fit",
    items: [
      { q: "How do I find my size?", a: "Use the size guide on every product page. Our models are 5'4\" and usually wear size S. If you're between sizes, we recommend sizing up for a relaxed fit." },
      { q: "Are the outfits lined?", a: "Yes — most of our kurtis, maxis and sets are fully lined for comfort and opacity. Lining details are listed on each product page." },
    ],
  },
  {
    group: "Returns & Care",
    items: [
      { q: "What is your return policy?", a: "We do not offer exchanges. Returns are accepted only for damaged or incorrect items reported with an unboxing video within 48 hours of delivery. See our Return & Refund Policy for details." },
      { q: "How should I wash my Vetrillai pieces?", a: "Gentle hand wash in cold water with a mild detergent, wash separately, dry in shade and iron on the reverse. Washing instructions are provided with every order." },
    ],
  },
  {
    group: "Payments",
    items: [
      { q: "Which payment methods do you accept?", a: "UPI, cards, net banking and wallets via Razorpay (launching soon). Cash on Delivery may be available for select PIN codes." },
      { q: "Is my payment secure?", a: "Payments will be processed by Razorpay over encrypted connections. We never see or store your card details." },
    ],
  },
];
