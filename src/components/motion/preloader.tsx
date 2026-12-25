"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useSite } from "@/cms/client/site-context";
import { EASE } from "./reveal";

/**
 * Brand intro shown once per browser session.
 * An inline script (see IntroGate) hides it instantly on later page loads.
 */
export function Preloader() {
  const site = useSite();
  const [show, setShow] = useState(true);

  useEffect(() => {
    // Returning visitors: the intro is hidden by CSS (.intro-seen) before paint.
    if (document.documentElement.classList.contains("intro-seen")) return;
    document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => {
      setShow(false);
      sessionStorage.setItem("vt-intro", "1");
      document.documentElement.style.overflow = "";
    }, 1700);
    return () => {
      clearTimeout(t);
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="preloader"
          className="vt-preloader fixed inset-0 z-[100] flex items-center justify-center bg-ivory"
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden
        >
          <div className="flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.85, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 1.2, ease: EASE }}
              className="relative size-28 sm:size-32"
            >
              <Image src="/assets/logo/vetrillai-leaf-square.png" alt="" fill sizes="128px" className="rounded-full object-cover mix-blend-multiply" priority />
            </motion.div>
            <div className="mt-6 overflow-hidden">
              <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: 1, delay: 0.35, ease: EASE }}>
                <Image src={site.header.logo} alt={site.header.logoAlt} width={520} height={84} className="h-auto w-52 sm:w-64" priority />
              </motion.div>
            </div>
            <motion.div
              className="mt-8 h-px w-40 origin-left bg-olive/70"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.6, delay: 0.2, ease: [0.65, 0, 0.35, 1] }}
            />
            <motion.p
              className="eyebrow mt-4 text-olive/80"
              initial={{ opacity: 0, letterSpacing: "0.6em" }}
              animate={{ opacity: 1, letterSpacing: "0.32em" }}
              transition={{ duration: 1.4, delay: 0.6, ease: EASE }}
            >
              {site.settings.store.tagline}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function IntroGate() {
  return (
    <script
      // Runs before paint so returning visitors never see the intro flash.
      dangerouslySetInnerHTML={{
        __html: `try{if(sessionStorage.getItem('vt-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('intro-seen')}catch(e){}`,
      }}
    />
  );
}
