import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  outputFileTracingRoot: path.resolve(__dirname, "../.."),
  transpilePackages: ["@twiggy/contracts", "@twiggy/shared"],
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1600, 1920],
    imageSizes: [64, 96, 128, 256, 384, 400, 600],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
};

nextConfig.rewrites = async () => {
  const apiOrigin = (
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:4000"
  ).replace(/\/+$/, "");
  return {
    beforeFiles: [],
    afterFiles: [
      { source: "/mcp", destination: `${apiOrigin}/mcp` },
      { source: "/mcp/:path*", destination: `${apiOrigin}/mcp/:path*` },
    ],
    fallback: [
      { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
    ],
  };
};

export default nextConfig;
