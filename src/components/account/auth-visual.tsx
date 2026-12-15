"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { SITE } from "@/constants/site";

const FRAMES = [
  "/assets/products/noir-kalamkari-set/noir-kalamkari-set-01.webp",
  "/assets/products/rose-madras-linen-coord/rose-madras-linen-coord-02.webp",
  "/assets/products/midnight-madras-maxi/midnight-madras-maxi-04.webp",
];

export function AuthVisual() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % FRAMES.length), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative hidden overflow-hidden bg-ink lg:block">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={FRAMES[i]} className="absolute inset-0" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ opacity: { duration: 1.2 }, scale: { duration: 6, ease: "easeOut" } }}>
          <Image src={FRAMES[i]} alt="" fill priority sizes="50vw" className="object-cover" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-ink/30" />
      <div className="absolute inset-x-0 top-0 p-10">
        <Image src={SITE.logo.wordmarkLight} alt={SITE.name} width={856} height={200} className="h-12 w-auto" />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-10 text-ivory">
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1 }} className="max-w-md font-display text-5xl leading-[1.05]">
          Welcome to the <span className="italic text-beige">Vetrillai</span> circle.
        </motion.p>
        <p className="mt-4 max-w-sm text-sm text-ivory/70">Track orders, save your favourites and get early access to every new batch.</p>
      </div>
    </div>
  );
}
