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

export type Size = "XS" | "S" | "M" | "L" | "XL" | "XXL";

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
  maxQuantity: number;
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
  productId: string;
  author: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  size: Size;
  date: string;
  verified: boolean;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  location: string;
  product: string;
}

export type OrderStatus = "pending" | "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface OrderLine {
  productId: string;
  name: string;
  image: string;
  size: Size;
  color: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  date: string;
  status: OrderStatus;
  paymentStatus: "paid" | "pending" | "refunded" | "failed";
  paymentMethod: string;
  items: OrderLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  address: Address;
  timeline: { status: OrderStatus; date: string; note: string }[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  orders: number;
  totalSpent: number;
  joinedAt: string;
  status: "active" | "inactive";
}

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthday?: string;
}



