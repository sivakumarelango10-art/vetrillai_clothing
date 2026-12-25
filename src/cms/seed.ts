import { coupons, faqs, instagramGallery, testimonials } from "@/data/content";
import { privacyPolicy, returnPolicy, shippingPolicy, terms } from "@/data/legal";
import { categories, collections, products } from "@/data/products";
import { createSection, siteContentSchema, type SiteContent } from "./schema";

/*
 * Initial CMS document, built from the content that used to be hardcoded.
 * It is used when no content has been saved yet and as a last-resort
 * fallback if stored content ever fails validation.
 */

const P = (folder: string, n: number) => `/assets/products/${folder}/${folder}-${String(n).padStart(2, "0")}.webp`;

const policy = (key: string, title: string, eyebrow: string, description: string, sections: { heading: string; body: string[] }[]) => ({
  key,
  title,
  eyebrow,
  description,
  updated: "15 December 2026",
  sections: sections.map((s, i) => ({ id: `${key}_${i + 1}`, heading: s.heading, body: s.body.join("\n\n") })),
});

/** FAQ + policies that used to be hardcoded; also fills them in for documents saved before they moved into the CMS. */
export function seedHelpContent() {
  return {
    faq: faqs.map((g, i) => ({ id: `faq_${i + 1}`, group: g.group, items: g.items.map((x, k) => ({ id: `faq_${i + 1}_${k + 1}`, ...x })) })),
    policies: [
      policy("privacy-policy", "Privacy Policy", "Legal", "How Vetrillai Clothing collects, uses and protects your personal information.", privacyPolicy),
      policy("terms", "Terms & Conditions", "Legal", "The terms that apply when you browse and shop at Vetrillai Clothing.", terms),
      policy("shipping-policy", "Shipping Policy", "Customer care", "Dispatch times, delivery estimates and shipping charges for Vetrillai orders across India.", shippingPolicy),
      policy("returns", "Return & Refund Policy", "Customer care", "Our policy on damaged items, refunds and cancellations.", returnPolicy),
    ],
  };
}

