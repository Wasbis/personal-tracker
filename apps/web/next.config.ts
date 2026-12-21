import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Single .env lives at the repo root (see AGENTS.md). Next only reads apps/web/.env* by default,
// and @next/env caches the first load, so forceReload (4th arg) is required.
loadEnvConfig(
  path.resolve(process.cwd(), "../.."),
  process.env.NODE_ENV !== "production",
  console,
  true,
);

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  experimental: {
    // Visit photos arrive through a Server Action. Browsers shrink them first (photo-field.tsx), 6 photos fit easily.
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
