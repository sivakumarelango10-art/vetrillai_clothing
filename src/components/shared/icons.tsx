import type { SVGProps } from "react";

/** Instagram glyph (lucide removed brand icons in v1). */
export function Instagram(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsApp(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M3.5 20.5l1.3-4.1A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 8.6c.2 2.6 2.7 5.2 5.4 5.6l1.1-1.2-1.9-.9-.8.8c-.9-.4-1.9-1.4-2.3-2.3l.8-.8-.9-1.9z" />
    </svg>
  );
}

const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export function Facebook(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.5L17 11h-3V9a.5.5 0 0 1 .5-.5Z" />
    </svg>
  );
}

export function Youtube(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10.5 9.5 4 2.5-4 2.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Pinterest(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M11 8.5c2.6-.9 5 .6 4.3 3.3-.5 2-2.6 2.9-3.7 1.6M11.4 10.5 9.5 20" />
    </svg>
  );
}

export function XLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M4 4l16 16M20 4 4 20" />
    </svg>
  );
}

export function SocialIcon({ platform, ...props }: { platform: string } & SVGProps<SVGSVGElement>) {
  switch (platform) {
    case "facebook":
      return <Facebook {...props} />;
    case "youtube":
      return <Youtube {...props} />;
    case "whatsapp":
      return <WhatsApp {...props} />;
    case "pinterest":
      return <Pinterest {...props} />;
    case "x":
      return <XLogo {...props} />;
    default:
      return <Instagram {...props} />;
  }
}
