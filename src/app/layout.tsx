import type { Metadata, Viewport } from "next";
import { getContent } from "@/cms/content";
import { fontVariables } from "@/cms/theme/fonts";
import { IntroGate } from "@/components/motion/preloader";
import { Providers } from "@/components/shared/providers";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://vetrillai-clothing.vercel.app";

/* Site-wide SEO defaults come from Settings › SEO in the admin. */
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getContent();
  const seo = settings.seo;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seo.defaultTitle, template: seo.titleTemplate.includes("%s") ? seo.titleTemplate : `%s · ${settings.store.shortName}` },
    description: seo.description,
    keywords: seo.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    applicationName: settings.store.name,
    openGraph: {
      type: "website",
      siteName: settings.store.name,
      title: seo.defaultTitle,
      description: seo.description,
      locale: "en_IN",
      images: seo.ogImage ? [{ url: seo.ogImage, alt: settings.store.name }] : undefined,
    },
    twitter: { card: "summary_large_image", title: seo.defaultTitle, description: seo.description, images: seo.ogImage ? [seo.ogImage] : undefined },
  };
}

export const viewport: Viewport = {
  themeColor: "#f7f3ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${fontVariables} antialiased`} suppressHydrationWarning>
      <head>
        <IntroGate />
      </head>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
