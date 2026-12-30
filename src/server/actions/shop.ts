"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getContent, INVENTORY_TAG } from "@/cms/content";
import { isStaff } from "@/lib/admin-sections";
import { couponMessage, quoteMessage, type Quote, type QuoteProblem } from "@/lib/checkout-messages";
import { addressSchema, checkoutSchema, emailField, profileSchema, quoteSchema, reviewSchema, savedAddressSchema } from "@/lib/schemas";
import type { Address, NotificationPreferences } from "@/types";
import { createClient } from "@/utils/supabase/server";
import { myAddresses } from "../account";
import { dbConfigured, must, serverDb } from "../db";
import { logError } from "../log";
import { notifyOrder } from "../notify";
import { startPayment, verifyPayment } from "../payments";
import { rateLimit } from "../rate-limit";
import { MIN_RAZORPAY_AMOUNT_PAISE, razorpayReady, toPaise } from "../razorpay";
import { action } from "../result";
import { getUser, requireUser, UserError } from "../session";

/* Everything a customer can do. Each action checks the session, the input and the rate limit itself. */

const uuid = z.uuid("Unknown item");
const productId = z.string().min(1).max(100);

const needDb = () => {
  if (!dbConfigured()) throw new UserError("The store isn't connected to its database yet.");
};

async function nameOf() {
  const { catalog, soldOut = [] } = await getContent();
  const names = new Map([...catalog.products, ...soldOut].map((p) => [p.id, p.name]));
  return ({ productId: id }: { productId: string }) => names.get(id) ?? "One of your pieces";
}

/* ------------------------------ Checkout ------------------------------ */

/** The price of a bag, from the database. */
export async function quoteAction(input: z.input<typeof quoteSchema>) {
  return action<{ quote: Quote | null; problem: string; couponProblem: boolean }>("quote", async () => {
    needDb();
    const v = quoteSchema.parse(input);
    const [user] = await Promise.all([getUser(), rateLimit("quote")]);
    const q = must(await serverDb().rpc("quote_order", { p_user: user?.id ?? null, p_items: v.items, p_coupon: v.coupon, p_delivery: v.delivery, p_payment: v.payment }), "quote") as Quote | QuoteProblem;
    if (q.ok) return { quote: q, problem: "", couponProblem: false };
    return { quote: null, problem: quoteMessage(q, await nameOf()), couponProblem: q.error === "coupon" };
  });
}

export async function checkCouponAction(code: string, items: unknown) {
  return action<{ code: string; description: string; type: "percent" | "flat" | "shipping"; discount: number }>("coupon", async () => {
    needDb();
    const v = quoteSchema.parse({ items, coupon: code, delivery: "standard", payment: "razorpay" });
    if (!v.coupon) throw new UserError("Enter a code");
    const [user] = await Promise.all([getUser(), rateLimit("coupon")]);
    const q = must(await serverDb().rpc("quote_order", { p_user: user?.id ?? null, p_items: v.items, p_coupon: v.coupon, p_delivery: v.delivery, p_payment: v.payment }), "coupon") as Quote | QuoteProblem;
    if (!q.ok) throw new UserError(q.error === "coupon" ? couponMessage(q) : quoteMessage(q, await nameOf()));
    return { ...q.coupon!, discount: q.discount };
  });
}

export async function placeOrderAction(input: z.input<typeof checkoutSchema>) {
  return action<{ id: string; number: string; payment: "razorpay" | "cod" }>("placeOrder", async () => {
    needDb();
    const user = await requireUser();
    const v = checkoutSchema.parse(input);
    await rateLimit("checkout", user.id);
    if (v.payment === "razorpay" && !razorpayReady()) throw new UserError("Online payment isn't available right now. Please choose cash on delivery.");
    // create_order only accepts this total when it equals the real price.
    if (v.payment === "razorpay" && toPaise(v.expectedTotal) < MIN_RAZORPAY_AMOUNT_PAISE) throw new UserError("Online payments require an order total of at least ₹1. Please choose cash on delivery or update your bag.");
    const db = serverDb();
    // Give back stock from unpaid orders first, in its own transaction.
    const released = await db.rpc("release_expired_orders");
    if (released.error) after(() => logError({ source: "action", route: "release_expired_orders", status: 502, code: "BAD_GATEWAY", error: released.error.message }));

    const result = must(
      await db.rpc("create_order", {
        p_user: user.id,
        p_key: v.key,
        p_items: v.items,
        p_coupon: v.coupon,
        p_delivery: v.delivery,
        p_payment: v.payment,
        p_contact: { name: v.address.fullName, email: v.email, phone: v.address.phone },
        p_address: v.address,
        p_expected_total: v.expectedTotal,
      }),
      "create order",
    ) as ({ ok: true; repeated: boolean; id: string; number: string; payment: "razorpay" | "cod" }) | QuoteProblem;
    if (!result.ok) throw new UserError(quoteMessage(result, await nameOf()));

    if (!result.repeated) {
      updateTag(INVENTORY_TAG);
      if (v.saveAddress) await rememberAddress(user.id, v.address);
      if (v.payment === "cod") after(() => Promise.all([notifyOrder(result.id, "order_placed"), notifyOrder(result.id, "admin_new_order")]));
    }
    return { id: result.id, number: result.number, payment: result.payment };
  });
}

