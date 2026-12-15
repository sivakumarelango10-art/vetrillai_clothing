"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { SITE } from "@/constants/site";

export function NotFoundArt() {
  return (
    <div className="relative flex items-center justify-center">
      <motion.p initial={{ opacity: 0, letterSpacing: "0.4em" }} animate={{ opacity: 1, letterSpacing: "0em" }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} className="font-display text-[34vw] leading-none text-ink/[0.06] select-none sm:text-[16rem]">
        404
      </motion.p>
      <motion.div className="absolute size-28 sm:size-36" initial={{ y: -80, rotate: -30, opacity: 0 }} animate={{ y: [0, -12, 0], rotate: [-6, 6, -6], opacity: 1 }} transition={{ y: { duration: 5, repeat: Infinity, ease: "easeInOut" }, rotate: { duration: 7, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 1 } }}>
        <Image src={SITE.logo.leaf} alt="" fill sizes="144px" className="rounded-full object-cover mix-blend-multiply" />
      </motion.div>
    </div>
  );
}
