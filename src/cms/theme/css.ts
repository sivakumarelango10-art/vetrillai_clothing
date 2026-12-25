import type { ThemeSettings } from "../schema";

/* Converts the CMS theme into CSS custom properties scoped to .store-theme. */

const fontVar = (key: string) => `var(--font-${key})`;

const SPACING: Record<ThemeSettings["layout"]["sectionSpacing"], number> = { compact: 0.7, comfortable: 1, spacious: 1.3 };
const BUTTON_RADIUS: Record<ThemeSettings["layout"]["buttonShape"], string> = { square: "0px", rounded: "8px", pill: "999px" };

export function themeToCss(theme: ThemeSettings, scope = ".store-theme") {
  const c = theme.colors;
  const t = theme.typography;
  const l = theme.layout;
  const vars: Record<string, string | number> = {
    "--color-olive": c.primary,
    "--color-ink": c.text,
    "--color-beige": c.accent,
    "--color-ivory": c.background,
    "--color-paper": c.surface,
    "--color-sand": c.muted,
    "--color-taupe": c.mutedText,
    "--color-clay": c.sale,
    "--border": c.border,
    "--heading-color": c.heading,
    "--btn-bg": c.buttonBg,
    "--btn-fg": c.buttonText,
    "--footer-bg": c.footerBg,
    "--footer-fg": c.footerText,
    "--font-display": fontVar(t.headingFont),
    "--font-heading": fontVar(t.headingFont),
    "--font-sans": fontVar(t.bodyFont),
    "--font-nav": fontVar(t.navFont),
    "--font-product": fontVar(t.productFont),
    "--font-button": fontVar(t.buttonFont),
    "--body-size": `${t.bodySize}px`,
    "--body-leading": t.lineHeight,
    "--heading-weight": t.headingWeight,
    "--heading-scale": t.headingScale,
    "--theme-heading-scale": t.headingScale,
    "--heading-tracking": `${t.headingTracking}em`,
    "--nav-tracking": `${t.navTracking}em`,
    "--btn-tracking": `${t.buttonTracking}em`,
    "--btn-transform": t.uppercaseButtons ? "uppercase" : "none",
    "--container-max": `${l.containerWidth}px`,
    "--radius": `${l.radius / 16}rem`,
    "--btn-radius": BUTTON_RADIUS[l.buttonShape],
    "--card-aspect": l.imageRatio.replace("/", " / "),
    "--section-scale": SPACING[l.sectionSpacing],
    "--header-h-desktop": `${l.headerHeightDesktop}px`,
    "--header-h-mobile": `${l.headerHeightMobile}px`,
  };
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}:${String(v).replace(/[;{}<>]/g, "")}`)
    .join(";");
  return `${scope}{${body}}`;
}