async function rememberAddress(userId: string, a: z.infer<typeof addressSchema>) {
  const db = serverDb();
  const { data, error } = await db.from("user_addresses").select("id, line1, pincode").eq("user_id", userId);
  if (error) return console.error("[checkout] address book", error.message);
  if (data.length >= 20 || data.some((x) => x.line1.toLowerCase() === a.line1.toLowerCase() && x.pincode === a.pincode)) return;
  const saved = await db.from("user_addresses").insert({ user_id: userId, label: data.length ? a.city.slice(0, 40) : "Home", ...toRow(a), is_default: data.length === 0 });
  if (saved.error) console.error("[checkout] address book", saved.error.message);
}

export async function startPaymentAction(orderId: string) {
  return action(
    "startPayment",
    async () => {
    needDb();
    const user = await requireUser();
    await rateLimit("payment", user.id);
    return startPayment(user.id, uuid.parse(orderId));
    },
    "payment",
  );
}

const paymentInput = z.object({ orderId: z.string().regex(/^order_\w{1,60}$/), paymentId: z.string().regex(/^pay_\w{1,60}$/), signature: z.string().max(200) });

export async function verifyPaymentAction(input: z.input<typeof paymentInput>) {
  return action<{ id: string; confirmed: boolean }>("verifyPayment", async () => {
    needDb();
    const user = await requireUser();
    await rateLimit("payment", user.id);
    const { outcome, id } = await verifyPayment(user.id, paymentInput.parse(input));
    if (outcome === "confirmed") after(() => Promise.all([notifyOrder(id, "payment_received"), notifyOrder(id, "admin_new_order")]));
    return { id, confirmed: outcome === "confirmed" || outcome === "already_confirmed" };
  });
}

/** The customer closed the payment window without paying. The order stays open until the hold on its pieces ends. */
export async function closePaymentAction(orderId: string) {
  return action("closePayment", async () => {
    needDb();
    const user = await requireUser();
    await rateLimit("account", user.id);
    const { error } = await serverDb().rpc("close_payment_attempt", { p_user: user.id, p_order: uuid.parse(orderId) });
    check(error, "close payment");
  });
}

