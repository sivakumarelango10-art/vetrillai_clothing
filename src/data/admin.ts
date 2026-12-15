import type { Address, Customer, Order, OrderStatus } from "@/types";
import { products } from "./products";

/* Mock operational data for the customer account and admin dashboard. */

export const demoAddresses: Address[] = [
  { id: "addr-1", label: "Home", fullName: "Aishwarya Raman", phone: "98400 12345", line1: "12, Lotus Street", line2: "Anna Nagar West", city: "Chennai", state: "Tamil Nadu", pincode: "600040", isDefault: true },
  { id: "addr-2", label: "Office", fullName: "Aishwarya Raman", phone: "98400 12345", line1: "4th Floor, Tidel Park", line2: "Rajiv Gandhi Salai", city: "Chennai", state: "Tamil Nadu", pincode: "600113", isDefault: false },
];

const NAMES = [
  ["Aishwarya Raman", "Chennai"], ["Kavya Menon", "Kochi"], ["Shruti Iyer", "Bengaluru"], ["Pooja Natarajan", "Coimbatore"],
  ["Revathi Suresh", "Madurai"], ["Sneha Pillai", "Trivandrum"], ["Janani Prakash", "Salem"], ["Ishita Rao", "Hyderabad"],
  ["Gayathri Balaji", "Trichy"], ["Monica Fernandes", "Pondicherry"], ["Deepa Krishnan", "Erode"], ["Varsha Anand", "Vellore"],
];

export const customers: Customer[] = NAMES.map(([name, city], i) => ({
  id: `cus-${100 + i}`,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: `98${String(41000000 + i * 7919).slice(0, 8)}`,
  city,
  orders: ((i * 7) % 9) + 1,
  totalSpent: (((i * 7) % 9) + 1) * (2100 + i * 137),
  joinedAt: new Date(2026, i % 12, 3 + i).toISOString(),
  status: i % 5 === 4 ? "inactive" : "active",
}));

const STATUSES: OrderStatus[] = ["delivered", "shipped", "confirmed", "out_for_delivery", "packed", "pending", "delivered", "cancelled", "delivered", "shipped", "confirmed", "delivered", "pending", "packed"];

const TIMELINE_STEPS: OrderStatus[] = ["confirmed", "packed", "shipped", "out_for_delivery", "delivered"];

export const orders: Order[] = STATUSES.map((status, i) => {
  const c = customers[i % customers.length];
  const p1 = products[i % products.length];
  const p2 = products[(i + 3) % products.length];
  const items = [
    { productId: p1.id, name: p1.name, image: p1.images[0].src, size: p1.sizes[1] ?? p1.sizes[0], color: p1.colors[0].name, quantity: 1, price: p1.salePrice ?? p1.price },
    ...(i % 3 === 0 ? [{ productId: p2.id, name: p2.name, image: p2.images[0].src, size: p2.sizes[0], color: p2.colors[0].name, quantity: 1, price: p2.salePrice ?? p2.price }] : []),
  ];
  const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const discount = i % 4 === 0 ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal >= 1999 ? 0 : 99;
  const date = new Date(2026, 11, 14 - i, 10 + (i % 8), 12);
  const reached = status === "cancelled" || status === "pending" ? 0 : TIMELINE_STEPS.indexOf(status) + 1;
  return {
    id: `ord-${2400 + i}`,
    number: `VT${24180 + i}`,
    customerId: c.id,
    customerName: c.name,
    customerEmail: c.email,
    date: date.toISOString(),
    status,
    paymentStatus: status === "cancelled" ? "refunded" : status === "pending" ? "pending" : "paid",
    paymentMethod: i % 3 === 0 ? "UPI" : i % 3 === 1 ? "Card" : "Cash on Delivery",
    items,
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
    address: { ...demoAddresses[0], fullName: c.name, city: c.city },
    timeline: TIMELINE_STEPS.slice(0, reached).map((s, k) => ({
      status: s,
      date: new Date(date.getTime() + k * 2.5 * 86400000).toISOString(),
      note:
        s === "confirmed" ? "Order confirmed and sent to our studio" :
        s === "packed" ? "Quality checked, pressed and packed" :
        s === "shipped" ? "Handed to courier partner" :
        s === "out_for_delivery" ? "Out for delivery in your city" : "Delivered — enjoy wearing your story",
    })),
  };
});

export const revenueByMonth = [
  { month: "Jul", revenue: 182000, orders: 74 },
  { month: "Aug", revenue: 214500, orders: 88 },
  { month: "Sep", revenue: 238900, orders: 97 },
  { month: "Oct", revenue: 312400, orders: 126 },
  { month: "Nov", revenue: 356800, orders: 141 },
  { month: "Dec", revenue: 289300, orders: 112 },
];

export const trafficSources = [
  { source: "Instagram", share: 62 },
  { source: "WhatsApp", share: 17 },
  { source: "Direct", share: 12 },
  { source: "Google", share: 9 },
];
