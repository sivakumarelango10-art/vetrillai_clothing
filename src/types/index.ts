/* ------------------------------------------------------------------
   Domain types. Catalogue types now come from the CMS schema
   (src/cms/schema) so admin edits and the storefront share one shape.
------------------------------------------------------------------- */
import type { z } from "zod";
import type { categorySchema, CmsProduct, collectionSchema } from "@/cms/schema";

export type Product = CmsProduct;
export type Category = z.infer<typeof categorySchema>;
export type Collection = z.infer<typeof collectionSchema>;
export type { ProductFilters, SortOption } from "@/cms/catalog";

/** "S", "32", "FREE SIZE" … */
export type Size = string;

export type CategorySlug = string;

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** Merchandising marks set by the team. Sale / stock badges are derived automatically. */
export type ProductLabel = "trending" | "limited" | "exclusive";

export interface ProductImage {
  src: string;
  alt: string;
}

export interface ProductColor {
  name: string;
  hex: string;
}

/** Shape of the original hardcoded seed data (see src/data/products.ts). */
export interface SeedProduct {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: CategorySlug;
  collection: string;
  fabric: string;
  price: number;
  salePrice?: number;
  images: ProductImage[];
  sizes: Size[];
  colors: ProductColor[];
  stock: number;
  stockStatus: StockStatus;
  rating: number;
  reviewCount: number;
  popularity: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  labels?: ProductLabel[];
  highlights: string[];
  care: string[];
  specs: Record<string, string>;
  createdAt: string;
  /** Demo item composed from existing photography — replace with a real SKU. */
  isPlaceholder?: boolean;
  instagramUrl?: string;
}

export interface SeedCategory {
  slug: CategorySlug;
  name: string;
  tagline: string;
  image: string;
}

export interface SeedCollection {
  slug: string;
  name: string;
  description: string;
  image: string;
  banner: string;
  /** Portrait crop used for the collection hero on phones. */
  portrait: string;
}

export interface CartItem {
  key: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number;
  compareAt?: number;
  size: Size;
  color: string;
  quantity: number;
}

export interface Coupon {
  code: string;
  description: string;
  type: "percent" | "flat" | "shipping";
  value: number;
  minSubtotal: number;
  active: boolean;
  usageCount: number;
  expiresAt: string;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  size: string;
  date: string;
  verified: boolean;
}

export interface ReviewSummary {
  /** Newest first, limited. */
  reviews: Review[];
  /** How many approved reviews gave 1, 2, 3, 4 and 5 stars. */
  distribution: [number, number, number, number, number];
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  location: string;
  product: string;
}

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "pending" | "paid" | "failed" | "refund_due" | "refunded" | "void";
export type PaymentMethod = "razorpay" | "cod";

export interface AddressFields {
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

export interface Address extends AddressFields {
  id: string;
  label: string;
  isDefault: boolean;
}

export interface OrderLine {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  image: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
}

/** What order lists show. */
export interface OrderSummary {
  id: string;
  number: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  date: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  total: number;
}

export interface Tracking {
  courier: string;
  number: string;
  /** A secure address on the courier's website, or empty. */
  url: string;
}

/** One try to pay, or cash that was handed over. */
export interface PaymentAttempt {
  status: "started" | "cancelled" | "failed" | "paid" | "duplicate" | "mismatch";
  amount: number;
  method: string;
  reason: string;
  date: string;
  /** The payment provider's number. Only filled in for staff. */
  reference: string;
}

export interface Refund {
  status: "pending" | "processed" | "failed";
  amount: number;
  date: string;
  processedAt: string;
  reference: string;
}

export interface StockMovement {
  id: number;
  option: string;
  previous: number;
  quantity: number;
  change: number;
  kind: "opening" | "sale" | "cancelled" | "expired" | "returned" | "late_payment" | "adjusted" | "other";
  orderId: string;
  orderNumber: string;
  actor: string;
  date: string;
}

export interface Order extends OrderSummary {
  customerPhone: string;
  delivery: "standard" | "priority";
  items: OrderLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  fees: number;
  couponCode: string;
  /** Unpaid online orders are released after this time. */
  expiresAt: string;
  address: AddressFields;
  timeline: { status: OrderStatus; date: string; note: string }[];
  /** What ended a cancelled order, and why in words. */
  cancelReason: "" | "expired" | "customer" | "store";
  cancelNote: string;
  tracking: Tracking;
  attempts: PaymentAttempt[];
  refunds: Refund[];
  /** The provider's references and the failure reason are only filled in for staff. */
  payment: { method: string; refunded: number; paidAt: string; failureReason: string; providerId: string; providerOrderId: string };
}

/** What the admin panel shows on top: who did what, and what the order did to the stock. */
export interface StaffOrder extends Order {
  timeline: { status: OrderStatus; date: string; note: string; by: string }[];
  stock: StockMovement[];
}

export type NoticeKind = "placed" | "confirmed" | "processing" | "dispatched" | "delivered" | "cancelled" | "returned" | "payment_received" | "payment_failed" | "refund_started" | "refund_completed";

/** A message in the customer's account. */
export interface OrderNotice {
  id: number;
  kind: NoticeKind;
  orderId: string;
  orderNumber: string;
  date: string;
  read: boolean;
}

export interface CustomerRow {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
  lastSignInAt: string | null;
  orders: number;
  spent: number;
}

/** A developer can do everything an administrator can, and also hides admin sections. */
export type Role = "admin" | "developer" | "user";
export type AccountStatus = "active" | "suspended";

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  role: Role;
  createdAt: string;
}

export interface NotificationPreferences {
  orderUpdates: boolean;
  newDrops: boolean;
  restockAlerts: boolean;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      issues?: string[];
      /** From src/lib/errors.ts. */
      code?: string;
      /** Finds the entry in the error log. */
      reference?: string;
    };