function homeSections() {
  return [
    createSection("hero", {
      layout: "editorial",
      slides: [
        { id: "slide_raw_silk", desktopImage: P("ivory-raw-silk-set", 1), mobileImage: "", alt: "Ivory raw silk three-piece set with turquoise dupatta", label: "The Raw Silk Edit", href: "/product/ivory-raw-silk-three-piece-set" },
        { id: "slide_kalamkari", desktopImage: P("noir-kalamkari-set", 6), mobileImage: "", alt: "Noir Kalamkari three-piece set", label: "The Kalamkari Edit", href: "/product/noir-kalamkari-three-piece-set" },
        { id: "slide_linen", desktopImage: P("rose-madras-linen-coord", 3), mobileImage: "", alt: "Rose Madras linen co-ord", label: "Linen & Light", href: "/product/rose-madras-linen-co-ord" },
        { id: "slide_handloom", desktopImage: P("plum-mulchanderi-set", 1), mobileImage: "", alt: "Plum mulchanderi set with ikat dupatta", label: "Handloom Heritage", href: "/product/plum-mulchanderi-three-piece-set" },
        { id: "slide_after", desktopImage: P("midnight-madras-maxi", 2), mobileImage: "", alt: "Midnight Madras maxi dress", label: "After Hours", href: "/product/midnight-madras-maxi" },
      ],
      eyebrow: "Winter ’26 · Handpicked in Tamil Nadu",
      heading: "Wear your",
      headingAccent: "story.",
      description: "Kurtis, maxis and co-ord sets in breathable cotton, linen and handloom — fully lined, sized XS to XXL, and made in small batches to be worn on repeat.",
      primaryCta: { label: "Shop the collection", href: "/shop" },
      secondaryCta: { label: "Explore the Kalamkari edit", href: "/collections/the-kalamkari-edit" },
      detailImage: "/assets/collections/detail-kalamkari.webp",
      stats: [
        { id: "st1", value: "14.8k", label: "Instagram community" },
        { id: "st2", value: "XS–XXL", label: "Inclusive sizing" },
        { id: "st3", value: "100%", label: "Fully lined pieces" },
      ],
    }),
    { ...createSection("marquee", { items: ["Fully lined", "Sizes XS – XXL", "Pockets, always", "Breathable cotton & linen", "Small-batch made", "Handpicked prints"] }), name: "Values ticker" },
    createSection("featuredCollections", {
      eyebrow: "Featured collections",
      heading: "Stories told in cloth",
      description: "Four edits, each built around a fabric and a feeling. Keep scrolling to wander through them.",
    }),
    { ...createSection("products", { eyebrow: "Just landed", heading: "New", headingAccent: "arrivals", source: "new", limit: 8, layout: "carousel", link: { label: "Shop new in", href: "/shop?sort=newest" } }), name: "New arrivals" },
    createSection("categories", { eyebrow: "Shop by category", heading: "Find your", headingAccent: "silhouette", description: "Three-piece sets for celebrations, co-ords for slow weekends, maxis with pockets and the everyday kurti — each cut with the same care." }),
    createSection("promoBanner", {
      desktopImage: "/assets/banners/banner-noir-kalamkari.webp",
      mobileImage: P("noir-kalamkari-set", 5),
      alt: "The Kalamkari Edit — noir kurta with hand-block printed shawl",
      eyebrow: "Campaign · Winter ’26",
      heading: "The Kalamkari Edit",
      description: "Hand-block storytelling in ink, rust and sand — noir cotton kurtas, printed shawls and pants with pockets. Limited batch.",
      primaryCta: { label: "Shop the edit", href: "/collections/the-kalamkari-edit" },
      secondaryCta: { label: "The three-piece set", href: "/product/noir-kalamkari-three-piece-set" },
    }),
    {
      ...createSection("products", { eyebrow: "Most loved", heading: "The pieces you keep coming back to", source: "bestsellers", limit: 4, layout: "grid", alignHeading: "center", link: { label: "Shop best sellers", href: "/shop?sort=popular" } }),
      name: "Best sellers",
      style: { background: "#fbf9f5", backgroundImage: "", overlay: 0, tone: "auto" as const, paddingDesktop: "lg" as const, paddingMobile: "md" as const },
    },
    createSection("editorial", {
      eyebrow: "The edit · Notes from the studio",
      heading: "Woven slowly,",
      headingAccent: "worn often.",
      body: "Mulchanderi with a quiet sheen. Ikat that refuses to sit still. Linen that softens with every wash. We choose fabrics the way you'd choose a friend — for character, comfort, and the promise of many years together.",
      quote: "“Every piece is fully lined, because how it feels matters as much as how it looks.”",
      mainImage: P("plum-mulchanderi-set", 3),
      detailImage: "/assets/collections/detail-ikat.webp",
      primaryCta: { label: "Discover Handloom Heritage", href: "/collections/handloom-heritage" },
      secondaryCta: { label: "Our story", href: "/about" },
    }),
    createSection("promoGrid", {
      items: [
        { id: "tile_linen", eyebrow: "Collection", title: "Linen & Light", copy: "Madras checks for long, sunlit days.", image: P("rose-madras-linen-coord", 1), href: "/collections/linen-and-light", background: "#f3dfe3" },
        { id: "tile_after", eyebrow: "Collection", title: "After Hours", copy: "Pleated maxis with pockets, made to move.", image: P("midnight-madras-maxi", 3), href: "/collections/after-hours", background: "#ede6da" },
      ],
    }),
    {
      ...createSection("brandStory", {
        eyebrow: "Our story",
        heading: "Vetrillai means the betel leaf —",
        headingAccent: "a sign of welcome.",
        body: "In Tamil homes the vetrilai is offered to every guest who walks through the door. We started Vetrillai Clothing with the same spirit: to welcome every woman into clothes that feel generous — elegant enough for an occasion, comfortable enough for every day, and priced so you never have to choose.",
        cta: { label: "Read our story", href: "/about" },
        stats: [
          { id: "b1", value: 14800, suffix: "+", label: "Women in our Instagram community", compact: true },
          { id: "b2", value: 6, suffix: "", label: "Sizes, from XS to XXL", compact: false },
          { id: "b3", value: 100, suffix: "%", label: "Of our sets fully lined", compact: false },
          { id: "b4", value: 12, suffix: " days", label: "Maximum dispatch time", compact: false },
        ],
      }),
      style: { background: "#3b4426", backgroundImage: "", overlay: 0, tone: "dark" as const, paddingDesktop: "lg" as const, paddingMobile: "lg" as const },
    },
    {
      ...createSection("testimonials", { eyebrow: "Kind words", heading: "From our", headingAccent: "community", description: "Notes from women who wear Vetrillai — shared with us over DMs, WhatsApp and tagged stories." }),
      style: { background: "#ede6da", backgroundImage: "", overlay: 0, tone: "auto" as const, paddingDesktop: "lg" as const, paddingMobile: "lg" as const },
    },
    createSection("instagram", { eyebrow: "Follow along", heading: "@vetrillai_clothing" }),
    createSection("newsletter", { eyebrow: "The Vetrillai circle", heading: "First to know, first to wear.", description: "Join for early access to limited batches, restock alerts and 10% off your first order with code WELCOME10." }),
  ];
}

