import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Sibling projects share the parent directory; pin tracing to this app so the
  // build does not adopt the parent workspace's lockfile as its root.
  outputFileTracingRoot: import.meta.dirname,
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },
};

export default nextConfig;
