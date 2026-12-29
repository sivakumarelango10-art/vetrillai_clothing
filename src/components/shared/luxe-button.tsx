import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import { forwardRef } from "react";
import { cn, newTab } from "@/lib/utils";

const luxeButton = cva(
  "group/lb relative isolate inline-flex items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap rounded-[var(--btn-radius)] [font-family:var(--font-button)] text-[12px] font-semibold tracking-[var(--btn-tracking)] [text-transform:var(--btn-transform)] transition-[color,border-color,transform,opacity] duration-500 ease-[var(--ease-luxe)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-[var(--btn-bg)] text-[var(--btn-fg)] hover:text-[var(--btn-bg)] border border-[var(--btn-bg)]",
        olive: "bg-olive text-ivory hover:text-olive border border-olive",
        outline: "border border-ink/80 text-ink hover:text-ivory",
        light: "bg-ivory text-ink hover:text-ivory border border-ivory",
        ghostLight: "border border-ivory/70 text-ivory hover:text-ink",
        link: "px-0! h-auto! min-h-11 text-ink",
      },
      size: {
        sm: "h-10 px-5 touch:h-11",
        md: "h-12 px-7",
        lg: "h-14 px-9 text-[12.5px]",
        icon: "size-11",
      },
      full: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

const sweep: Record<string, string> = {
  primary: "bg-[var(--btn-fg)]",
  olive: "bg-ivory",
  outline: "bg-ink",
  light: "bg-ink",
  ghostLight: "bg-ivory",
};

type Common = VariantProps<typeof luxeButton> & { className?: string; children: React.ReactNode };

function Inner({ variant, children }: { variant: string; children: React.ReactNode }) {
  if (variant === "link") {
    return (
      <span className="link-underline inline-flex items-center gap-2 pb-1 [background-size:100%_1px] hover:[background-size:0%_1px]">
        {children}
      </span>
    );
  }
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 translate-y-[101%] rounded-[inherit] transition-transform duration-500 ease-[var(--ease-luxe)] group-hover/lb:translate-y-0",
          sweep[variant],
        )}
      />
      {children}
    </>
  );
}

export const LuxeButton = forwardRef<HTMLButtonElement, Common & React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, variant = "primary", size, full, children, ...props }, ref) => (
    <button ref={ref} className={cn(luxeButton({ variant, size, full }), className)} {...props}>
      <Inner variant={variant ?? "primary"}>{children}</Inner>
    </button>
  ),
);
LuxeButton.displayName = "LuxeButton";

export function LuxeLink({
  href,
  className,
  variant = "primary",
  size,
  full,
  children,
  ...props
}: Common & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <Link href={href} className={cn(luxeButton({ variant, size, full }), className)} {...newTab(href)} {...props}>
      <Inner variant={variant ?? "primary"}>{children}</Inner>
    </Link>
  );
}
