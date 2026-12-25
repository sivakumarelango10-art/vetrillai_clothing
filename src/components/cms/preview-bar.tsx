"use client";

import { Eye, LogOut, PenSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { usePreview } from "@/cms/client/site-context";

const inFrame = () => window.self !== window.top;

/** Shown to signed-in admins browsing the site in Draft Mode (hidden inside the editor's preview frame). */
export function PreviewBar() {
  const preview = usePreview();
  const pathname = usePathname();
  const framed = useSyncExternalStore(
    () => () => {},
    inFrame,
    () => true,
  );
  if (!preview || framed) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-[95] mx-auto flex max-w-xl items-center gap-3 rounded-full bg-[#111] px-4 py-2 text-[13px] text-white shadow-2xl sm:inset-x-auto sm:right-5 sm:left-auto">
      <Eye className="size-4 shrink-0" />
      <span className="flex-1 truncate">Previewing the draft — visitors still see the published site.</span>
      <Link href="/admin/website/homepage" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 hover:bg-white/20">
        <PenSquare className="size-3.5" /> Edit
      </Link>
      <a href={`/api/preview?exit=1&path=${encodeURIComponent(pathname)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3 font-medium text-black hover:bg-white/90">
        <LogOut className="size-3.5" /> Exit
      </a>
    </div>
  );
}
