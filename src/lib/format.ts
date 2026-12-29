const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function formatPrice(value: number) {
  return inr.format(value);
}

/** The store's clock. The server runs on UTC: without this it would show another day than the visitor's browser. */
const ZONE = "Asia/Kolkata";
const OFFSET = "+05:30";

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: ZONE }).format(new Date(iso));
}

export function formatDateTime(iso: string) {
  return iso ? formatDate(iso, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}

/** "2026-12-05T01:00", for a date and time field. Empty when there is no valid date. */
export function storeTime(iso: string) {
  const at = Date.parse(iso);
  return Number.isNaN(at) ? "" : new Date(at + 5.5 * 3600_000).toISOString().slice(0, 16);
}
export const fromStoreTime = (local: string) => (local ? new Date(`${local}${OFFSET}`).toISOString() : "");

/** The calendar day in the store, "2026-12-05". */
export const storeDay = (iso = new Date().toISOString()) => storeTime(iso).slice(0, 10);

export function discountPercent(price: number, salePrice?: number) {
  if (!salePrice || salePrice >= price) return 0;
  return Math.round(((price - salePrice) / price) * 100);
}

/** "1 review", "2 reviews". */
export function countOf(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
}

export function compactNumber(n: number) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
