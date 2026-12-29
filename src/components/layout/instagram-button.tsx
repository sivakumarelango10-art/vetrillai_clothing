"use client";

import { useSettings } from "@/cms/client/site-context";
import { Instagram } from "../shared/icons";

/** Always at hand in the bottom right corner. It moves up while a bar is open at the bottom of the screen (globals.css). */
export function InstagramButton() {
  const { instagram } = useSettings().store;
  return (
    <a
      href={instagram}
      target="_blank"
      rel="noreferrer"
      aria-label="Vetrillai on Instagram"
      className="floating-corner fixed z-30 flex size-12 items-center justify-center rounded-full bg-ink text-ivory shadow-lg ring-1 ring-ivory/30 transition-[bottom,background-color,scale] duration-300 hover:scale-105 hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-olive motion-reduce:transition-none sm:size-13 print:hidden"
    >
      <Instagram className="size-5.5" />
    </a>
  );
}
