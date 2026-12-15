import { Clock, Mail, MapPin, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/contact-form";
import { Reveal } from "@/components/motion/reveal";
import { Instagram } from "@/components/shared/icons";
import { PageHeader } from "@/components/shared/page-header";
import { SITE } from "@/constants/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Questions about sizing, orders or delivery? Reach the Vetrillai Clothing team — we reply within one working day.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const channels = [
    { icon: Instagram, title: "Instagram DM", body: SITE.instagramHandle, href: SITE.instagram },
    { icon: MessageCircle, title: "WhatsApp", body: "Quick sizing & order help", href: SITE.whatsapp },
    { icon: Mail, title: "Email", body: SITE.email, href: `mailto:${SITE.email}` },
    { icon: MapPin, title: "Studio", body: SITE.address, href: undefined },
    { icon: Clock, title: "Hours", body: "Mon – Sat · 10am to 7pm IST", href: undefined },
  ];
  return (
    <div className="container-luxe pt-12 pb-24 lg:pt-20">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <PageHeader eyebrow="Contact" title="We'd love to hear from you." intro="Sizing doubts, delivery questions or a custom request — write to us and a real person from the studio will reply." />
          <ul className="mt-12 space-y-6">
            {channels.map((c, i) => (
              <li key={c.title}>
                <Reveal delay={i * 0.06} className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sand text-olive">
                    <c.icon className="size-5 stroke-[1.3]" />
                  </span>
                  <div>
                    <p className="eyebrow">{c.title}</p>
                    {c.href ? (
                      <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="link-underline mt-0.5 inline-flex min-h-10 items-center text-sm text-ink/80">
                        {c.body}
                      </a>
                    ) : (
                      <p className="mt-1 text-sm text-ink/80">{c.body}</p>
                    )}
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <Reveal>
            <ContactForm />
          </Reveal>
        </div>
      </div>
    </div>
  );
}
