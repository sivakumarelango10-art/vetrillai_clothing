"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { SITE } from "@/constants/site";
import { useMediaQuery } from "@/hooks/use-media-query";

const FRAMES = [
  { src: "/assets/products/ivory-raw-silk-set/ivory-raw-silk-set-01.webp", label: "Ivory Raw Silk Set" },
  { src: "/assets/products/noir-kalamkari-set/noir-kalamkari-set-01.webp", label: "Noir Kalamkari Set" },
  { src: "/assets/products/rose-madras-linen-coord/rose-madras-linen-coord-02.webp", label: "Rose Madras Co-ord" },
];

/** Editorial panel shown beside the auth forms on large screens. */
export function AuthVisual() {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  // Only mount photography on large screens, so phones never download a hidden image.
  const desktop = useMediaQuery("(min-width: 1024px)");
  useEffect(() => {
    if (reduce || !desktop) return;
    const t = setInterval(() => setI((v) => (v + 1) % FRAMES.length), 5500);
    return () => clearInterval(t);
  }, [reduce, desktop]);
  return (
    <aside aria-hidden className="relative hidden overflow-hidden bg-ink lg:block">
      <AnimatePresence initial={false}>
        {desktop && (
        <motion.div key={FRAMES[i].src} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }}>
          <Image src={FRAMES[i].src} alt="" fill priority={i === 0} sizes="52vw" className="object-cover object-[50%_25%]" />
        </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-ink/25" />
      <div className="absolute inset-x-0 top-0 p-10">
        {desktop && <Image src={SITE.logo.wordmarkLight} alt="" width={856} height={200} className="h-11 w-auto" />}
      </div>
      <div className="absolute inset-x-0 bottom-0 p-10 text-ivory xl:p-14">
        <p className="eyebrow text-beige">Members&apos; circle</p>
        <p className="mt-4 max-w-md font-display text-5xl leading-[1.04] font-medium">
          Early access to every <span className="italic">small batch.</span>
        </p>
        <ul className="mt-6 space-y-1.5 text-[14px] text-ivory/75">
          <li>— Track orders and deliveries</li>
          <li>— Save your wishlist across devices</li>
          <li>— Faster checkout with saved addresses</li>
        </ul>
        <div className="mt-8 flex gap-1.5">
          {FRAMES.map((f, k) => (
            <span key={f.src} className={`h-[2px] transition-all duration-700 ${k === i ? "w-10 bg-ivory" : "w-5 bg-ivory/35"}`} />
          ))}
        </div>
      </div>
    </aside>
  );
}
