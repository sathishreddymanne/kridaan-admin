import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Test mode only: let a phone open the dev server through home Wi-Fi (http://192.168.1.7:3000)
  // or an ngrok tunnel. Without this, Next.js blocks the page scripts and nothing can be tapped.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.ngrok-free.dev", "*.ngrok-free.app", "*.ngrok.app", "*.ngrok.dev", "*.ngrok.io"],
  experimental: {
    serverActions: {
      // photos are resized in the browser first (≈200–600 KB each); stay under Vercel's 4.5 MB request cap
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
