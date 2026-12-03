import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["test.aiempie.cloud", "test.aiempie.com"],
  /* config options here */
  experimental: {
    agentFeedback: true,
    serverActions: { allowedOrigins: ["test.aiempie.com", "test.aiempie.cloud"], bodySizeLimit: "6mb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
