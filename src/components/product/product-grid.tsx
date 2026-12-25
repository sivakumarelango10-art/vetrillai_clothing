"use client";

import { motion } from "motion/react";
import { useTheme } from "@/cms/client/site-context";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import { ProductCard } from "./product-card";

/** Column counts default to Design settings › Layout. */
export function ProductGrid({ products, className, columns: columnsProp, priorityCount = 0 }: { products: Product[]; className?: string; columns?: 3 | 4; priorityCount?: number }) {
  const layout = useTheme().layout;
  const columns = columnsProp ?? layout.gridColumnsDesktop;
  return (
    <div className={cn("grid gap-x-3 gap-y-10 sm:grid-cols-2 sm:gap-x-5 md:grid-cols-3", layout.gridColumnsMobile === 1 ? "grid-cols-1" : "grid-cols-2", columns === 4 && "xl:grid-cols-4", className)}>
      {products.map((p, i) => (
        <motion.div
          key={p.id}
          layout
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.85, delay: (i % columns) * 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <ProductCard product={p} priority={i < priorityCount} />
        </motion.div>
      ))}
    </div>
  );
}
