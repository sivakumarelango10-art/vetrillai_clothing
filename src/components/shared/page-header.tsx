"use client";

import { motion } from "motion/react";
import { EASE, SplitText } from "../motion/reveal";

export function PageHeader({ eyebrow, title, intro, align = "left" }: { eyebrow: string; title: string; intro?: string; align?: "left" | "center" }) {
  return (
    <header className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="eyebrow text-olive">
        {eyebrow}
      </motion.p>
      <SplitText as="h1" text={title} animateOnMount delay={0.1} className="display-lg mt-4" />
      {intro && (
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }} className="mt-6 text-[15px] leading-relaxed text-ink/70">
          {intro}
        </motion.p>
      )}
    </header>
  );
}

export function LegalPage({ eyebrow, title, updated, sections }: { eyebrow: string; title: string; updated: string; sections: { heading: string; body: string[] }[] }) {
  return (
    <div className="container-luxe pt-12 pb-24 lg:pt-20">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-[calc(var(--header-h)+2rem)]">
            <PageHeader eyebrow={eyebrow} title={title} />
            <p className="mt-6 text-xs text-taupe">Last updated {updated}</p>
            <nav aria-label="On this page" className="mt-8 hidden lg:block">
              <ul className="space-y-2 border-l border-ink/10 text-sm">
                {sections.map((s, i) => (
                  <li key={s.heading}>
                    <a href={`#s-${i}`} className="-ml-px block border-l border-transparent pl-4 text-ink/60 transition-colors hover:border-ink hover:text-ink">
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
        <div className="space-y-12 lg:col-span-7 lg:col-start-6">
          {sections.map((s, i) => (
            <motion.section key={s.heading} id={`s-${i}`} className="scroll-mt-28" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7, ease: EASE }}>
              <h2 className="font-display text-3xl">
                <span className="mr-3 text-taupe">{String(i + 1).padStart(2, "0")}</span>
                {s.heading}
              </h2>
              <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-ink/75">
                {s.body.map((p) => (
                  <p key={p.slice(0, 32)}>{p}</p>
                ))}
              </div>
            </motion.section>
          ))}
          <p className="border-t border-ink/10 pt-8 text-xs text-taupe">This policy is a template prepared for the storefront and should be reviewed by the business owner and a legal advisor before launch.</p>
        </div>
      </div>
    </div>
  );
}