/** Marks messages as read up to the newest one on the customer's screen. */
export async function readNoticesAction(upTo: number) {
  return action("readNotices", async () => {
    needDb();
    const user = await requireUser();
    await rateLimit("account", user.id);
    const { error } = await serverDb().from("customer_notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null).lte("id", z.number().int().positive().parse(upTo));
    check(error, "read notifications");
  });
}

export async function cancelOrderAction(orderId: string, reason = "") {
  return action("cancelOrder", async () => {
    needDb();
    const user = await requireUser();
    await rateLimit("account", user.id);
    const id = uuid.parse(orderId);
    const done = must(await serverDb().rpc("cancel_my_order", { p_user: user.id, p_order: id, p_note: z.string().trim().max(300, "Keep the reason under 300 characters").parse(reason) }), "cancel order");
    if (!done) throw new UserError("This order can't be cancelled online any more. Please contact us.");
    updateTag(INVENTORY_TAG);
    after(() => notifyOrder(id, "cancelled"));
  });
}

/* ------------------------------ Account ------------------------------ */
/* These use the customer's own database access, so row level security applies as a second check. */

async function account() {
  const user = await requireUser();
  await rateLimit("account", user.id);
  return { user, db: await createClient() };
}

const check = (error: { message: string } | null, what: string) => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

export async function saveProfileAction(input: z.input<typeof profileSchema>) {
  return action("saveProfile", async () => {
    const v = profileSchema.parse(input);
    const { user, db } = await account();
    const { error } = await db.from("profiles").update({ full_name: v.fullName, phone: v.phone }).eq("id", user.id);
    check(error, "save profile");
  });
}

const toRow = (a: z.infer<typeof addressSchema>) => ({ full_name: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode });

export async function saveAddressAction(id: string | null, input: z.input<typeof savedAddressSchema>) {
  return action<Address[]>("saveAddress", async () => {
    const v = savedAddressSchema.parse(input);
    const { user, db } = await account();
    const row = { label: v.label, ...toRow(v) };
    if (id) {
      const { error } = await db.from("user_addresses").update(row).eq("id", uuid.parse(id)).eq("user_id", user.id);
      check(error, "save address");
    } else {
      const { count, error: e1 } = await db.from("user_addresses").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      check(e1, "count addresses");
      if ((count ?? 0) >= 20) throw new UserError("You can save up to 20 addresses. Delete one first.");
      const { error } = await db.from("user_addresses").insert({ user_id: user.id, ...row, is_default: count === 0 });
      check(error, "add address");
    }
    return myAddresses(user.id);
  });
}

export async function deleteAddressAction(id: string) {
  return action<Address[]>("deleteAddress", async () => {
    const { user, db } = await account();
    const { error } = await db.from("user_addresses").delete().eq("id", uuid.parse(id)).eq("user_id", user.id);
    check(error, "delete address");
    return myAddresses(user.id);
  });
}

export async function defaultAddressAction(id: string) {
  return action<Address[]>("defaultAddress", async () => {
    const { user, db } = await account();
    const { error } = await db.from("user_addresses").update({ is_default: true }).eq("id", uuid.parse(id)).eq("user_id", user.id);
    check(error, "default address");
    return myAddresses(user.id);
  });
}

export async function savePreferencesAction(input: NotificationPreferences) {
  return action("savePreferences", async () => {
    const v = z.object({ orderUpdates: z.boolean(), newDrops: z.boolean(), restockAlerts: z.boolean() }).parse(input);
    const { user, db } = await account();
    const { error } = await db.from("user_preferences").upsert({ user_id: user.id, order_updates: v.orderUpdates, new_drops: v.newDrops, restock_alerts: v.restockAlerts });
    check(error, "save preferences");
  });
}

/** Deletes the sign-in, profile, addresses and wishlist. Orders stay as sales records, no longer linked to an account. */
export async function deleteAccountAction(confirmEmail: string) {
  return action("deleteAccount", async () => {
    const user = await requireUser();
    await rateLimit("login", user.email);
    if (emailField.parse(confirmEmail) !== user.email) throw new UserError("Type your own email address to confirm.");
    if (isStaff(user.role)) throw new UserError("An administrator account can't be deleted here.");
    const db = serverDb();
    const { count, error } = await db.from("orders").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("status", ["pending", "confirmed", "processing", "shipped"]);
    check(error, "open orders");
    if (count) throw new UserError("You still have an open order. You can delete your account once it's delivered or cancelled.");
    const supabase = await createClient();
    const removed = await db.auth.admin.deleteUser(user.id);
    check(removed.error, "delete account");
    await supabase.auth.signOut({ scope: "local" });
  });
}

/* ------------------------------ Wishlist ------------------------------ */

/** Merges what was saved on this device into the account and returns the whole list. */
export async function syncWishlistAction(localIds: string[]) {
  return action<string[]>("syncWishlist", async () => {
    const ids = z.array(productId).max(200).parse(localIds);
    const { user, db } = await account();
    if (ids.length) {
      const { data: known, error } = await db.from("products").select("id").in("id", ids);
      check(error, "wishlist products");
      if (known?.length) check((await db.from("wishlist_items").upsert(known.map((p) => ({ user_id: user.id, product_id: p.id })), { onConflict: "user_id,product_id", ignoreDuplicates: true })).error, "merge wishlist");
    }
    const { data, error } = await db.from("wishlist_items").select("product_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
    check(error, "wishlist");
    return (data ?? []).map((r) => r.product_id as string);
  });
}

export async function setWishlistAction(id: string, on: boolean) {
  return action("setWishlist", async () => {
    const pid = productId.parse(id);
    const { user, db } = await account();
    const { error } = on
      ? await db.from("wishlist_items").upsert({ user_id: user.id, product_id: pid }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
      : await db.from("wishlist_items").delete().eq("user_id", user.id).eq("product_id", pid);
    check(error, "wishlist");
  });
}

export async function clearWishlistAction() {
  return action("clearWishlist", async () => {
    const { user, db } = await account();
    check((await db.from("wishlist_items").delete().eq("user_id", user.id)).error, "clear wishlist");
  });
}

/* ------------------------------ Reviews and messages ------------------------------ */

export async function submitReviewAction(input: z.input<typeof reviewSchema>) {
  return action("submitReview", async () => {
    const v = reviewSchema.parse(input);
    const user = await requireUser();
    await rateLimit("review", user.id);
    const { error } = await (await createClient()).from("product_reviews").insert({ product_id: v.productId, user_id: user.id, author_name: v.author, rating: v.rating, title: v.title, body: v.body, size: v.size });
    if (error?.code === "23505") throw new UserError("You've already reviewed this piece.");
    if (error?.code === "23503") throw new UserError("This piece is no longer in the store.");
    check(error, "review");
  });
}

export async function requestRestockAction(id: string) {
  return action("requestRestock", async () => {
    const pid = productId.parse(id);
    const { user, db } = await account();
    const { error } = await db.from("restock_requests").upsert({ user_id: user.id, product_id: pid }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
    check(error, "restock request");
  });
}

export async function subscribeAction(address: string) {
  return action("subscribe", async () => {
    needDb();
    const email = emailField.parse(address);
    await rateLimit("newsletter");
    const { error } = await serverDb().from("newsletter_subscribers").upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
    check(error, "newsletter");
  });
}
