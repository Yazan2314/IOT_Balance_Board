import type { NextConfig } from "next";

// The build is only files (folder "out"). The Python server shows them under http://localhost:8765/app/
// In development (npm run dev) the page asks the Python server through these rewrites.
const PYTHON = "http://127.0.0.1:8765";
const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  basePath: "/app",
  ...(dev
    ? { rewrites: async () => ["/api/:path*", "/data", "/size", "/tare", "/test/:path*", "/app/live-data", "/lexend.woff2"].map((source) => ({ source, destination: PYTHON + source, basePath: false as const })) }
    : { output: "export" as const }),
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
