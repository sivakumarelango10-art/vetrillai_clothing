"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEscape, useFocusTrap, useLockScroll } from "@/hooks/use-overlay";
import { blurProps } from "@/lib/images";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types";

/*
 * Performance notes
 * - Every slide stays mounted once requested: switching never remounts an <Image>,
 *   so an already-loaded photo appears instantly (opacity swap, 200ms).
 * - Only the active image and its neighbours are requested up front; the rest load
 *   when they become a neighbour. The first image is preloaded with a high fetch priority.
 * - Mobile uses native scroll-snap swiping (no JS animation on the main thread).
 * - Hover zoom loads a single 1200px variant on first hover instead of upscaling the 640px one.
 */

const STAGE_SIZES = "(min-width: 1280px) 46vw, (min-width: 1024px) 52vw, 100vw";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [wanted, setWanted] = useState<Set<number>>(() => new Set([0, 1, images.length - 1]));
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [zoomReady, setZoomReady] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const count = images.length;

  const want = useCallback(
    (k: number) =>
      setWanted((w) => {
        const add = [k, (k + 1) % count, (k - 1 + count) % count].filter((n) => !w.has(n));
        return add.length ? new Set([...w, ...add]) : w;
      }),
    [count],
  );

  /** Jump to an image. Thumbnails/arrows jump instantly; dots on touch scroll smoothly. */
  const go = useCallback(
    (n: number, behavior: ScrollBehavior = "instant") => {
      const next = (n + count) % count;
      setIndex(next);
      want(next);
      const el = trackRef.current;
      if (el) el.scrollTo({ left: next * el.clientWidth, behavior });
    },
    [count, want],
  );

  // Keep the index in sync when the user swipes the track natively.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const k = Math.round(el.scrollLeft / el.clientWidth);
        if (k >= 0 && k < count) {
          setIndex(k);
          want(k);
        }
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [count, want]);

  return (
    <div className="lg:grid lg:grid-cols-[76px_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[88px_minmax(0,1fr)]">
      {/* Thumbnails — desktop */}
      <div className="no-scrollbar hidden max-h-[calc(100dvh-var(--header-h)-3rem)] flex-col gap-2.5 overflow-y-auto lg:flex" role="tablist" aria-label="Product images">
        {images.map((img, i) => (
          <button
            key={img.src}
            role="tab"
            aria-selected={i === index}
            aria-label={`Show image ${i + 1} of ${count}`}
            onClick={() => go(i)}
            onMouseEnter={() => want(i)}
            onFocus={() => want(i)}
            className={cn("relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-sand transition-opacity duration-200", i === index ? "opacity-100 ring-1 ring-ink ring-offset-2 ring-offset-ivory" : "opacity-60 hover:opacity-100")}
          >
            <Image src={img.src} alt="" fill sizes="96px" className="object-cover" {...blurProps(img.src)} />
          </button>
        ))}
      </div>

      <div className="relative min-w-0">
        <div
          className="group/stage relative -mx-4 min-[375px]:-mx-5 sm:mx-0"
          onMouseEnter={() => setZoomReady(true)}
          onMouseMove={(e) => {
            if (window.innerWidth < 1024) return;
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
        >
          {/* One swipeable track for every breakpoint: native scroll-snap, no remounts. */}
          <div ref={trackRef} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain lg:cursor-zoom-in" aria-roledescription="carousel" aria-label={`${name} images`} data-cursor="Zoom">
            {images.map((img, i) => {
              const ph = blurProps(img.src).blurDataURL;
              return (
                <button
                  key={img.src}
                  type="button"
                  onClick={() => setLightbox(true)}
                  className="relative aspect-[3/4] w-full shrink-0 snap-center snap-always bg-sand bg-cover bg-center"
                  style={ph ? { backgroundImage: `url("${ph}")` } : undefined}
                  aria-label={`Open image ${i + 1} of ${count} full screen`}
                  aria-hidden={i !== index}
                  tabIndex={i === index ? 0 : -1}
                >
                  {wanted.has(i) && <Image src={img.src} alt={img.alt} fill preload={i === 0} fetchPriority={i === 0 ? "high" : undefined} sizes={STAGE_SIZES} className="object-cover" {...blurProps(img.src)} />}
                </button>
              );
            })}
          </div>

          {zoomReady && (
            <div className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block" aria-hidden>
              <Image
                key={`zoom-${images[index].src}`}
                src={images[index].src}
                alt=""
                fill
                sizes="1200px"
                quality={85}
                className={cn("object-cover transition-opacity duration-150", zoom ? "opacity-100" : "opacity-0")}
                style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              />
            </div>
          )}

          <span className="pointer-events-none absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-ivory/85 backdrop-blur sm:top-4 sm:right-4">
            <Expand className="size-4" />
          </span>
          <div className="pointer-events-none absolute inset-x-3 top-1/2 hidden -translate-y-1/2 justify-between sm:flex sm:inset-x-4">
            <button onClick={() => go(index - 1)} aria-label="Previous image" className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full bg-ivory/90 shadow-sm backdrop-blur transition-transform hover:scale-105">
              <ChevronLeft className="size-4" />
            </button>
            <button onClick={() => go(index + 1)} aria-label="Next image" className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full bg-ivory/90 shadow-sm backdrop-blur transition-transform hover:scale-105">
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        {/* Progress — phones and tablets */}
        <div className="mt-3 flex items-center justify-between lg:hidden">
          <div className="flex" role="tablist" aria-label="Choose image">
            {images.map((img, i) => (
              <button key={img.src} role="tab" aria-selected={i === index} onClick={() => go(i, "smooth")} aria-label={`Image ${i + 1}`} className="flex h-11 min-w-11 items-center justify-center">
                <span className={cn("block h-[3px] rounded-full transition-all duration-300", i === index ? "w-7 bg-ink" : "w-3.5 bg-ink/20")} />
              </button>
            ))}
          </div>
          <span className="text-[12px] font-medium text-taupe tabular-nums" aria-live="polite">
            {index + 1} / {count}
          </span>
        </div>
      </div>

      <Lightbox open={lightbox} onClose={() => setLightbox(false)} images={images} index={index} go={go} name={name} />
    </div>
  );
}

function Lightbox({ open, onClose, images, index, go, name }: { open: boolean; onClose: () => void; images: ProductImage[]; index: number; go: (n: number) => void; name: string }) {
  useLockScroll(open);
  useEscape(open, onClose);
  const trapRef = useFocusTrap<HTMLDivElement>(open);
  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, go, index]);
  const current = images[index];
  return (
    <AnimatePresence>
      {open && (
        <motion.div ref={trapRef} role="dialog" aria-modal="true" aria-label={`${name} image viewer`} className="fixed inset-0 z-[90] flex flex-col bg-ink/95 text-ivory" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <div className="flex items-center justify-between p-3 sm:p-5">
            <span className="px-2 text-[13px] text-ivory/70 tabular-nums">
              {index + 1} / {images.length}
            </span>
            <button onClick={onClose} aria-label="Close viewer" className="inline-flex size-11 items-center justify-center rounded-full bg-ivory/10 hover:bg-ivory/20">
              <X className="size-5" />
            </button>
          </div>
          <motion.div
            className="relative flex-1 touch-pan-y"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(index + 1);
              else if (info.offset.x > 60) go(index - 1);
            }}
          >
            {images.map((img, i) =>
              Math.abs(i - index) <= 1 || i === index ? (
                <Image key={img.src} src={img.src} alt={i === index ? img.alt : ""} aria-hidden={i !== index} fill sizes="100vw" quality={85} draggable={false} className={cn("pointer-events-none object-contain transition-opacity duration-200", i === index ? "opacity-100" : "opacity-0")} {...blurProps(img.src)} />
              ) : null,
            )}
            <button onClick={() => go(index - 1)} aria-label="Previous image" className="absolute top-1/2 left-2 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 hover:bg-ivory/20 sm:left-4">
              <ChevronLeft className="size-5" />
            </button>
            <button onClick={() => go(index + 1)} aria-label="Next image" className="absolute top-1/2 right-2 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 hover:bg-ivory/20 sm:right-4">
              <ChevronRight className="size-5" />
            </button>
          </motion.div>
          <p className="sr-only" aria-live="polite">{current.alt}</p>
          <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {images.map((img, i) => (
              <button key={img.src} onClick={() => go(i)} aria-label={`Image ${i + 1}`} className={cn("relative h-16 w-12 shrink-0 overflow-hidden transition-opacity", i === index ? "opacity-100 ring-1 ring-ivory" : "opacity-45 hover:opacity-80")}>
                <Image src={img.src} alt="" fill sizes="48px" className="object-cover" />
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
