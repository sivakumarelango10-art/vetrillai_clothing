import { Bodoni_Moda, Cormorant_Garamond, DM_Sans, DM_Serif_Display, Inter, Jost, Manrope, Playfair_Display } from "next/font/google";

/* Controlled font library for the storefront theme. Only the default pair is
   preloaded; other fonts download only when a theme actually uses them. */

const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap" });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap", preload: false });
const bodoni = Bodoni_Moda({ variable: "--font-bodoni", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap", preload: false });
const dmserif = DM_Serif_Display({ variable: "--font-dmserif", subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], display: "swap", preload: false });
const dmsans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", preload: false });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", preload: false });
const jost = Jost({ variable: "--font-jost", subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", preload: false });

export const fontVariables = [cormorant, manrope, playfair, bodoni, dmserif, dmsans, inter, jost].map((f) => f.variable).join(" ");
