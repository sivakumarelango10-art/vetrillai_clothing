"use client";

import { motion, useReducedMotion, type HTMLMotionProps, type Variants } from "motion/react";
import { cn } from "@/lib/utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

type RevealProps = HTMLMotionProps<"div"> & {
  delay?: number;
  y?: number;
  once?: boolean;
  amount?: number;
};

/** Fade + rise into view. */
export function Reveal({ children, delay = 0, y = 28, once = true, amount = 0.2, className, ...rest }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount }}
      transition={{ duration: 0.9, delay, ease: EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

const containerVariants: Variants = {
  hidden: {},
  show: (stagger: number = 0.08) => ({ transition: { staggerChildren: stagger, delayChildren: 0.05 } }),
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: 0.85, ease: EASE } },
};

/** Parent that staggers its <StaggerItem> children into view. */
export function Stagger({ children, className, stagger = 0.08, amount = 0.15, ...rest }: HTMLMotionProps<"div"> & { stagger?: number; amount?: number }) {
  return (
    <motion.div
      variants={containerVariants}
      custom={stagger}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div variants={itemVariants} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

/** CSS entrance delay for the .rise-in and .word-rise classes. */
export const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as React.CSSProperties;

/** Masked word-by-word headline reveal. With animateOnMount it is plain CSS, so it doesn't wait for the scripts. */
export function SplitText({
  text,
  className,
  wordClassName,
  delay: start = 0,
  stagger = 0.06,
  as: Tag = "span",
  animateOnMount = false,
}: {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  animateOnMount?: boolean;
}) {
  const words = text.split(" ");
  const mask = "inline-block overflow-hidden pb-[0.12em] align-bottom -mb-[0.12em]";
  const word = (w: string, i: number) => `${w}${i < words.length - 1 ? "\u00a0" : ""}`;
  // Screen readers get the sentence once, instead of word by word.
  const spoken = <span className="sr-only">{text}</span>;

  if (animateOnMount) {
    return (
      <Tag className={cn("relative block", className)}>
        {spoken}
        {words.map((w, i) => (
          <span key={`${w}-${i}`} aria-hidden className={mask}>
            <span className={cn("word-rise inline-block", wordClassName)} style={delay(start + i * stagger)}>
              {word(w, i)}
            </span>
          </span>
        ))}
      </Tag>
    );
  }

  const MotionTag = motion[Tag];
  return (
    <MotionTag className={cn("relative block", className)} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.4 }} transition={{ staggerChildren: stagger, delayChildren: start }}>
      {spoken}
      {words.map((w, i) => (
        <span key={`${w}-${i}`} aria-hidden className={mask}>
          <motion.span
            className={cn("inline-block will-change-transform", wordClassName)}
            variants={{ hidden: { y: "110%", rotate: 4 }, show: { y: "0%", rotate: 0, transition: { duration: 1.05, ease: EASE } } }}
          >
            {word(w, i)}
          </motion.span>
        </span>
      ))}
    </MotionTag>
  );
}
