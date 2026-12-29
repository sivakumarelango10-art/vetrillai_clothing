import { countOf } from "./format";

/** The most of one size a customer can order at once. The database enforces the same number. */
export const MAX_PER_ITEM = 10;

/** How many of a size can be bought: never more than there are. */
export const orderable = (available: number) => Math.min(MAX_PER_ITEM, Math.max(0, available));

/** Why the quantity can't go any higher. */
export const limitText = (available: number) => (available < MAX_PER_ITEM ? `Only ${countOf(available, "piece")} available.` : `You can order up to ${MAX_PER_ITEM} pieces at a time.`);
