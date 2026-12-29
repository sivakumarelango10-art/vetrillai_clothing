import type { Metadata } from "next";
import { FaqList } from "@/components/shared/faq-list";
import { LuxeLink } from "@/components/shared/luxe-button";
import { PageHeader } from "@/components/shared/page-header";
import { getContent } from "@/cms/content";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about Vetrillai orders, dispatch times, sizing, lining, returns and payments.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const { library, settings } = await getContent();
  const faqs = library.faq.filter((g) => g.items.length > 0);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.flatMap((g) => g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } }))),
  };
  return (
    <div className="container-luxe pt-12 pb-24 lg:pt-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHeader eyebrow="Help centre" title="Frequently asked questions" intro="Everything you need to know about ordering, fit and caring for your Vetrillai pieces." />
      <div className="mt-16">
        {faqs.length > 0 && <FaqList groups={faqs} />}
      </div>
      <div className="mt-20 flex flex-col items-start gap-5 bg-sand p-8 sm:flex-row sm:items-center sm:justify-between sm:p-12">
        <div>
          <p className="font-display text-3xl">Still have a question?</p>
          <p className="mt-1 text-sm text-taupe">Our team replies within one working day.</p>
        </div>
        <LuxeLink href={settings.store.whatsapp}>Contact us</LuxeLink>
      </div>
    </div>
  );
}
