import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { IntroGate } from "@/components/motion/preloader";
import { Providers } from "@/components/shared/providers";
import { SITE } from "@/constants/site";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s · ${SITE.shortName}`,
  },
  description: SITE.description,
  keywords: ["Vetrillai", "kurtis", "maxi dresses", "co-ord sets", "three piece set", "kalamkari", "handloom cotton", "ethnic wear", "Tamil Nadu"],
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    locale: "en_IN",
    images: [{ url: "/assets/banners/banner-noir-kalamkari.webp", width: 1920, height: 1080, alt: "Vetrillai Clothing — The Kalamkari Edit" }],
  },
  twitter: { card: "summary_large_image", title: SITE.name, description: SITE.description, images: ["/assets/banners/banner-noir-kalamkari.webp"] },
};

export const viewport: Viewport = {
  themeColor: "#f7f3ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${cormorant.variable} ${manrope.variable} antialiased`} suppressHydrationWarning>
      <head>
        <IntroGate />
      </head>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