function aboutSections() {
  return [
    createSection("pageHeader", {
      eyebrow: "Our story",
      heading: "A welcome, woven into cloth.",
      intro: "Vetrillai began with a simple idea: clothes that feel as generous as the welcome of a Tamil home. Breathable fabrics, thoughtful finishing and prints with a story — handpicked, small-batch, and made to be worn on repeat.",
    }),
    createSection("editorial", {
      heading: "",
      body: "",
      quote: "“Wear your story — not a trend, not a uniform. Yours.”",
      mainImage: P("noir-kalamkari-set", 2),
      detailImage: "/assets/collections/detail-madras-check.webp",
      imageSide: "left",
    }),
    {
      ...createSection("brandStory", {
        heading: "The betel leaf, the welcome,",
        headingAccent: "the name.",
        body: "The heart-shaped leaf in our emblem is the vetrilai — offered to guests, exchanged at weddings, and present at every auspicious beginning. It felt like the right sign for a label built on welcome.\n\nWe source cottons, linen blends, mulchanderi, handloom and Kalamkari prints, then finish each piece with full lining, pockets where they belong and waistbands that actually adjust. Our community on Instagram shapes what we make next.",
        stats: [],
      }),
      style: { background: "#3b4426", backgroundImage: "", overlay: 0, tone: "dark" as const, paddingDesktop: "lg" as const, paddingMobile: "lg" as const },
    },
    createSection("features", {
      eyebrow: "What we stand for",
      heading: "Small details, honestly done",
      items: [
        { id: "v1", title: "Fully lined", body: "Every set and maxi is lined for comfort, opacity and a cleaner drape — the detail you feel before you see." },
        { id: "v2", title: "Made in small batches", body: "We produce in limited runs, which is why dispatch takes 10–12 days. Less waste, more care." },
        { id: "v3", title: "Inclusive sizing", body: "XS to XXL across most styles, with honest size charts and real people modelling every piece." },
        { id: "v4", title: "Fair pricing", body: "Stylish, comfortable, affordable — elegance shouldn't be reserved for a single occasion." },
      ],
      stats: [
        { id: "s1", value: 14800, suffix: "", label: "Instagram community", compact: true },
        { id: "s2", value: 6, suffix: "", label: "Sizes, XS to XXL", compact: false },
        { id: "s3", value: 12, suffix: "", label: "Days to dispatch, max", compact: false },
        { id: "s4", value: 100, suffix: "%", label: "Of sets fully lined", compact: false },
      ],
    }),
  ];
}

function contactSections() {
  return [
    createSection("contact", {
      eyebrow: "Contact",
      heading: "We'd love to hear from you.",
      intro: "Sizing doubts, delivery questions or a custom request — write to us and a real person from the studio will reply.",
      showForm: true,
      channels: [
        { id: "c1", kind: "instagram", label: "Instagram DM", value: "@vetrillai_clothing", href: "https://www.instagram.com/vetrillai_clothing/" },
        { id: "c2", kind: "whatsapp", label: "WhatsApp", value: "Quick sizing & order help", href: "" },
        { id: "c3", kind: "email", label: "Email", value: "hello@vetrillai.in", href: "mailto:hello@vetrillai.in" },
        { id: "c4", kind: "address", label: "Studio", value: "Tamil Nadu, India", href: "" },
        { id: "c5", kind: "hours", label: "Hours", value: "Mon – Sat · 10am to 7pm IST", href: "" },
      ],
    }),
  ];
}

