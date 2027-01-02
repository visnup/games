import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// baked into both bundles, so a page compares the versions it was built with to /api/version's. The dev server skips Hard's hashes, which take seconds.
const versions = (phase: string) => execFileSync("node", ["src/version.ts", ...(phase === PHASE_DEVELOPMENT_SERVER ? ["--no-hard"] : [])], { encoding: "utf8" }).trim();

const config = (phase: string): NextConfig => ({
  devIndicators: false,
  allowedDevOrigins: ["box.home.arpa"],
  transpilePackages: ["kit"],
  outputFileTracingIncludes: { "/api/card": ["public/share-*", "public/prints/*", "public/tokens/*"] },
  typescript: { tsconfigPath: "tsconfig.build.json" },
  env: { VERSIONS: (process.env.VERSIONS ??= versions(phase)), BUILT: String(Date.now()) },
});
export default config;
