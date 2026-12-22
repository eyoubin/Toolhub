import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Classic static rendering: unknown tool slugs must return real 404
     statuses (Cache Components' PPR shell would stream them as 200). */
  cacheComponents: false,
  experimental: {
    turbopackClientSideNestedAsyncChunking: true,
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
