// Prints this checkout's versions as JSON: the git commit, and for each kind of game a hash of
// the option lists along seeded games of random picks. An engine hash changes only when a change
// to the engine changes what a saved game of that kind replays to. next.config.ts reads it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Campaign } from "../src/campaign.ts";
import { Game, mulberry32 } from "../src/game.ts";

function engine(kind: "base" | "leaders" | "campaign", games: number) {
  const hash = createHash("sha256");
  for (let seed = 1; seed <= games; seed++) {
    const rng = mulberry32(seed);
    const players = kind === "campaign" ? 2 + (seed % 3) : 2 + (seed % 4);
    const g = kind === "campaign" ? new Campaign({ players, rng }) : new Game({ players, rng, leaders: kind === "leaders" });
    const pick = mulberry32(seed + 1e6);
    try {
      for (let d = g.decision(), n = 0; d && n < 5000; d = g.decision(), n++) {
        hash.update(`${d.seat} ${JSON.stringify(d.options)}\n`);
        g.apply(d.options[Math.floor(pick() * d.options.length)]);
      }
    } catch (e) {
      hash.update(String(e));
    }
  }
  return hash.digest("hex").slice(0, 12);
}

const git = (() => {
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
})();
console.log(JSON.stringify({ git: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || git, base: engine("base", 60), leaders: engine("leaders", 60), campaign: engine("campaign", 10) }));
