"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState } from "react";
import { cn } from "@/lib/utils";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; containerClassName?: string };

export const Field = forwardRef<HTMLInputElement, FieldProps>(({ label, error, hint, className, containerClassName, id, type, ...props }, ref) => {
  const auto = useId();
  const fid = id ?? auto;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className={containerClassName}>
      <label htmlFor={fid} className="mb-2 block text-[13px] font-semibold text-ink/80">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          type={isPassword && show ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? `${fid}-err` : hint ? `${fid}-hint` : undefined}
          className={cn(
            "h-[52px] w-full rounded-[2px] border bg-paper px-4 text-base text-ink transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-taupe/70 focus:border-ink focus:shadow-[0_0_0_3px_rgba(59,68,38,0.1)] sm:text-[15px]",
            error ? "border-destructive/60" : "border-ink/15",
            isPassword && "pr-12",
            className,
          )}
          {...props}
        />
        {isPassword && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute top-1/2 right-1 inline-flex size-11 -translate-y-1/2 items-center justify-center text-taupe hover:text-ink">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" id={`${fid}-err`} role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-1.5 text-xs text-destructive">
            {error}
          </motion.p>
        ) : hint ? (
          <p id={`${fid}-hint`} className="mt-1.5 text-xs text-taupe">
            {hint}
          </p>
        ) : null}
      </AnimatePresence>
    </div>
  );
});
Field.displayName = "Field";

export const SelectField = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; options: string[] }>(
  ({ label, error, options, id, className, ...props }, ref) => {
    const auto = useId();
    const fid = id ?? auto;
    return (
      <div>
        <label htmlFor={fid} className="mb-2 block text-[13px] font-semibold text-ink/80">
          {label}
        </label>
        <select
          ref={ref}
          id={fid}
          aria-invalid={!!error}
          aria-describedby={error ? `${fid}-err` : undefined}
          className={cn("h-[52px] w-full appearance-none rounded-[2px] border bg-paper text-base sm:text-[15px] bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23161513' stroke-width='1.5'><path d='m6 9 6 6 6-6'/></svg>\")] bg-[position:right_1rem_center] bg-no-repeat px-4 pr-10 outline-none focus:border-ink", error ? "border-destructive/60" : "border-ink/15", className)}
          {...props}
        >
          <option value="">Select</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {error && (
          <p id={`${fid}-err`} role="alert" className="mt-1.5 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  },
);
SelectField.displayName = "SelectField";

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];
