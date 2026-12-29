"use client";

import { motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { compactNumber, countOf, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export function AdminPageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-taupe">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-ink/8 bg-ivory p-5 shadow-[0_1px_0_rgba(22,21,19,0.03)] sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, delta, money, className, icon: Icon }: { className?: string; label: string; value: number; hint?: string; /** % change vs last month */ delta?: number; money?: boolean; icon: React.ComponentType<{ className?: string }> }) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className={cn("min-w-0 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5", className)}>
      <div className="flex items-center justify-between text-[#666]">
        <p className="text-sm">{label}</p>
        <Icon className="size-4" />
      </div>
      <p className="mt-3 text-xl font-semibold tracking-[-0.02em] break-words tabular-nums sm:text-2xl">{money ? formatPrice(value) : value.toLocaleString("en-IN")}</p>
      {hint && <p className="mt-1.5 text-xs text-[#666]">{hint}</p>}
      {delta !== undefined && (
        <p className={cn("mt-1.5 inline-flex items-center gap-1 text-xs", up ? "text-[#111]" : "text-destructive")}>
          {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
          {Math.abs(delta)}% <span className="text-[#666]">vs last month</span>
        </p>
      )}
    </div>
  );
}

/** Animated bar + line chart built in SVG. */
export function RevenueChart({ data, height = 260 }: { data: { month: string; revenue: number; orders: number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { t: 20, r: 12, b: 34, l: 72 };
  const max = Math.max(1, ...data.map((d) => d.revenue)) * 1.15;
  const maxO = Math.max(1, ...data.map((d) => d.orders)) * 1.2;
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const yo = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / maxO);
  const line = data.map((d, i) => `${i ? "L" : "M"}${pad.l + bw * i + bw / 2},${yo(d.orders)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Revenue and orders by month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-ink/8" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-taupe text-[12px] max-sm:text-[20px]">
              {t === 0 ? "0" : `₹${compactNumber(t)}`}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + bw * i + bw * 0.22;
          const w = bw * 0.56;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + bw * i} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              <motion.rect
                x={x}
                width={w}
                rx={4}
                initial={{ y: H - pad.b, height: 0 }}
                animate={{ y: y(d.revenue), height: H - pad.b - y(d.revenue) }}
                transition={{ duration: 1, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className={cn("transition-colors", hover === i ? "fill-[#111]" : "fill-[#D9D9D9]")}
              />
              <text x={pad.l + bw * i + bw / 2} y={H - 10} textAnchor="middle" className="fill-taupe text-[12px] max-sm:text-[20px]">
                {d.month}
              </text>
            </g>
          );
        })}
        <motion.path d={line} fill="none" stroke="#111" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay: 0.4, ease: "easeInOut" }} />
        {data.map((d, i) => (
          <motion.circle key={d.month} cx={pad.l + bw * i + bw / 2} cy={yo(d.orders)} r={hover === i ? 5 : 3.5} fill="#fff" stroke="#111" strokeWidth={2} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 + i * 0.08 }} />
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 rounded-md bg-ink px-3 py-2 text-xs text-ivory shadow-lg" style={{ left: `${((pad.l + bw * hover + bw / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
          <p className="font-medium">{data[hover].month}</p>
          <p>{formatPrice(data[hover].revenue)}</p>
          <p className="text-ivory/70">{countOf(data[hover].orders, "order")}</p>
        </div>
      )}
      <div className="mt-3 flex gap-5 text-xs text-taupe">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[#D9D9D9]" /> Revenue</span>
        <span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#111]" /> Orders</span>
      </div>
    </div>
  );
}

export function Donut({ data, size = 180 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 70;
  const c = 2 * Math.PI * r;
  const offsets = data.reduce<number[]>((acc, d, i) => [...acc, i === 0 ? 0 : acc[i - 1] + (data[i - 1].value / total) * c], []);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <svg viewBox="0 0 180 180" width={size} height={size} className="-rotate-90" role="img" aria-label="Share by category">
        <circle cx="90" cy="90" r={r} fill="none" stroke="currentColor" strokeWidth="18" className="text-ink/5" />
        {data.map((d, i) => {
          const len = (d.value / total) * c;
          return (
            <motion.circle key={d.label} cx="90" cy="90" r={r} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${len} ${c}`} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: -offsets[i] }} transition={{ duration: 1.2, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }} />
          );
        })}
      </svg>
      <ul className="w-full space-y-2.5 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-3">
            <span className="size-2.5 rounded-full" style={{ background: d.color }} />
            <span className="flex-1">{d.label}</span>
            <span className="text-taupe tabular-nums">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarList({ data, format = (n: number) => `${n}%` }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-4">
      {data.map((d, i) => (
        <li key={d.label}>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="min-w-0 pr-3">{d.label}</span>
            <span className="shrink-0 text-taupe tabular-nums">{format(d.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/6">
            <motion.div className="h-full rounded-full bg-olive" initial={{ width: 0 }} animate={{ width: `${(d.value / max) * 100}%` }} transition={{ duration: 1, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AdminButton({ variant = "primary", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" | "danger" }) {
  return (
    <button
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-all active:scale-[0.98] disabled:opacity-50 [&_svg]:size-4",
        variant === "primary" && "bg-[#111] text-white hover:bg-black/80",
        variant === "outline" && "border border-ink/15 bg-ivory hover:border-ink/40",
        variant === "ghost" && "hover:bg-ink/5",
        variant === "danger" && "bg-destructive text-ivory hover:bg-destructive/90",
        className,
      )}
      {...props}
    />
  );
}

export const inputCls = "h-10 w-full rounded-md border border-ink/15 bg-ivory px-3 text-sm outline-none transition-colors focus:border-ink/50";
