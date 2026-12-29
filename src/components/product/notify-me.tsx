"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { call, showError } from "@/lib/call";
import { requestRestockAction } from "@/server/actions/shop";
import { useSession } from "@/stores/ui";
import { LuxeButton } from "../shared/luxe-button";

/** Puts a customer on the waitlist of a sold-out piece. */
export function NotifyMe({ product, full = false }: { product: { id: string; slug: string }; full?: boolean }) {
  const router = useRouter();
  const userId = useSession((s) => s.userId);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const ask = async () => {
    if (!userId) return router.push(`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`);
    setState("busy");
    const r = await call(requestRestockAction(product.id));
    setState(r.ok ? "done" : "idle");
    if (r.ok) toast.success("You're on the waitlist", { description: "We'll get in touch when this piece is back." });
    else showError(r);
  };
  return (
    <LuxeButton variant="outline" full={full} onClick={ask} disabled={state !== "idle"}>
      {state === "done" ? "You're on the waitlist" : state === "busy" ? "One moment…" : userId ? "Notify me when available" : "Sign in to join the waitlist"}
    </LuxeButton>
  );
}
