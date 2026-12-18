import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Старая вкладка «График» стала экраном «Болезнь».
  async redirects() {
    return [{ source: "/c/:childId/chart", destination: "/c/:childId/illness", permanent: false }];
  },
  experimental: {
    // Фото к записям: телефон уменьшает их сам, но оставляем запас.
    serverActions: { bodySizeLimit: "12mb" },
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
