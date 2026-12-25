import { SiteProvider, ThemeStyle } from "@/cms/client/site-context";
import { getSiteContent } from "@/cms/content";
import { toPublicContent } from "@/cms/public";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { PreviewBar } from "@/components/cms/preview-bar";
import { Footer } from "@/components/layout/footer";
import { AnnouncementBar, Header } from "@/components/layout/header";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SearchOverlay } from "@/components/layout/overlays";
import { CustomCursor, ScrollProgress } from "@/components/motion/effects";
import { Preloader } from "@/components/motion/preloader";
import { LiveUpdates } from "@/components/shared/live-updates";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { content, preview } = await getSiteContent();
  const layout = content.theme.layout;
  return (
    <SiteProvider content={toPublicContent(content)} preview={preview}>
      <ThemeStyle />
      <div className="store-theme flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory">
          Skip to content
        </a>
        {layout.introAnimation && !preview && <Preloader />}
        <ScrollProgress />
        {layout.customCursor && <CustomCursor />}
        {layout.grain && <div aria-hidden className="grain" />}
        <AnnouncementBar />
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <CartDrawer />
        <SearchOverlay />
        <MobileMenu />
        <PreviewBar />
        {!preview && <LiveUpdates />}
      </div>
    </SiteProvider>
  );
}
