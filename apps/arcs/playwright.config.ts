import { config } from "kit/playwright.ts";

const { use, ...rest } = config(3050);

// the GPU draws the maps, except in Map.spec.ts, whose screenshots are from software. More pages at once slow each other past their time limits
export default { ...rest, fullyParallel: true, retries: 1, use: { ...use, trace: "on-first-retry", launchOptions: { args: ["--enable-gpu"] } }, workers: 5 };
