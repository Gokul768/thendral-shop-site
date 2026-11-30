import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  // Static export is required for Capacitor mobile builds in production,
  // but prohibited when using rewrites. In development mode, Next.js runs as a dynamic
  // server allowing rewrites to proxy API calls to the deployed backend, resolving browser CORS.
  ...(isDev ? {} : { output: "export" }),
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ["react-icons", "lucide-react", "date-fns"],
  },
  ...(isDev
    ? {
        async rewrites() {
          return [
            {
              source: "/api-proxy/:path*",
              destination: "https://api2.thendralbooking.com/:path*",
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;

