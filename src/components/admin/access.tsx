"use client";

import { EyeOff } from "lucide-react";
import Link from "next/link";
import { createContext, useContext } from "react";
import { sectionOf, type AdminSection } from "@/lib/admin-sections";

/* What this person sees of the admin panel. The server refuses hidden sections by itself (src/server/session.ts). */

export interface AdminAccess {
  developer: boolean;
  /** Sections a developer has turned off, whoever is looking. */
  hidden: ReadonlySet<AdminSection>;
  /** Whether this person may open an admin address. */
  can: (href: string) => boolean;
  /** Reads the hidden sections again. */
  reload: () => Promise<void>;
}

export function accessFor(developer: boolean, hidden: ReadonlySet<AdminSection>, reload = async () => {}): AdminAccess {
  return {
    developer,
    hidden,
    reload,
    can: (href) => {
      const section = developer ? null : sectionOf(href);
      return !section || !hidden.has(section);
    },
  };
}

export const AccessContext = createContext<AdminAccess>(accessFor(false, new Set()));
export const useAccess = () => useContext(AccessContext);

/** A link to an admin screen. While that screen is hidden from this person, only `otherwise` is left of it. */
export function AdminLink({ href, otherwise = null, ...props }: Omit<React.ComponentProps<typeof Link>, "href"> & { href: string; otherwise?: React.ReactNode }) {
  return useAccess().can(href) ? <Link href={href} {...props} /> : otherwise;
}

export function SectionOff() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <EyeOff className="mx-auto size-8 stroke-[1.5] text-[#666]" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">This section is turned off</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#666]">Your developer has hidden it from the admin panel. It opens here by itself when they turn it back on.</p>
      <Link href="/admin" className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#111] px-4 text-sm font-medium text-white hover:bg-[#333]">
        Go to dashboard
      </Link>
    </div>
  );
}
