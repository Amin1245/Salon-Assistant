import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Local development serves the platform and salon subdomains on lvh.me (resolves to 127.0.0.1).
  // This only affects `next dev`; production builds ignore it.
  allowedDevOrigins: ["lvh.me", "*.lvh.me"],
};

export default nextConfig;
