import Link from "next/link";
import { RETURN_POLICY } from "@/constants/site";
import { cn } from "@/lib/utils";

/** The store's rule on exchanges and returns, linked to the page that explains it. */
export function ReturnPolicy({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  return (
    <Link href="/returns" onClick={onNavigate} className={cn("inline-flex items-center text-xs font-medium text-ink touch:min-h-11", className)}>
      <span className="link-underline">{RETURN_POLICY}</span>
    </Link>
  );
}
