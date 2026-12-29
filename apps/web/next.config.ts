import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: ["@yap/brand", "@yap/db", "@yap/providers", "@yap/scene-schema", "@yap/timing"],
  // A self-contained server build (apps/web/.next/standalone) for the Docker image on our own server.
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
};

export default nextConfig;
