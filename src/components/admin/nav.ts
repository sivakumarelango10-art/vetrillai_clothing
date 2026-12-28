import {
  BadgePercent, BookOpenText, Boxes, CalendarClock, ChartNoAxesColumn, CreditCard, Eye, FileText, FolderTree, GalleryVertical, Globe, History, House, Images, Inbox, LayoutDashboard, LayoutTemplate, Megaphone, MessageSquareQuote, Palette, PanelBottom, PanelTop, Settings2, Share2, ShoppingCart, Star, Store, Tag, Tags, TicketPercent, Truck, TriangleAlert, UserRound, Users,
  type LucideIcon,
} from "lucide-react";

/* The admin menu. Also what a developer chooses from when hiding sections. */

export interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Extra words the search box matches. */
  words?: string;
}

export const NAV: { title: string; items: NavEntry[] }[] = [
  { title: "", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }, { href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesColumn, words: "revenue sales reports" }] },
  {
    title: "Store management",
    items: [
      { href: "/admin/products", label: "Products", icon: Tag, words: "price images variants sku" },
      { href: "/admin/badges", label: "Product badges", icon: Tags, words: "labels sale new low stock" },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/collections", label: "Collections", icon: GalleryVertical, words: "edits lookbook" },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes, words: "stock" },
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/customers", label: "Customers", icon: Users, words: "users accounts" },
      { href: "/admin/reviews", label: "Reviews", icon: Star, words: "ratings moderate" },
      { href: "/admin/messages", label: "Messages", icon: Inbox, words: "contact newsletter subscribers waitlist" },
    ],
  },
  {
    title: "Website management",
    items: [
      { href: "/admin/website/homepage", label: "Homepage builder", icon: House, words: "hero sections banner" },
      { href: "/admin/website/pages", label: "Page builder", icon: LayoutTemplate, words: "about contact landing campaign custom" },
      { href: "/admin/website/header", label: "Header & navigation", icon: PanelTop, words: "logo menu mega dropdown" },
      { href: "/admin/website/footer", label: "Footer editor", icon: PanelBottom, words: "links social copyright" },
      { href: "/admin/website/design", label: "Design settings", icon: Palette, words: "colours fonts typography theme layout buttons" },
      { href: "/admin/website/media", label: "Media library", icon: Images, words: "upload images video" },
      { href: "/admin/website/preview", label: "Live preview", icon: Eye },
      { href: "/admin/website/versions", label: "Version history", icon: History, words: "restore rollback audit log" },
    ],
  },
  {
    title: "Marketing",
    items: [
      { href: "/admin/marketing/campaigns", label: "Campaigns", icon: CalendarClock, words: "schedule sale promotion" },
      { href: "/admin/marketing/coupons", label: "Coupons", icon: TicketPercent, words: "discount code" },
      { href: "/admin/marketing/banners", label: "Promotional banners", icon: BadgePercent },
      { href: "/admin/marketing/announcements", label: "Announcement bar", icon: Megaphone },
    ],
  },
  {
    title: "Content",
    items: [
      { href: "/admin/content/testimonials", label: "Testimonials", icon: MessageSquareQuote, words: "quotes" },
      { href: "/admin/content/social", label: "Social gallery", icon: Share2, words: "instagram" },
      { href: "/admin/content/faq", label: "FAQ", icon: BookOpenText, words: "questions help" },
      { href: "/admin/content/policies", label: "Policies", icon: FileText, words: "privacy terms shipping returns refund" },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/admin/settings/store", label: "Store information", icon: Store, words: "email phone address whatsapp" },
      { href: "/admin/settings/general", label: "General", icon: Settings2, words: "currency dispatch intro animation" },
      { href: "/admin/settings/seo", label: "SEO", icon: Globe, words: "google title description social image" },
      { href: "/admin/settings/shipping", label: "Shipping", icon: Truck, words: "delivery free fee" },
      { href: "/admin/settings/payments", label: "Payments", icon: CreditCard, words: "razorpay cod upi" },
      { href: "/admin/settings/errors", label: "Error log", icon: TriangleAlert, words: "problems failures 500 sign-in monitoring reference" },
      { href: "/admin/settings/account", label: "Account", icon: UserRound, words: "password role login" },
    ],
  },
];
