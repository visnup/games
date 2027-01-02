import type { play, save } from "../src/frozen.ts";

// Written by scripts/freeze.ts, oldest first.
export const ENGINES: Record<string, () => Promise<{ play: typeof play; save: typeof save }>> = {
  "1ccbba6b28f5": () => import("./1ccbba6b28f5.js") as never,
  "de6209e03b67": () => import("./de6209e03b67.js") as never,
  "96771e4e3cfa": () => import("./96771e4e3cfa.js") as never,
  "6b6e20137b0d": () => import("./6b6e20137b0d.js") as never,
  "9fb99a59beab": () => import("./9fb99a59beab.js") as never,
  "ae06cea651c1": () => import("./ae06cea651c1.js") as never,
  "8c5b52d7596d": () => import("./8c5b52d7596d.js") as never,
  "79566c6a8665": () => import("./79566c6a8665.js") as never,
  "7c8a2c0c673d": () => import("./7c8a2c0c673d.js") as never,
  "a29b3b79c536": () => import("./a29b3b79c536.js") as never,
  "0ef3d5f3aa2c": () => import("./0ef3d5f3aa2c.js") as never,
  "6fa81e73afbe": () => import("./6fa81e73afbe.js") as never,
  "c7ca8a361060": () => import("./c7ca8a361060.js") as never,
  "cec3b0e5fdd2": () => import("./cec3b0e5fdd2.js") as never,
  "628ac3ea03be": () => import("./628ac3ea03be.js") as never,
  "8d8cd704db96": () => import("./8d8cd704db96.js") as never,
  "c078c6c87b6e": () => import("./c078c6c87b6e.js") as never,
  "63cb7799ad69": () => import("./63cb7799ad69.js") as never,
  "62e22c3de504": () => import("./62e22c3de504.js") as never,
  "703b1c247648": () => import("./703b1c247648.js") as never,
  "d9541c7868fa": () => import("./d9541c7868fa.js") as never,
  "ceac9b61079d": () => import("./ceac9b61079d.js") as never,
  "8d6e14f87581": () => import("./8d6e14f87581.js") as never,
};
