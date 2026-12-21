// @ts-check
import { defineConfig, fontProviders } from "astro/config";

// BASE_PATH lets the same build work on a sub-path (GitHub Pages: /coffee) or at the root (Vercel/Netlify).
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || "/",
  output: "static",
  trailingSlash: "ignore",
  build: { inlineStylesheets: "always" },
  image: { responsiveStyles: false },
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Pixelify Sans",
      cssVariable: "--font-pixel",
      weights: ["400", "600"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
    {
      provider: fontProviders.google(),
      name: "Nunito",
      cssVariable: "--font-round",
      weights: ["500", "700", "800"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-rounded", "system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Instrument Serif",
      cssVariable: "--font-serif",
      weights: ["400"],
      styles: ["italic"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "serif"],
    },
  ],
});
