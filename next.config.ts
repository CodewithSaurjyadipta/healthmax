import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  allowedDevOrigins: ["192.168.1.38", "*.local"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
