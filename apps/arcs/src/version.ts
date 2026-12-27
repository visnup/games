// Prints this checkout's versions as JSON: the git commit, the engine (`engines/`), and for each bot
// online a hash of its picks. A bot's hash changes when it picks differently. `--no-hard` skips Hard's, which take
// seconds. next.config.ts reads it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Campaign } from "./campaign.ts";
import { campaignExpert } from "./campaign-search.ts";
import { easy } from "./easy.ts";
import { fated } from "./fated.ts";
import { type Decision, Game, mulberry32 } from "./game.ts";
import { defaultPolicy, sensible } from "./players.ts";
import { expert } from "./search.ts";
import { ENGINE } from "./stretches.ts";

/** A hash of the picks `policy` makes in every seat of seeded games, up to `picks` of them. Hard's searches cost about 13 ms a pick, and the campaign's about 110 ms. */
function bot(policy: { choose(g: Game, d: Decision): number }, campaign: boolean, picks: number) {
  const hash = createHash("sha256");
  let n = 0;
  for (let seed = 1; n < picks; seed++) {
    const rng = mulberry32(seed);
    const players = 2 + (seed % 3);
    const g = campaign ? new Campaign({ players, rng }) : new Game({ players, rng, leaders: seed % 4 === 0 });
    for (let d = g.decision(); d && n < picks; d = g.decision(), n++) {
      const i = sensible(policy).choose(g.clone(), d);
      hash.update(`${i};`);
      g.apply(d.options[i]);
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
console.log(
  JSON.stringify({
    git: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || git,
    engine: ENGINE,
    ...{ base: ENGINE, leaders: ENGINE, campaign: ENGINE }, // pages open since before 2026-12-26 reload when these change
    easy: bot(easy, false, 4000),
    medium: bot(defaultPolicy, false, 4000),
    "campaign medium": bot(fated(), true, 300),
    ...(!process.argv.includes("--no-hard") && { hard: bot(expert, false, 60), "campaign hard": bot(campaignExpert, true, 15) }),
  }),
);
