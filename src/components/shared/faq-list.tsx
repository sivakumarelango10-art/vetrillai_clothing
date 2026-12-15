"use client";

import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { EASE } from "../motion/reveal";

export function FaqList({ groups }: { groups: { group: string; items: { q: string; a: string }[] }[] }) {
  const [open, setOpen] = useState<string | null>(groups[0]?.items[0]?.q ?? null);
  const [active, setActive] = useState(groups[0]?.group);
  const current = groups.find((g) => g.group === active) ?? groups[0];
  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="no-scrollbar -mx-4 min-[375px]:-mx-5 flex gap-2 overflow-x-auto px-4 min-[375px]:px-5 lg:col-span-3 lg:mx-0 lg:flex-col lg:px-0">
        {groups.map((g) => (
          <button key={g.group} onClick={() => { setActive(g.group); setOpen(g.items[0]?.q ?? null); }} className={cn("relative min-h-11 shrink-0 px-4 py-2.5 text-left text-sm transition-colors", active === g.group ? "text-ivory" : "text-ink/70 hover:text-ink")}>
            {active === g.group && <motion.span layoutId="faq-tab" className="absolute inset-0 bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
            <span className="relative">{g.group}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.ul key={current.group} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.45, ease: EASE }} className="border-t border-ink/10 lg:col-span-8 lg:col-start-5">
          {current.items.map((it) => {
            const isOpen = open === it.q;
            return (
              <li key={it.q} className="border-b border-ink/10">
                <button onClick={() => setOpen(isOpen ? null : it.q)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-6 py-6 text-left">
                  <span className="font-display text-xl sm:text-2xl">{it.q}</span>
                  <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.4 }} className="flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/15">
                    <Plus className="size-4" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE }} className="overflow-hidden">
                      <p className="max-w-2xl pb-6 text-[15px] leading-relaxed text-ink/70">{it.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </motion.ul>
      </AnimatePresence>
    </div>
  );
}