export function buildSeedContent(): SiteContent {
  const raw = {
    header: {
      announcementBar: {
        messages: [
          { id: "a1", text: "Complimentary shipping on orders above ₹1,999" },
          { id: "a2", text: "New — the Kalamkari three-piece edit has arrived", href: "/collections/the-kalamkari-edit" },
          { id: "a3", text: "Every piece fully lined · Sizes XS to XXL" },
          { id: "a4", text: "Dispatch in 10–12 days · Made in small batches" },
        ],
      },
      navigation: [
        {
          id: "n_shop",
          label: "Shop",
          href: "/shop",
          type: "mega",
          megaCollections: ["the-kalamkari-edit", "linen-and-light", "handloom-heritage"],
          children: [
            { id: "n_shop_new", label: "New Arrivals", href: "/shop?sort=newest" },
            { id: "n_shop_best", label: "Best Sellers", href: "/shop?sort=popular" },
            { id: "n_shop_ready", label: "Ready to Ship", href: "/shop?availability=in_stock" },
            { id: "n_shop_wish", label: "Your Wishlist", href: "/wishlist" },
          ],
        },
        { id: "n_new", label: "New In", href: "/shop?sort=newest" },
        { id: "n_collections", label: "Collections", href: "/collections/the-kalamkari-edit" },
        { id: "n_story", label: "Our Story", href: "/about" },
      ],
    },
    footer: {
      descriptionAccent: "Stylish, comfortable, affordable.",
      description: "Crafted for elegance.",
      columns: [
        {
          id: "f_shop",
          title: "Shop",
          links: [
            { id: "fs1", label: "All Products", href: "/shop" },
            { id: "fs2", label: "New Arrivals", href: "/shop?sort=newest" },
            { id: "fs3", label: "Best Sellers", href: "/shop?sort=popular" },
            { id: "fs4", label: "Collections", href: "/collections/the-kalamkari-edit" },
            { id: "fs5", label: "Wishlist", href: "/wishlist" },
          ],
        },
        {
          id: "f_help",
          title: "Help",
          links: [
            { id: "fh1", label: "Contact Us", href: "/contact" },
            { id: "fh2", label: "FAQ", href: "/faq" },
            { id: "fh3", label: "Shipping Policy", href: "/shipping-policy" },
            { id: "fh4", label: "Returns & Refunds", href: "/returns" },
            { id: "fh5", label: "Track Order", href: "/account/orders" },
          ],
        },
        {
          id: "f_house",
          title: "House",
          links: [
            { id: "fo1", label: "Our Story", href: "/about" },
            { id: "fo2", label: "My Account", href: "/account" },
            { id: "fo3", label: "Privacy Policy", href: "/privacy-policy" },
            { id: "fo4", label: "Terms & Conditions", href: "/terms" },
          ],
        },
      ],
      social: [{ id: "s_ig", platform: "instagram", url: "https://www.instagram.com/vetrillai_clothing/" }],
      contact: { address: "Tamil Nadu, India", email: "hello@vetrillai.in", note: "Dispatch in 10–12 days" },
      marquee: { words: ["Kurtis", "Maxi Dresses", "Co-ord Sets", "Three-Piece Sets", "Handloom Cotton", "Kalamkari", "Linen Cotton", "Mulchanderi"] },
    },
    pages: [
      { id: "page_home", slug: "home", title: "Homepage", kind: "home", sections: homeSections() },
      { id: "page_about", slug: "about", title: "Our Story", kind: "about", seo: { title: "Our Story", description: "Vetrillai Clothing — crafted for elegance. Stylish, comfortable and affordable kurtis, maxis and co-ords, made in small batches in Tamil Nadu." }, sections: aboutSections() },
      { id: "page_contact", slug: "contact", title: "Contact Us", kind: "contact", seo: { title: "Contact Us", description: "Questions about sizing, orders or delivery? Reach the Vetrillai Clothing team — we reply within one working day." }, sections: contactSections() },
    ],
    catalog: {
      products: products.map((p) => ({ ...p, sku: p.id.toUpperCase(), status: "published" })),
      categories: categories.map((c) => ({ ...c, visible: true })),
      collections: collections.map((c) => ({ ...c, visible: true, productIds: products.filter((p) => p.collection === c.slug).map((p) => p.id) })),
    },
    marketing: {
      coupons,
      campaigns: [
        { id: "camp_kalamkari", name: "The Kalamkari Edit launch", kind: "collection", collection: "the-kalamkari-edit", notes: "Homepage promotional banner + announcement message." },
        { id: "camp_welcome", name: "Welcome offer", kind: "discount", couponCode: "WELCOME10", notes: "Shown in the newsletter section." },
      ],
    },
    library: {
      testimonials: testimonials.map((t) => ({ ...t, visible: true })),
      ...seedHelpContent(),
      social: instagramGallery.map((g, i) => ({ id: `ig_${i + 1}`, image: g.src, alt: g.alt, href: g.href, visible: true })),
    },
  };
  return siteContentSchema.parse(raw) as SiteContent;
}
