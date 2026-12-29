"use client";

import { Bell, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call } from "@/lib/call";
import { formatDateTime } from "@/lib/format";
import { NOTICE } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { readNoticesAction } from "@/server/actions/shop";
import type { OrderNotice } from "@/types";

/** What happened to the customer's orders. Seeing the list marks it as read; new ones keep their dot during this visit. */
export function NoticeList({ notices }: { notices: OrderNotice[] }) {
  const router = useRouter();
  const newest = Math.max(0, ...notices.filter((n) => !n.read).map((n) => n.id));
  const [fresh, setFresh] = useState<Set<number>>(() => new Set(notices.filter((n) => !n.read).map((n) => n.id)));
  const missing = notices.filter((n) => !n.read && !fresh.has(n.id));
  if (missing.length) setFresh(new Set([...fresh, ...missing.map((n) => n.id)]));

  useEffect(() => {
    if (!newest) return;
    let here = true;
    void call(readNoticesAction(newest)).then((r) => {
      // The number in the menu comes from the server.
      if (here && r.ok) router.refresh();
    });
    return () => {
      here = false;
    };
  }, [newest, router]);

  if (!notices.length) {
    return (
      <div className="flex flex-col items-center border border-ink/10 px-6 py-16 text-center">
        <Bell className="size-7 stroke-[1.2] text-olive" />
        <p className="mt-4 font-display text-2xl">Nothing here yet</p>
        <p className="mt-2 max-w-xs text-sm text-taupe">Every step of your orders, payments and refunds appears here.</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-ink/10 border-y border-ink/10">
      {notices.map((n) => (
        <li key={n.id}>
          <Link href={`/account/orders/${n.orderId}`} className="group flex items-start gap-4 py-4 transition-colors hover:bg-paper">
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", fresh.has(n.id) ? "bg-clay" : "bg-ink/15")}>{fresh.has(n.id) && <span className="sr-only">New</span>}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{NOTICE[n.kind].title}</span>
              <span className="block text-sm text-ink/75">{NOTICE[n.kind].text}</span>
              <span className="mt-1 block text-xs text-taupe">
                Order #{n.orderNumber} · {formatDateTime(n.date)}
              </span>
            </span>
            <ChevronRight className="mt-1 size-4 shrink-0 text-taupe transition-transform group-hover:translate-x-1" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
