import type { Metadata } from "next";
import Image from "next/image";
import { Counter, Parallax, RevealImage } from "@/components/motion/effects";
import { Reveal, SplitText, Stagger, StaggerItem } from "@/components/motion/reveal";
import { LuxeLink } from "@/components/shared/luxe-button";
import { PageHeader } from "@/components/shared/page-header";
import { SITE } from "@/constants/site";

export const metadata: Metadata = {
  title: "Our Story",
  description: "Vetrillai Clothing — crafted for elegance. Stylish, comfortable and affordable kurtis, maxis and co-ords, made in small batches in Tamil Nadu.",
  alternates: { canonical: "/about" },
};

const VALUES = [
  { title: "Fully lined", body: "Every set and maxi is lined for comfort, opacity and a cleaner drape — the detail you feel before you see." },
  { title: "Made in small batches", body: "We produce in limited runs, which is why dispatch takes 10–12 days. Less waste, more care." },
  { title: "Inclusive sizing", body: "XS to XXL across most styles, with honest size charts and real people modelling every piece." },
  { title: "Fair pricing", body: "Stylish, comfortable, affordable — elegance shouldn't be reserved for a single occasion." },
];

export default function AboutPage() {
  return (
    <>
      <div className="container-luxe pt-12 pb-16 lg:pt-20">
        <PageHeader eyebrow="Our story" title="A welcome, woven into cloth." intro="Vetrillai began with a simple idea: clothes that feel as generous as the welcome of a Tamil home. Breathable fabrics, thoughtful finishing and prints with a story — handpicked, small-batch, and made to be worn on repeat." />
      </div>

      <section className="container-luxe grid gap-6 pb-24 md:grid-cols-12">
        <RevealImage src="/assets/products/noir-kalamkari-set/noir-kalamkari-set-02.webp" alt="Kalamkari shawl draped over a noir kurta" sizes="(min-width:768px) 58vw, 100vw" className="aspect-[4/5] md:col-span-7" parallax={6} priority />
        <div className="flex flex-col justify-end gap-6 md:col-span-5">
          <Parallax speed={50}>
            <RevealImage src="/assets/collections/detail-madras-check.webp" alt="Madras check detail" sizes="40vw" className="aspect-square" delay={0.2} direction="left" />
          </Parallax>
          <Reveal>
            <blockquote className="font-display text-3xl leading-snug italic">“Wear your story — not a trend, not a uniform. Yours.”</blockquote>
          </Reveal>
        </div>
      </section>

      <section className="bg-olive py-24 text-ivory lg:py-32">
        <div className="container-luxe grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Image src={SITE.logo.emblemLight} alt="Vetrillai emblem" width={320} height={320} className="h-auto w-56 sm:w-72" />
          </div>
          <div className="lg:col-span-7">
            <SplitText as="h2" text="The betel leaf, the welcome, the name." className="display-md" />
            <Reveal delay={0.15}>
              <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-ivory/80">
                <p>The heart-shaped leaf in our emblem is the vetrilai — offered to guests, exchanged at weddings, and present at every auspicious beginning. It felt like the right sign for a label built on welcome.</p>
                <p>We source cottons, linen blends, mulchanderi, handloom and Kalamkari prints, then finish each piece with full lining, pockets where they belong and waistbands that actually adjust. Our community on Instagram shapes what we make next.</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="container-luxe py-24 lg:py-32">
        <Reveal className="mb-14">
          <p className="eyebrow text-olive">What we stand for</p>
          <h2 className="display-md mt-3">Small details, honestly done</h2>
        </Reveal>
        <Stagger className="grid gap-px bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((v, i) => (
            <StaggerItem key={v.title} className="bg-ivory p-8">
              <span className="font-display text-5xl text-beige">0{i + 1}</span>
              <h3 className="mt-6 font-display text-2xl">{v.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-taupe">{v.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
        <div className="mt-20 grid grid-cols-2 gap-8 border-t border-ink/10 pt-12 lg:grid-cols-4">
          {[
            { v: 14800, l: "Instagram community", f: true },
            { v: 6, l: "Sizes, XS to XXL" },
            { v: 12, l: "Days to dispatch, max" },
            { v: 100, l: "% of sets fully lined" },
          ].map((s) => (
            <div key={s.l}>
              <p className="font-display text-5xl">
                <Counter value={s.v} kilo={!!s.f} />
              </p>
              <p className="mt-2 text-sm text-taupe">{s.l}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-wrap gap-4">
          <LuxeLink href="/shop" size="lg">Shop the collection</LuxeLink>
          <LuxeLink href={SITE.instagram} variant="outline" size="lg" target="_blank" rel="noreferrer">Follow on Instagram</LuxeLink>
        </div>
      </section>
    </>
  );
}
