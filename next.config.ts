import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La agenda se lee siempre al momento y contiene datos personales: nada se guarda en caché.
  cacheComponents: false,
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
