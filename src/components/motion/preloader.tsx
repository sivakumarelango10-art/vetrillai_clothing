"use client";

import Image from "next/image";
import { useEffect } from "react";
import { useSite } from "@/cms/client/site-context";

/**
 * Brand intro shown once per browser session. The animation is CSS (.vt-preloader), so a slow
 * phone never waits for it; an inline script (see IntroGate) hides it on later page loads.
 */
export function Preloader() {
  const site = useSite();

  useEffect(() => {
    sessionStorage.setItem("vt-intro", "1");
    const t = setTimeout(() => document.documentElement.classList.add("intro-seen"), 2000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="vt-preloader fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ivory" aria-hidden>
      {/* Moves without fading, so the first paint already shows it. */}
      <div className="page-enter relative size-28 sm:size-32">
        <Image src="/assets/logo/vetrillai-leaf-square.png" alt="" fill sizes="128px" className="rounded-full object-cover mix-blend-multiply" loading="eager" />
      </div>
      <div className="mt-6 overflow-hidden">
        <Image src={site.header.logo} alt="" width={520} height={84} sizes="256px" className="word-rise h-auto w-52 sm:w-64" style={{ "--d": "0.15s" } as React.CSSProperties} loading="eager" />
      </div>
      <div className="intro-line mt-8 h-px w-40 bg-olive/70" />
      <p className="eyebrow rise-in mt-4 text-olive" style={{ "--d": "0.3s" } as React.CSSProperties}>
        {site.settings.store.tagline}
      </p>
    </div>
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
