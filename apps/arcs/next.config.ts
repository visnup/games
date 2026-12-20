import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

// baked into both bundles, so a page compares the versions it was built with to /api/version's
const versions = execFileSync("node", ["scripts/version.ts"], { encoding: "utf8" }).trim();

export default {
  devIndicators: false,
  allowedDevOrigins: ["box.home.arpa"],
  transpilePackages: ["kit"],
  typescript: { tsconfigPath: "tsconfig.build.json" },
  env: { VERSIONS: versions },
} satisfies NextConfig;
