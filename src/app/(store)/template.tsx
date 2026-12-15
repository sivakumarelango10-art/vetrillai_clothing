"use client";

import { motion } from "motion/react";

/* Route-level entrance. Only opacity + translate (no filter) so fixed-position
   children such as drawers and sticky bars keep the viewport as their containing block. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}
