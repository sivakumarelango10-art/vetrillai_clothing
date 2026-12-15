"use client";

import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);

  const go = useCallback(
    (n: number) => {
      setDir(n > index ? 1 : -1);
      setIndex((n + images.length) % images.length);
    },
    [index, images.length],
  );

  useEffect(() => {
    if (!lightbox) return;
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", fn);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", fn);
    };
  }, [lightbox, go, index]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60) go(index + 1);
    else if (info.offset.x > 60) go(index - 1);
  };

  const current = images[index];

  return (
    <div className="lg:grid lg:grid-cols-[84px_1fr] lg:gap-5">
      {/* thumbnails (desktop) */}
      <div className="no-scrollbar hidden max-h-[calc(100vh-var(--header-h)-4rem)] flex-col gap-3 overflow-y-auto lg:flex" role="tablist" aria-label="Product images">
        {images.map((img, i) => (
          <button
            key={img.src}
            role="tab"
            aria-selected={i === index}
            aria-label={`View image ${i + 1}`}
            onClick={() => go(i)}
            className={cn("relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-sand transition-all duration-500", i === index ? "opacity-100 ring-1 ring-ink ring-offset-2 ring-offset-ivory" : "opacity-55 hover:opacity-100")}
          >
            <Image src={img.src} alt="" fill sizes="84px" className="object-cover" />
          </button>
        ))}
      </div>

      {/* main stage */}
      <div className="relative">
        <div
          className="relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-sand"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
          onClick={() => setLightbox(true)}
          data-cursor="Zoom"
        >
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={current.src}
              custom={dir}
              className="absolute inset-0"
              initial={{ x: `${dir * 100}%`, opacity: 0.4 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: `${dir * -30}%`, opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.25}
              onDragEnd={onDragEnd}
            >
              <Image
                src={current.src}
                alt={current.alt}
                fill
                priority={index === 0}
                sizes="(min-width:1024px) 50vw, 100vw"
                className="pointer-events-none object-cover transition-transform duration-300 ease-out select-none"
                style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                draggable={false}
              />
            </motion.div>
          </AnimatePresence>

          <span className="pointer-events-none absolute top-4 right-4 hidden size-10 items-center justify-center rounded-full bg-ivory/85 backdrop-blur md:flex">
            <Expand className="size-4" />
          </span>
        </div>

        {/* arrows */}
        <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
          <button onClick={() => go(index - 1)} aria-label="Previous image" className="pointer-events-auto inline-flex size-10 items-center justify-center rounded-full bg-ivory/85 backdrop-blur transition-transform hover:scale-105">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={() => go(index + 1)} aria-label="Next image" className="pointer-events-auto inline-flex size-10 items-center justify-center rounded-full bg-ivory/85 backdrop-blur transition-transform hover:scale-105">
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* mobile dots + counter */}
        <div className="mt-4 flex items-center justify-between lg:hidden">
          <div className="flex gap-1.5">
            {images.map((img, i) => (
              <button key={img.src} onClick={() => go(i)} aria-label={`Image ${i + 1}`} className={cn("h-[3px] transition-all duration-500", i === index ? "w-8 bg-ink" : "w-4 bg-ink/20")} />
            ))}
          </div>
          <span className="text-xs text-taupe tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
          </span>
        </div>
      </div>

      {/* lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${name} image viewer`}
            className="fixed inset-0 z-[90] flex flex-col bg-ink/95 text-ivory backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="flex items-center justify-between p-4 sm:p-6">
              <span className="eyebrow text-ivory/70">
                {index + 1} / {images.length}
              </span>
              <button onClick={() => setLightbox(false)} aria-label="Close viewer" className="inline-flex size-11 items-center justify-center rounded-full bg-ivory/10 transition-transform hover:rotate-90">
                <X className="size-5" />
              </button>
            </div>
            <div className="relative flex-1">
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.div
                  key={current.src}
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: 0.94, x: dir * 60 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, x: dir * -60 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  onDragEnd={onDragEnd}
                >
                  <Image src={current.src} alt={current.alt} fill sizes="100vw" className="pointer-events-none object-contain" draggable={false} />
                </motion.div>
              </AnimatePresence>
              <button onClick={() => go(index - 1)} aria-label="Previous image" className="absolute top-1/2 left-3 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 hover:bg-ivory/20">
                <ChevronLeft className="size-5" />
              </button>
              <button onClick={() => go(index + 1)} aria-label="Next image" className="absolute top-1/2 right-3 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/10 hover:bg-ivory/20">
                <ChevronRight className="size-5" />
              </button>
            </div>
            <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto p-4">
              {images.map((img, i) => (
                <button key={img.src} onClick={() => go(i)} aria-label={`Image ${i + 1}`} className={cn("relative h-16 w-12 shrink-0 overflow-hidden transition-opacity", i === index ? "opacity-100 ring-1 ring-ivory" : "opacity-40")}>
                  <Image src={img.src} alt="" fill sizes="48px" className="object-cover" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
