"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArtDirectedImage } from "../shared/art-directed-image";
import { useRef } from "react";
import type { Collection } from "@/types";
import { SplitText, delay } from "../motion/reveal";

export function CollectionHero({ collection, count }: { collection: Collection; count: number }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.2]);
  return (
    <section ref={ref} className="relative h-[78svh] min-h-[520px] overflow-hidden bg-ink text-ivory md:h-[72svh]">
      <motion.div className="absolute inset-0" style={reduce ? undefined : { y }}>
        <div className="settle absolute inset-0">{(collection.portrait || collection.banner || collection.image) && <ArtDirectedImage mobile={collection.portrait || collection.banner || collection.image} desktop={collection.banner || collection.portrait || collection.image} alt={collection.name} priority />}</div>
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/10" />
      <motion.div style={reduce ? undefined : { opacity }} className="container-luxe relative flex h-full flex-col justify-end pb-14">
        <p className="eyebrow rise-in text-beige" style={delay(0.15)}>
          Collection · {count} {count === 1 ? "piece" : "pieces"}
        </p>
        <SplitText as="h1" text={collection.name} animateOnMount delay={0.2} className="display-xl mt-4" />
        <p className="rise-in mt-5 max-w-lg text-[15px] leading-relaxed text-ivory/80" style={delay(0.45)}>
          {collection.description}
        </p>
      </motion.div>
    </section>
  );
}
