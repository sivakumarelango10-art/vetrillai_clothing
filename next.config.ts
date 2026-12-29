import { hkdfSync } from "node:crypto";
import type { NextConfig } from "next";
import SIZES from "./src/lib/image-sizes.json";

/*
 * Next.js names server actions after this key and makes up a new one for a build, so after a deployment every
 * page that was still open called actions that no longer existed ("Failed to find Server Action"). Deriving it from
 * a secret this server already has keeps the names the same. It can still be set by hand.
 */
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY && secret) {
  process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY = Buffer.from(hkdfSync("sha256", secret, "", "next-server-actions", 32)).toString("base64");
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The whole draft is saved through a server action (default limit is 1 MB).
  // authInterrupts turns on forbidden(), used by the admin check in src/server/session.ts.
  experimental: { serverActions: { bodySizeLimit: "8mb" }, authInterrupts: true },
  images: {
    // Ready-made sizes instead of resizing on request: see the loader.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    imageSizes: SIZES.small,
    deviceSizes: [...SIZES.large, SIZES.full],
  },
  // CMS content is read from the file system at runtime (see src/cms/repository/file.ts).
  outputFileTracingIncludes: {
    "/**": ["./content/**/*.json"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The admin's live preview shows the store in a frame, so only this site may frame it.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Photos keep their name for life (a new photo gets a new name), so browsers may keep them for a month.
      { source: "/:dir(assets|sized)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }] },
      // Browsers must check for a newer page after publishing. Vercel already sends this; a plain Node server
      // would let them reuse an old copy. Private pages keep the stricter "no-store" from Next.js.
      ...(process.env.VERCEL
        ? []
        : [{ source: "/((?!_next/|api/|account|admin|checkout|login|register|forgot-password|reset-password|auth/|.*\\..*).*)", headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] }]),
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // Uploads added after the build aren't static files yet — serve them from disk.
      fallback: [{ source: "/uploads/:path*", destination: "/api/media/:path*" }],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
