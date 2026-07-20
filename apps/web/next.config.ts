import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@demo/shared-types"]
};

export default nextConfig;
