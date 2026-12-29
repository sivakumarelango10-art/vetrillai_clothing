import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Links to other websites (WhatsApp, Instagram) open next to the store, so nobody loses their place in it. */
export const newTab = (href: string) => (/^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {});
