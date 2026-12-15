import { ArrowUpRight, Mail, MapPin, Truck } from "lucide-react";
import { Instagram } from "../shared/icons";
import Image from "next/image";
import Link from "next/link";
import { FOOTER_LINKS, SITE } from "@/constants/site";
import { Marquee } from "../motion/effects";
import { NewsletterForm } from "../forms/newsletter-form";

export function Footer() {
  return (
    <footer className="relative mt-auto overflow-hidden bg-ink text-ivory">
      <div className="border-b border-ivory/10 py-6">
        <Marquee duration={50}>
          {["Kurtis", "Maxi Dresses", "Co-ord Sets", "Three-Piece Sets", "Handloom Cotton", "Kalamkari", "Linen Cotton", "Mulchanderi"].map((w) => (
            <span key={w} className="flex items-center gap-10 pr-10 font-display text-4xl text-ivory/85 italic sm:text-6xl">
              {w}
              <span className="text-xl text-beige not-italic">✦</span>
            </span>
          ))}
        </Marquee>
      </div>

      <div className="container-luxe grid gap-14 py-16 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-5">
          <Image src={SITE.logo.emblemLight} alt={SITE.name} width={220} height={220} className="-ml-4 h-auto w-40 opacity-95 sm:w-48" />
          <p className="mt-6 max-w-sm font-display text-3xl leading-tight text-ivory/90">
            Crafted for elegance. <span className="text-beige italic">Stylish, comfortable, affordable.</span>
          </p>
          <div className="mt-10 max-w-md">
            <p className="eyebrow mb-3 text-ivory/60">Letters from the studio</p>
            <NewsletterForm tone="dark" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7 lg:pl-10">
          {Object.entries(FOOTER_LINKS).map(([group, links]) => (
            <div key={group}>
              <p className="eyebrow mb-5 text-beige">{group}</p>
              <ul className="space-y-3">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="link-underline text-sm text-ivory/75 transition-colors hover:text-ivory">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-3">
            <p className="eyebrow mb-5 text-beige">Visit &amp; follow</p>
            <ul className="grid gap-3 text-sm text-ivory/75 sm:grid-cols-2">
              <li className="flex items-center gap-3"><MapPin className="size-4 text-beige" /> {SITE.address}</li>
              <li className="flex items-center gap-3"><Mail className="size-4 text-beige" /> <a className="link-underline" href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
              <li className="flex items-center gap-3"><Truck className="size-4 text-beige" /> {SITE.dispatch}</li>
              <li>
                <a href={SITE.instagram} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-3 hover:text-ivory">
                  <Instagram className="size-4 text-beige" /> {SITE.instagramHandle}
                  <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="container-luxe flex flex-col gap-4 py-6 text-xs text-ivory/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {SITE.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>UPI</span>
            <span>Visa</span>
            <span>Mastercard</span>
            <span>RuPay</span>
            <span className="text-ivory/30">·</span>
            <span>Secure payments by Razorpay (coming soon)</span>
          </div>
        </div>
      </div>

      <p aria-hidden className="pointer-events-none -mb-[0.22em] text-center font-display text-[22vw] leading-none text-ivory/[0.04] select-none">
        Vetrillai
      </p>
    </footer>
  );
}
