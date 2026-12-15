/**
 * Where a Fate's objective spaces come from. Medium plays every seat to Act `--act`, with one seat
 * taking `--fate` whenever offered. That seat then plays `--test` through the Act. Tallies each
 * advance by the `campaign.ts` line that made it, and the spaces left at each chapter's end.
 * `node scripts/sources.ts --fate F7 --act 1 --n 400`
 */
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { player } from "./campaign.ts";

const { values: args } = parseArgs({
  options: { fate: { type: "string" }, act: { type: "string", default: "1" }, test: { type: "string", default: "fated" }, n: { type: "string", default: "400" }, kept: { type: "boolean" } },
});
const fate = args.fate!;
const era = Number(args.act);
const n = Number(args.n);
const bot = fated();
const test = player(args.test);
const src = readFileSync(new URL("../src/campaign.ts", import.meta.url), "utf8").split("\n");
const t: Record<string, number> = {};
const add = (k: string, x = 1) => (t[k] = (t[k] ?? 0) + x);
let me = -1;
let on: Campaign | null = null;
const advance = Campaign.prototype.advance;
Campaign.prototype.advance = function (this: Campaign, seat: number, k: number, ...rest: unknown[]) {
  if (this === on && seat === me && this.era === era && ((rest[0] as number | undefined) ?? 1) === era && this.objective[seat] > 0 && k > 0) {
    const line = Number(new Error().stack!.split("\n")[2].match(/campaign\.ts:(\d+)/)?.[1] ?? 0);
    let at = line;
    while (at > 0 && !/^ {2}[a-zA-Z]+\(.*\) \{$/.test(src[at - 1])) at--;
    const where = `${line} ${at ? src[at - 1].trim().split("(")[0] : "?"}: ${src[line - 1]?.trim().slice(0, 60)}`;
    add(where, Math.min(k, this.objective[seat]));
  }
  return (advance as (...a: unknown[]) => void).call(this, seat, k, ...rest);
} as typeof advance;

let runs = 0;
let done = 0;
for (let i = 0; i < n * 4 && runs < n; i++) {
  const players = 3 + (i % 2);
  const seat = Math.floor(i / 2) % players;
  const pick: Policy = {
    choose: (g, d) => {
      const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === fate);
      return k >= 0 ? k : bot.choose(g, d);
    },
  };
  const rng = mulberry32(i);
  const dealt = READY.includes(fate)
    ? shuffle(
        READY.filter((f) => f !== fate),
        rng,
      ).slice(0, players)
    : shuffle(READY.slice(), rng).slice(0, players);
  if (READY.includes(fate)) dealt[seat] = fate;
  const g = new Campaign({ players, rng, fates: dealt, policies: Array.from({ length: players }, (_, s) => (s === seat ? pick : bot)) });
  try {
    let d = g.decision();
    for (; d && g.era < era; d = g.decision()) {
      if (args.kept && g.era === era - 1 && g.fate[seat] === fate) g.objective[seat] = 0;
      g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    }
    if (era === 1) for (; d && g.fate[seat] !== fate; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    if (!d || g.fate[seat] !== fate) continue;
    g.policies = g.policies.map((_, s) => (s === seat ? test : bot));
    me = seat;
    on = g;
    runs++;
    const start = g.objective[seat];
    add(" start", start);
    let ch = g.chapter;
    for (; d && g.era === era; d = g.decision()) {
      if (g.chapter !== ch) {
        add(` left after chapter ${ch}`, g.objective[seat]);
        ch = g.chapter;
      }
      g.apply(d.options[g.policies[d.seat].choose(g, d)]);
    }
    on = null;
    done += +(g.objective[seat] <= 0 || (g.era > era && g.fate[seat] === fate && era < 3));
  } catch (e) {
    if (process.env.DEBUG) console.error(e);
    on = null;
    add(" errors");
  }
}
console.log(`${runs} campaigns of ${args.test} as ${fate} in Act ${era}, ${done} complete. Spaces a campaign:`);
for (const [k, v] of Object.entries(t).sort((a, b) => b[1] - a[1])) console.log(`${(v / runs).toFixed(2).padStart(7)}  ${k}`);
