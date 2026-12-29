"use client";

import { Upload } from "lucide-react";
import { useRef } from "react";
import type { MediaCategory } from "@/cms/repository/types";
import { cn } from "@/lib/utils";

export const CATEGORY_LABELS: Record<MediaCategory, string> = {
  logos: "Logos",
  homepage: "Homepage",
  products: "Products",
  collections: "Collections",
  campaigns: "Campaigns",
  banners: "Banners",
  editorial: "Editorial",
  other: "Other",
};

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp,image/avif";
export const VIDEO_TYPES = "video/mp4,video/webm";

/** A button that opens the file chooser (on phones: camera or gallery) and hands over the chosen files. */
export function UploadButton({ onFiles, label, multiple = false, accept, className, icon, disabled }: { onFiles: (files: File[]) => void; label: string; multiple?: boolean; accept: string; className?: string; icon?: React.ReactNode; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} disabled={disabled} className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111] px-4 text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:opacity-60", className)}>
        {icon ?? <Upload className="size-4" />}
        {label}
      </button>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        accept={accept}
        className="hidden"
        tabIndex={-1}
        aria-label={`${label}: choose from this device`}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // the same file can be chosen again
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
