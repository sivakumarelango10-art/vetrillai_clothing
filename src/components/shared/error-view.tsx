import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/constants/site";
import { errorInfo } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface Props {
  status: number;
  title?: string;
  message?: string;
  /** Lets the shop find the entry in the error log. */
  reference?: string;
  /** One main button and one other way out. */
  actions: React.ReactNode;
  /** "page" fills the window with its own logo; "section" sits inside a page that already has a header. */
  layout?: "page" | "section";
}

/** Every error page of the site. No client code: Next.js sends some of these along with every page. */
export function ErrorView({ status, title = errorInfo(status).title, message = errorInfo(status).message, reference, actions, layout = "section" }: Props) {
  const page = layout === "page";
  const Wrap = page ? "main" : "div";
  return (
    <Wrap className={cn("relative flex flex-col items-center justify-center overflow-hidden px-5 text-center", page ? "min-h-dvh bg-ivory pt-24 pb-[max(3rem,env(safe-area-inset-bottom))]" : "py-16 sm:py-24")}>
      {page && (
        <Link href="/" aria-label={`${SITE.name} home`} className="absolute top-[max(1.25rem,env(safe-area-inset-top))] inline-flex min-h-11 items-center px-2">
          <Image src={SITE.logo.wordmarkText} alt="" width={856} height={134} className="h-7 w-auto" />
        </Link>
      )}
      <div aria-hidden className="relative flex items-center justify-center">
        <p className="font-display text-[32vw] leading-none text-ink/[0.07] select-none sm:text-[13rem]">{status || "···"}</p>
        <span className="error-leaf absolute size-24 sm:size-32">
          <Image src={SITE.logo.leaf} alt="" fill sizes="128px" className="rounded-full object-cover mix-blend-multiply" />
        </span>
      </div>
      <h1 className="display-md mt-6 max-w-xl text-balance">{title}</h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink/75">{message}</p>
      <div className="mt-9 flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:justify-center">{actions}</div>
      <p className="mt-8 text-xs text-ink/70">
        {status > 0 && <>Error {status}</>}
        {reference && <> · Reference {reference}</>}
      </p>
    </Wrap>
  );
}
