"use client";

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { EASE } from "./reveal";

/** Image that wipes open (clip-path) and settles from a slight zoom, with optional scroll parallax. */
export function RevealImage({
  className,
  imgClassName,
  parallax = 0,
  delay = 0,
  direction = "up",
  ...img
}: ImageProps & { className?: string; imgClassName?: string; parallax?: number; delay?: number; direction?: "up" | "left" | "right" }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${parallax}%`, `${parallax}%`]);
  const clipFrom = direction === "left" ? "inset(0 100% 0 0)" : direction === "right" ? "inset(0 0 0 100%)" : "inset(100% 0 0 0)";
  // The in-view observer sits on an unclipped wrapper: a clip-path on the observed
  // element itself stops IntersectionObserver from ever reporting it as visible.
  return (
    <motion.div ref={ref} className={cn("relative", className)} initial={reduce ? "show" : "hidden"} whileInView="show" viewport={{ once: true, amount: 0.2 }}>
      <motion.div
        className="absolute inset-0 overflow-hidden bg-sand"
        variants={{ hidden: { clipPath: clipFrom }, show: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 1.3, delay, ease: EASE } } }}
      >
        <motion.div
          className="absolute inset-[-8%]"
          style={parallax && !reduce ? { y } : undefined}
          variants={{ hidden: { scale: 1.18 }, show: { scale: 1, transition: { duration: 1.8, delay, ease: EASE } } }}
        >
          <Image {...img} alt={img.alt} className={cn("object-cover", imgClassName)} fill={img.fill ?? true} />
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** Simple scroll-linked vertical drift. */
export function Parallax({ children, speed = 60, className }: { children: React.ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [speed, -speed]);
  return (
    <motion.div ref={ref} style={reduce ? undefined : { y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Element that leans toward the pointer. */
export function Magnetic({ children, strength = 0.35, className }: { children: React.ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(0, { stiffness: 220, damping: 18, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 18, mass: 0.4 });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={cn("inline-block", className)}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Number that counts up when scrolled into view. */
export function Counter({ value, prefix = "", suffix = "", duration = 1.8, format, kilo = false }: { value: number; prefix?: string; suffix?: string; duration?: number; format?: (n: number) => string; kilo?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, { duration, ease: EASE, onUpdate: (v) => setDisplay(v) });
    return () => controls.stop();
  }, [inView, value, duration]);
  const shown = format ? format(display) : kilo ? `${(display / 1000).toFixed(1)}k` : Math.round(display).toLocaleString("en-IN");
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {shown}
      {suffix}
    </span>
  );
}

/** Infinite horizontal ticker. */
export function Marquee({ children, duration = 40, reverse = false, className }: { children: React.ReactNode; duration?: number; reverse?: boolean; className?: string }) {
  return (
    <div className={cn("flex overflow-hidden", className)}>
      <div
        className="flex shrink-0 animate-marquee items-center hover:[animation-play-state:paused]"
        style={{ ["--marquee-duration" as string]: `${duration}s`, animationDirection: reverse ? "reverse" : "normal" }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Thin olive bar tracking page scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-olive" style={{ scaleX }} />;
}

/** Soft cursor follower for fine pointers. Grows over elements with [data-cursor]. */
export function CustomCursor() {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.3 });
  const sy = useSpring(y, { stiffness: 500, damping: 40, mass: 0.3 });
  const [label, setLabel] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    const update = () => setEnabled(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cursor]");
      setLabel(el ? el.dataset.cursor || "" : null);
    };
    const leave = () => setVisible(false);
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [enabled, x, y]);

  if (!enabled) return null;
  const active = label !== null;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-[80] flex items-center justify-center rounded-full mix-blend-difference"
      style={{ x: sx, y: sy, translateX: "-50%", translateY: "-50%" }}
      animate={{ width: active ? 88 : 10, height: active ? 88 : 10, opacity: visible ? 1 : 0, backgroundColor: active ? "rgba(247,243,236,1)" : "rgba(247,243,236,1)" }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
    >
      <motion.span
        className="eyebrow text-[11px] text-ink"
        animate={{ opacity: active && label ? 1 : 0, scale: active ? 1 : 0.6 }}
      >
        {label}
      </motion.span>
    </motion.div>
  );
}
