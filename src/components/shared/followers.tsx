"use client";

import { useFollowers } from "@/cms/client/site-context";
import { formatFollowers } from "@/lib/followers";
import { cn } from "@/lib/utils";

/** "16.4K Followers". The number comes with the page, so nothing moves when it appears. */
export function Followers({ className }: { className?: string }) {
  return <span className={cn("tabular-nums normal-case", className)}>{formatFollowers(useFollowers())} Followers</span>;
}
