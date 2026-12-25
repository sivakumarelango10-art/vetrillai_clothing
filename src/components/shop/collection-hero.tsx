"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArtDirectedImage } from "../shared/art-directed-image";
import { useRef } from "react";
import type { Collection } from "@/types";
import { EASE, SplitText } from "../motion/reveal";

export function CollectionHero({ collection, count }: { collection: Collection; count: number }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.2]);
  return (
    <section ref={ref} className="relative h-[78svh] min-h-[520px] overflow-hidden bg-ink text-ivory md:h-[72svh]">
      <motion.div className="absolute inset-0" style={reduce ? undefined : { y }} initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: 2.2, ease: EASE }}>
        {(collection.portrait || collection.banner || collection.image) && <ArtDirectedImage mobile={collection.portrait || collection.banner || collection.image} desktop={collection.banner || collection.portrait || collection.image} alt={collection.name} priority />}
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/10" />
      <motion.div style={reduce ? undefined : { opacity }} className="container-luxe relative flex h-full flex-col justify-end pb-14">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="eyebrow text-beige">
          Collection · {count} pieces
        </motion.p>
        <SplitText as="h1" text={collection.name} animateOnMount delay={0.35} className="display-xl mt-4" />
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.9, ease: EASE }} className="mt-5 max-w-lg text-[15px] leading-relaxed text-ivory/80">
          {collection.description}
        </motion.p>
      </motion.div>
    </section>
  );
}
