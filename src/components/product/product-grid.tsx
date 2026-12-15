"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import { ProductCard } from "./product-card";

export function ProductGrid({ products, className, columns = 4, priorityCount = 0 }: { products: Product[]; className?: string; columns?: 3 | 4; priorityCount?: number }) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3", columns === 4 && "xl:grid-cols-4", className)}>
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
