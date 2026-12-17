import type { NextConfig } from "next";

export default { devIndicators: false, allowedDevOrigins: ["box.home.arpa"], transpilePackages: ["kit"], typescript: { tsconfigPath: "tsconfig.build.json" } } satisfies NextConfig;
