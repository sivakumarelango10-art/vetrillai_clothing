import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Source photography tops out at 1200px (products) and 1920px (banners),
    // so larger generated widths would only upscale and waste bandwidth.
    deviceSizes: [360, 420, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [48, 64, 96, 128, 256, 384],
    qualities: [70, 75, 85],
    formats: ["image/avif", "image/webp"],
    // Assets in /public change only on redeploy; cache optimized variants for 30 days.
    minimumCacheTTL: 2592000,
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
