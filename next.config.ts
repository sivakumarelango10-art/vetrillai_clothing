import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The whole draft is saved through a server action (default limit is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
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
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : [],
  },
  // CMS content is read from the file system at runtime (see src/cms/repository/file.ts).
  outputFileTracingIncludes: {
    "/**": ["./content/**/*.json"],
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
