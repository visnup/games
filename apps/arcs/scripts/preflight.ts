// Before an engine push: replays production's live games, those not over with a pick in the last 2
// days, or the last 7 with two or more people, each pick on the engine that made it, and has this
// checkout take them over, with its bots playing any bot turn that's up. Exits 1 if any game breaks.
// Reads only those games, through `games:live`, not an export.
// `pnpm preflight`. `--deployment ""` reads the deployment the CLI picks: the local backend here, and production
// through the deploy key in Vercel's build, which runs this before `convex deploy`. `--hours` sets a solo game's window.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { campaignExpert } from "../src/campaign-search.ts";
import { easy } from "../src/easy.ts";
import { expert } from "../src/search.ts";
import type { Stretch } from "../src/stretches.ts";
import { check, type Problem, report, type Saved } from "./export.ts";

const { values: args } = parseArgs({ options: { deployment: { type: "string", default: "visnup:arcs:prod" }, hours: { type: "string", default: "48" } } });
const live: { game: Saved; log: number[]; engines?: Stretch[] }[] = JSON.parse(
  execFileSync("pnpm", ["exec", "convex", "run", ...(args.deployment ? ["--deployment", args.deployment] : []), "games:live", JSON.stringify({ hours: Number(args.hours) })], { encoding: "utf8", maxBuffer: 1 << 28 }),
);
const start = Date.now();
const problems: Problem[] = [];
for (const [k, { game, log, engines }] of live.entries()) {
  if (k % 10 === 0 && k) process.stderr.write(`preflight: ${k} of ${live.length} after ${Math.round((Date.now() - start) / 1e3)}s\n`);
  problems.push(...(await check(game, log, engines, { easy, hard: expert, "campaign hard": campaignExpert })));
}
// a bot's turn the server hasn't taken yet is usually one it's taking right now
const broken = problems.filter((p) => p.kind !== "bot turn not taken");
const bots = problems.filter((p) => p.kind === "bot turn not taken" && !broken.some((b) => b.game === p.game)).length;
console.log(`${live.length} live games, ${new Set(broken.map((p) => p.game._id)).size} broken, ${bots} bot turns played, in ${((Date.now() - start) / 1e3).toFixed(1)} s\n`);
report(problems);
process.exitCode = broken.length ? 1 : 0;
