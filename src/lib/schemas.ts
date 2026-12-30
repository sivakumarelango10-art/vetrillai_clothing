import { z } from "zod";
import { PINCODE } from "./pincode";

/* Form rules shared by the browser forms and the server actions, which check them again. */

export const PHONE = /^[6-9]\d{9}$/;

export const emailField = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254));
export const passwordField = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number");
const optionalPhone = z.string().trim().regex(/^$|^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

export const loginSchema = z.object({ email: emailField, password: z.string().min(1, "Enter your password").max(200) });

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: emailField,
  phone: optionalPhone,
  password: passwordField,
});

export const profileSchema = z.object({ fullName: z.string().trim().min(2, "Enter your full name").max(120), phone: optionalPhone });

export const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the full name").max(120),
  phone: z.string().trim().regex(PHONE, "Enter a valid 10-digit mobile number"),
  line1: z.string().trim().min(5, "Enter your house / street address").max(200),
  line2: z.string().trim().max(200).default(""),
  city: z.string().trim().min(2, "Enter your city or district").max(80),
  state: z.string().trim().min(2, "Select your state").max(80),
  pincode: z.string().trim().regex(PINCODE, "Enter a valid 6-digit PIN code"),
});
export const savedAddressSchema = addressSchema.extend({ label: z.string().trim().min(2, "Give it a name").max(40) });

export const basketSchema = z
  .array(z.object({ productId: z.string().min(1).max(100), size: z.string().min(1).max(10), color: z.string().min(1).max(60), quantity: z.number().int().min(1).max(10) }))
  .min(1, "Your bag is empty")
  .max(50, "Please order at most 50 different pieces at a time");
export type Basket = z.infer<typeof basketSchema>;

export const quoteSchema = z.object({
  items: basketSchema,
  coupon: z.string().trim().max(24).default(""),
  delivery: z.enum(["standard", "priority"]),
  payment: z.enum(["razorpay", "cod"]),
});

export const checkoutSchema = quoteSchema.extend({
  key: z.uuid(),
  email: emailField,
  address: addressSchema,
  expectedTotal: z.number().nonnegative(),
  saveAddress: z.boolean().default(false),
});

/** Only secure links: an address like "javascript:" must never become a button for customers. */
export const trackingSchema = z
  .object({
    courier: z.string().trim().max(60, "Keep the courier's name under 60 characters").default(""),
    number: z.string().trim().max(60, "Keep the tracking number under 60 characters").default(""),
    url: z
      .string()
      .trim()
      .max(500, "This link is too long")
      .refine((v) => !v || (/^https:\/\/[^\s/]+\.[^\s]+$/.test(v) && URL.canParse(v)), "Enter the full link, starting with https://")
      .default(""),
  })
  .refine((v) => Boolean(v.courier) || !(v.number || v.url), { path: ["courier"], message: "Enter the courier's name" });

export const reviewSchema = z.object({
  productId: z.string().min(1).max(100),
  rating: z.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().min(3, "Add a short title").max(100),
  body: z.string().trim().min(20, "Tell us a little more (20+ characters)").max(2000),
  author: z.string().trim().min(2, "Enter your name").max(60),
  size: z.string().trim().max(10).default(""),
});
