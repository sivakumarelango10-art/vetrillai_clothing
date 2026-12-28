import type { NextConfig } from "next";

const supabase = (() => {
  try {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url ? new URL(url) : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The whole draft is saved through a server action (default limit is 1 MB).
  // authInterrupts turns on forbidden(), used by the admin check in src/server/session.ts.
  experimental: { serverActions: { bodySizeLimit: "8mb" }, authInterrupts: true },
  images: {
    // Source photography tops out at 1200px (products) and 1920px (banners),
    // so larger generated widths would only upscale and waste bandwidth.
    deviceSizes: [360, 420, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [48, 64, 96, 128, 256, 384],
    qualities: [70, 75, 85],
    formats: ["image/avif", "image/webp"],
    // Assets in /public change only on redeploy; cache optimized variants for 30 days.
    minimumCacheTTL: 2592000,
    // Some networks (NAT64, common on mobile data) resolve Supabase to 64:ff9b::/96, which Next.js
    // blocks as a private address. Development only, and still limited to the host below.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    // CMS media uploaded to Supabase Storage (public bucket) when connected.
    remotePatterns: supabase ? [{ protocol: supabase.protocol === "http:" ? "http" : "https", hostname: supabase.hostname, port: supabase.port, pathname: "/storage/v1/object/public/**" }] : [],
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
