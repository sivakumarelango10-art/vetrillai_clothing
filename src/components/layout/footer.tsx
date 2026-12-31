"use client";

import { ArrowUpRight, Mail, MapPin, Phone, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSite } from "@/cms/client/site-context";
import { cn, newTab } from "@/lib/utils";
import { Marquee } from "../motion/effects";
import { NewsletterForm } from "../forms/newsletter-form";
import { Followers } from "../shared/followers";
import { SocialIcon } from "../shared/icons";

export function Footer() {
  const site = useSite();
  const f = site.footer;
  const store = site.settings.store;
  // Re-map the palette inside the footer so its utility classes follow the footer colours.
  const vars = {
    "--color-ink": f.background || site.theme.colors.footerBg,
    "--color-ivory": f.textColor || site.theme.colors.footerText,
    "--color-beige": f.accentColor || site.theme.colors.accent,
  } as React.CSSProperties;

  return (
    <footer data-section-id="site-footer" className="relative mt-auto overflow-hidden bg-ink text-ivory" style={vars}>
      {f.marquee.enabled && f.marquee.words.length > 0 && (
        <div className="border-b border-ivory/10 py-6">
          <Marquee duration={50}>
            {f.marquee.words.map((w, i) => (
              <span key={`${w}-${i}`} className="flex items-center gap-10 pr-10 font-display text-4xl text-ivory/85 italic sm:text-6xl">
                {w}
                <span className="text-xl text-beige not-italic">✦</span>
              </span>
            ))}
          </Marquee>
        </div>
      )}

      <div className={cn("container-luxe grid gap-14 py-16 lg:py-24", f.layout === "split" && "lg:grid-cols-12", f.layout === "centered" && "justify-items-center text-center")}>
        <div className={cn(f.layout === "split" && "lg:col-span-5", f.layout === "stacked" && "lg:grid lg:grid-cols-2 lg:items-end lg:gap-x-16", f.layout === "centered" && "flex flex-col items-center")}>
          {f.logo && <Image src={f.logo} alt={store.name} width={220} height={220} className={cn("h-auto w-40 opacity-95 sm:w-48", f.layout !== "centered" && "-ml-4")} />}
          {(f.description || f.descriptionAccent) && (
            <p className="mt-6 max-w-sm font-display text-3xl leading-tight text-ivory/90">
              {f.description} {f.descriptionAccent && <span className="text-beige italic">{f.descriptionAccent}</span>}
            </p>
          )}
          {f.newsletter.enabled && (
            <div className="mt-10 max-w-md">
              <p className="eyebrow mb-3 text-ivory/60">{f.newsletter.heading}</p>
              <NewsletterForm tone="dark" />
            </div>
          )}
        </div>

        <div className={cn("grid grid-cols-2 gap-10 sm:grid-cols-3", f.layout === "split" && "lg:col-span-7 lg:pl-10", f.layout !== "split" && "w-full lg:grid-cols-4", f.layout === "centered" && "max-w-5xl")}>
          {f.columns.map((col) => (
            <div key={col.id}>
              <p className="eyebrow mb-5 text-beige">{col.title}</p>
              <ul className="space-y-3 touch:space-y-0">
                {col.links.map((l) => (
                  <li key={l.id}>
                    <Link href={l.href} {...newTab(l.href)} className="group inline-flex items-center text-sm text-ivory/75 transition-colors hover:text-ivory touch:min-h-11 touch:min-w-11">
                      <span className="link-underline">{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className={cn("col-span-2 sm:col-span-3", f.layout !== "split" && f.columns.length <= 3 && "lg:col-span-1")}>
            <p className="eyebrow mb-5 text-beige">Visit &amp; follow</p>
            <ul className={cn("grid gap-3 text-sm text-ivory/75 sm:grid-cols-2", f.layout !== "split" && f.columns.length <= 3 && "lg:grid-cols-1", f.layout === "centered" && "justify-items-center")}>
              {f.contact.address && (
                <li className="flex items-center gap-3">
                  <MapPin className="size-4 shrink-0 text-beige" /> {f.contact.address}
                </li>
              )}
              {f.contact.email && (
                <li className="flex items-center gap-3">
                  <Mail className="size-4 shrink-0 text-beige" />
                  <a className="inline-flex items-center touch:min-h-11" href={`mailto:${f.contact.email}`}>
                    <span className="link-underline">{f.contact.email}</span>
                  </a>
                </li>
              )}
              {f.contact.phone && (
                <li className="flex items-center gap-3">
                  <Phone className="size-4 shrink-0 text-beige" />
                  <a className="inline-flex items-center touch:min-h-11" href={`tel:${f.contact.phone.replace(/\s+/g, "")}`}>
                    <span className="link-underline">{f.contact.phone}</span>
                  </a>
                </li>
              )}
              {f.contact.note && (
                <li className="flex items-center gap-3">
                  <Truck className="size-4 shrink-0 text-beige" /> {f.contact.note}
                </li>
              )}
              {f.social.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="group inline-flex min-h-11 items-center gap-3 capitalize hover:text-ivory">
                    <SocialIcon platform={s.platform} className="size-4 shrink-0 text-beige" />
                    {s.platform === "instagram" ? (
                      <span>
                        <span className="block normal-case">{store.instagramHandle}</span>
                        <Followers className="block text-xs text-ivory/60" />
                      </span>
                    ) : (
                      s.platform
                    )}
                    <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="container-luxe flex flex-col gap-4 py-6 text-xs text-ivory/70 sm:flex-row sm:items-center sm:justify-between">
          <p>{f.copyright}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {f.legalLinks.map((l) => (
              <Link key={l.id} href={l.href} {...newTab(l.href)} className="inline-flex items-center hover:text-ivory touch:min-h-11 touch:min-w-11">
                {l.label}
              </Link>
            ))}
            {f.paymentIcons.map((p) => (
              <span key={p}>{p}</span>
            ))}
            {f.paymentNote && (
              <>
                <span aria-hidden>·</span>
                <span>{f.paymentNote}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {f.bigWordmark && (
        <p aria-hidden className="pointer-events-none -mb-[0.22em] text-center font-display text-[22vw] leading-none text-ivory/[0.04] select-none">
          {store.shortName}
        </p>
      )}
    </footer>
  );
}
