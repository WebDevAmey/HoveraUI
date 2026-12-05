import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    // The sounds gallery is a static page in public/sounds.
    return [{ source: "/sounds", destination: "/sounds/index.html" }];
  },
  async redirects() {
    return [
      { source: "/docs", destination: "/docs/introduction", permanent: false },
      { source: "/docs/:slug((?!introduction|installation|tokens|faq|changelog)[^/]+)", destination: "/components/:slug", permanent: true },
      { source: "/changelog", destination: "/docs/changelog", permanent: true },
    ];
  },
};

export default nextConfig;
