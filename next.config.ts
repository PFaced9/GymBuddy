import type { NextConfig } from "next";

/** `npm run build:native` sets this: a fully static export that Capacitor bundles into the Android app. */
const native = process.env.BUILD_TARGET === "native";

const nextConfig: NextConfig = {
  ...(native
    ? {
        // Static export doesn't support cacheComponents yet. The app is entirely client-rendered, so nothing depends on it.
        output: "export",
        distDir: ".next-native", // keep the web build (.next) and the app build apart
        images: { unoptimized: true },
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
        async headers() {
          return [
            // The worker script must never be served stale, or fixes can't reach installed copies.
            { source: "/sw.js", headers: [
              { key: "Content-Type", value: "application/javascript; charset=utf-8" },
              { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
              { key: "X-Content-Type-Options", value: "nosniff" },
            ] },
          ];
        },
      }),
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
