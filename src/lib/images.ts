import { PLACEHOLDERS } from "@/data/image-placeholders";

/** Blur-up props for next/image when a generated placeholder exists for `src`. */
export function blurProps(src: string): { placeholder?: "blur"; blurDataURL?: string } {
  const data = PLACEHOLDERS[src];
  return data ? { placeholder: "blur", blurDataURL: data } : {};
}
