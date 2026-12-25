"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { colorFamiliesIn, filterAndSortProducts, priceBounds } from "@/cms/catalog";
import { useCatalog, useTheme } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { useEscape, useFocusTrap, useLockScroll } from "@/hooks/use-overlay";
import { cn } from "@/lib/utils";
import type { CategorySlug, Product, ProductFilters, Size, SortOption } from "@/types";
import { EASE } from "../motion/reveal";
import { ProductCard, ProductCardSkeleton } from "../product/product-card";
import { LuxeButton } from "../shared/luxe-button";
import { ToggleSwitch } from "../shared/toggle-switch";

const SIZES: Size[] = ["XS", "S", "M", "L", "XL", "XXL"];
const SORTS: { value: SortOption; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];
const PAGE = 8;

function parse(sp: URLSearchParams, PRICE_BOUNDS: [number, number]): ProductFilters {
  const list = (k: string) => (sp.get(k) ? sp.get(k)!.split(",").filter(Boolean) : []);
  const min = Number(sp.get("min") ?? PRICE_BOUNDS[0]);
  const max = Number(sp.get("max") ?? PRICE_BOUNDS[1]);
  return {
    query: sp.get("q") ?? "",
    categories: list("category"),
    sizes: list("size") as Size[],
    colors: list("color"),
    priceRange: [Number.isFinite(min) ? min : PRICE_BOUNDS[0], Number.isFinite(max) ? max : PRICE_BOUNDS[1]],
    availability: sp.get("availability") === "in_stock" ? "in_stock" : "all",
    sort: (SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort") : "featured") as SortOption,
  };
}

function serialize(f: ProductFilters, PRICE_BOUNDS: [number, number]) {
  const sp = new URLSearchParams();
  if (f.query) sp.set("q", f.query);
  if (f.categories.length) sp.set("category", f.categories.join(","));
  if (f.sizes.length) sp.set("size", f.sizes.join(","));
  if (f.colors.length) sp.set("color", f.colors.join(","));
  if (f.priceRange[0] !== PRICE_BOUNDS[0]) sp.set("min", String(f.priceRange[0]));
  if (f.priceRange[1] !== PRICE_BOUNDS[1]) sp.set("max", String(f.priceRange[1]));
  if (f.availability === "in_stock") sp.set("availability", "in_stock");
  if (f.sort !== "featured") sp.set("sort", f.sort);
  return sp.toString();
}

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

function FilterGroup({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ink/10 py-5">
      <button className="flex min-h-11 w-full items-center justify-between" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="eyebrow">{title}</span>
        <ChevronDown className={cn("size-4 text-taupe transition-transform duration-500", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="overflow-hidden">
            <div className="pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PriceFilter({ value, onCommit, bounds: PRICE_BOUNDS }: { value: [number, number]; onCommit: (v: [number, number]) => void; bounds: [number, number] }) {
  const [price, setPrice] = useState<[number, number]>(value);
  return (
    <>
      <Slider
        min={PRICE_BOUNDS[0]}
        max={PRICE_BOUNDS[1]}
        step={100}
        value={price}
        onValueChange={(v) => setPrice(v as [number, number])}
        onValueCommitted={(v) => onCommit(v as [number, number])}
        aria-label="Price range"
      />
      <div className="mt-4 flex justify-between text-xs text-ink/70 tabular-nums">
        <span>{formatPrice(price[0])}</span>
        <span>{formatPrice(price[1])}</span>
      </div>
    </>
  );
}

function SearchBox({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [draft, setDraft] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(draft.trim());
      }}
      className="flex items-center gap-3 border-b border-ink/20 pb-2 focus-within:border-ink lg:ml-auto lg:w-96"
      role="search"
    >
      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search products" aria-label="Search products" className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-taupe" />
      {draft && (
        <button type="button" aria-label="Clear search" onClick={() => { setDraft(""); onSearch(""); }}>
          <X className="size-4 text-taupe" />
        </button>
      )}
      <button type="submit" className="eyebrow text-ink">Search</button>
    </form>
  );
}

function Filters({ f, set, counts, bounds, categories, colors }: { f: ProductFilters; set: (p: Partial<ProductFilters>) => void; counts: Record<string, number>; bounds: [number, number]; categories: { slug: string; name: string }[]; colors: { name: string; hex: string }[] }) {
  return (
    <div>
      <FilterGroup title="Category">
        <ul className="space-y-0.5">
          {categories.map((c) => {
            const on = f.categories.includes(c.slug);
            return (
              <li key={c.slug}>
                <button onClick={() => set({ categories: toggle(f.categories, c.slug) })} className="group flex w-full items-center gap-3 py-1.5 text-left text-sm" aria-pressed={on}>
                  <span className={cn("flex size-4 items-center justify-center border transition-colors", on ? "border-ink bg-ink text-ivory" : "border-ink/25 group-hover:border-ink")}>
                    {on && <Check className="size-3" />}
                  </span>
                  <span className={cn("flex-1", on ? "text-ink" : "text-ink/75")}>{c.name}</span>
                  <span className="text-xs text-taupe tabular-nums">{counts[c.slug] ?? 0}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </FilterGroup>
      <FilterGroup title="Size">
        <div className="grid grid-cols-3 gap-2">
          {SIZES.map((s) => {
            const on = f.sizes.includes(s);
            return (
              <button key={s} onClick={() => set({ sizes: toggle(f.sizes, s) })} aria-pressed={on} className={cn("h-10 border text-sm transition-all duration-300", on ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink")}>
                {s}
              </button>
            );
          })}
        </div>
      </FilterGroup>
      <FilterGroup title="Colour">
        <div className="flex flex-wrap gap-3">
          {colors.map((c) => {
            const on = f.colors.includes(c.name);
            return (
              <button key={c.name} onClick={() => set({ colors: toggle(f.colors, c.name) })} aria-pressed={on} aria-label={c.name} title={c.name} className="flex flex-col items-center gap-1.5">
                <span className={cn("size-8 rounded-full ring-offset-2 ring-offset-ivory transition-all duration-300", on ? "ring-2 ring-ink" : "ring-1 ring-ink/15 hover:ring-ink/50")} style={{ background: c.hex }} />
                <span className="text-[11px] text-taupe">{c.name}</span>
              </button>
            );
          })}
        </div>
      </FilterGroup>
      <FilterGroup title="Price">
        <PriceFilter key={f.priceRange.join("-")} value={f.priceRange} bounds={bounds} onCommit={(v) => set({ priceRange: v })} />
      </FilterGroup>
      <FilterGroup title="Availability">
        <div className="flex items-center justify-between text-sm">
          <span>In stock only</span>
          <ToggleSwitch checked={f.availability === "in_stock"} onChange={(v) => set({ availability: v ? "in_stock" : "all" })} label="Show in-stock pieces only" />
        </div>
      </FilterGroup>
    </div>
  );
}

export function ShopView({ products, title = "The Collection", intro, lockedCategory }: { products: Product[]; title?: string; intro?: string; lockedCategory?: CategorySlug }) {
  const sp = useSearchParams();
  const categories = useCatalog().categories;
  const mobileColumns = useTheme().layout.gridColumnsMobile;
  const PRICE_BOUNDS = useMemo(() => priceBounds(products), [products]);
  const colors = useMemo(() => colorFamiliesIn(products), [products]);
  const router = useRouter();
  const pathname = usePathname();
  const f = useMemo(() => parse(new URLSearchParams(sp.toString()), PRICE_BOUNDS), [sp, PRICE_BOUNDS]);
  const [visible, setVisible] = useState(PAGE);
  const [drawer, setDrawer] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const spKey = sp.toString();
  const [prevKey, setPrevKey] = useState(spKey);
  if (prevKey !== spKey) {
    setPrevKey(spKey);
    setVisible(PAGE);
  }
  useLockScroll(drawer);
  useEscape(drawer, () => setDrawer(false));
  const drawerRef = useFocusTrap<HTMLDivElement>(drawer);

  const set = (patch: Partial<ProductFilters>) => {
    const next = { ...f, ...patch };
    const qs = serialize(next, PRICE_BOUNDS);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const results = useMemo(() => filterAndSortProducts(products, f), [products, f]);
  const counts = useMemo(() => {
    const base = filterAndSortProducts(products, { ...f, categories: [] });
    return base.reduce<Record<string, number>>((acc, p) => ((acc[p.category] = (acc[p.category] ?? 0) + 1), acc), {});
  }, [products, f]);

  const activeChips = [
    ...(f.query ? [{ label: `“${f.query}”`, clear: () => set({ query: "" }) }] : []),
    ...f.categories.filter((c) => c !== lockedCategory).map((c) => ({ label: categories.find((x) => x.slug === c)?.name ?? c, clear: () => set({ categories: f.categories.filter((x) => x !== c) }) })),
    ...f.sizes.map((s) => ({ label: `Size ${s}`, clear: () => set({ sizes: f.sizes.filter((x) => x !== s) }) })),
    ...f.colors.map((c) => ({ label: c, clear: () => set({ colors: f.colors.filter((x) => x !== c) }) })),
    ...(f.priceRange[0] !== PRICE_BOUNDS[0] || f.priceRange[1] !== PRICE_BOUNDS[1]
      ? [{ label: `${formatPrice(f.priceRange[0])} – ${formatPrice(f.priceRange[1])}`, clear: () => set({ priceRange: PRICE_BOUNDS }) }]
      : []),
    ...(f.availability === "in_stock" ? [{ label: "In stock", clear: () => set({ availability: "all" }) }] : []),
  ];

  const clearAll = () => router.replace(pathname, { scroll: false });
  const loadMore = () => {
    setLoadingMore(true);
    setTimeout(() => {
      setVisible((v) => v + PAGE);
      setLoadingMore(false);
    }, 600);
  };

  const heading = f.categories.length === 1 ? categories.find((c) => c.slug === f.categories[0])?.name ?? title : f.query ? `Results for “${f.query}”` : title;

  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <header className="mb-10 grid gap-6 lg:mb-14 lg:grid-cols-2 lg:items-end">
        <div>
          <p className="eyebrow text-olive">Shop</p>
          <AnimatePresence mode="wait">
            <motion.h1 key={heading} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6, ease: EASE }} className="display-lg mt-3">
              {heading}
            </motion.h1>
          </AnimatePresence>
          {intro && <p className="mt-4 max-w-lg text-sm leading-relaxed text-taupe">{intro}</p>}
        </div>
        <SearchBox key={f.query} initial={f.query} onSearch={(q) => set({ query: q })} />
      </header>

      {/* Category pills */}
      {!lockedCategory && (
        <div className="no-scrollbar -mx-4 min-[375px]:-mx-5 mb-8 flex gap-2 overflow-x-auto px-4 min-[375px]:px-5 sm:mx-0 sm:px-0">
          <button onClick={() => set({ categories: [] })} className={cn("shrink-0 rounded-full border px-5 py-2.5 text-sm transition-all duration-300", f.categories.length === 0 ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink")}>
            All
          </button>
          {categories.map((c) => {
            const on = f.categories.length === 1 && f.categories[0] === c.slug;
            return (
              <button key={c.slug} onClick={() => set({ categories: on ? [] : [c.slug] })} className={cn("shrink-0 rounded-full border px-5 py-2.5 text-sm transition-all duration-300", on ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink")}>
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Toolbar */}
      <div className="sticky top-0 z-20 -mx-4 min-[375px]:-mx-5 mb-8 flex min-h-14 items-center justify-between gap-4 border-y border-ink/10 bg-ivory/90 px-4 min-[375px]:px-5 py-1 backdrop-blur-lg sm:mx-0 sm:px-0 lg:static lg:border-t-0 lg:bg-transparent lg:backdrop-blur-none">
        <button onClick={() => setDrawer(true)} className="eyebrow inline-flex min-h-11 items-center gap-2 lg:hidden">
          <SlidersHorizontal className="size-4" /> Filter {activeChips.length > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-olive text-[11px] text-ivory">{activeChips.length}</span>}
        </button>
        <p className="hidden text-sm text-taupe lg:block" aria-live="polite">
          {results.length} {results.length === 1 ? "piece" : "pieces"}
        </p>
        <div className="relative">
          <button onClick={() => setSortOpen((v) => !v)} aria-expanded={sortOpen} aria-haspopup="listbox" className="eyebrow inline-flex min-h-11 items-center gap-2">
            Sort: <span className="text-ink/70 normal-case tracking-normal">{SORTS.find((s) => s.value === f.sort)?.label}</span>
            <ChevronDown className={cn("size-3.5 transition-transform duration-300", sortOpen && "rotate-180")} />
          </button>
          <AnimatePresence>
            {sortOpen && (
              <motion.ul
                role="listbox"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="absolute right-0 z-30 mt-3 w-56 origin-top-right border border-ink/10 bg-paper py-2 shadow-[0_20px_50px_-20px_rgba(22,21,19,0.35)]"
              >
                {SORTS.map((s) => (
                  <li key={s.value}>
                    <button
                      role="option"
                      aria-selected={f.sort === s.value}
                      onClick={() => {
                        set({ sort: s.value });
                        setSortOpen(false);
                      }}
                      className="flex min-h-11 w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-sand"
                    >
                      {s.label}
                      {f.sort === s.value && <Check className="size-3.5 text-olive" />}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <AnimatePresence>
            {activeChips.map((c) => (
              <motion.button key={c.label} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} onClick={c.clear} className="inline-flex items-center gap-2 rounded-full bg-sand px-3.5 py-1.5 text-xs text-ink hover:bg-linen">
                {c.label} <X className="size-3" />
              </motion.button>
            ))}
          </AnimatePresence>
          <button onClick={clearAll} className="eyebrow link-underline ml-2 text-[11px] text-taupe">
            Clear all
          </button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[260px_1fr] xl:gap-14">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-[calc(var(--header-h)+1.5rem)]">
            <Filters f={f} set={set} counts={counts} bounds={PRICE_BOUNDS} categories={categories} colors={colors} />
          </div>
        </aside>

        <section aria-label="Products">
          {results.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center py-24 text-center">
              <p className="font-display text-4xl">Nothing quite matches</p>
              <p className="mt-3 max-w-sm text-sm text-taupe">Try removing a filter or searching for a fabric like “cotton” or “linen”.</p>
              <LuxeButton className="mt-8" onClick={clearAll}>
                Reset filters
              </LuxeButton>
            </motion.div>
          ) : (
            <>
              <motion.div layout className={cn("grid gap-x-3 gap-y-10 sm:grid-cols-2 sm:gap-x-5 md:grid-cols-3", mobileColumns === 1 ? "grid-cols-1" : "grid-cols-2")}>
                <AnimatePresence mode="popLayout">
                  {results.slice(0, visible).map((p, i) => (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.6, delay: (i % PAGE) * 0.05, ease: EASE }}
                    >
                      <ProductCard product={p} priority={i < 3} sizes="(min-width:1024px) 28vw, 50vw" />
                    </motion.div>
                  ))}
                  {loadingMore &&
                    Array.from({ length: Math.min(PAGE, results.length - visible) }).map((_, i) => (
                      <motion.div key={`sk-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <ProductCardSkeleton />
                      </motion.div>
                    ))}
                </AnimatePresence>
              </motion.div>
              <div className="mt-16 flex flex-col items-center gap-4">
                <p className="text-xs text-taupe">
                  Showing {Math.min(visible, results.length)} of {results.length}
                </p>
                <div className="h-[2px] w-48 bg-ink/10">
                  <motion.div className="h-full bg-olive" animate={{ width: `${(Math.min(visible, results.length) / results.length) * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
                </div>
                {visible < results.length && (
                  <LuxeButton variant="outline" onClick={loadMore} disabled={loadingMore} className="mt-2">
                    {loadingMore ? "Loading…" : "Load more"}
                  </LuxeButton>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Mobile filter drawer */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.div
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
              className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[88dvh] flex-col rounded-t-2xl bg-ivory lg:hidden"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => info.offset.y > 120 && setDrawer(false)}
            >
              <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-ink/15" />
              <div className="flex items-center justify-between px-5 pt-3 pb-2">
                <p className="font-display text-2xl">Filter</p>
                <button onClick={() => setDrawer(false)} aria-label="Close filters" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-ink/5">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5" onPointerDownCapture={(e) => e.stopPropagation()}>
                <Filters f={f} set={set} counts={counts} bounds={PRICE_BOUNDS} categories={categories} colors={colors} />
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-ink/10 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <LuxeButton variant="outline" onClick={clearAll}>
                  Clear
                </LuxeButton>
                <LuxeButton onClick={() => setDrawer(false)}>Show {results.length}</LuxeButton>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ShopSkeleton() {
  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <p className="eyebrow text-olive">Shop</p>
      <h1 className="display-lg mt-3">The Collection</h1>
      <div className="mt-14 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
