/**
 * Where a search parts from a player. Medium plays every seat to Act `--act`, with one seat taking
 * `--fate` whenever offered. That seat then plays `--test` through the Act. At each of its decisions,
 * `--search` picks too, on a clone. Tallies the decisions where the two differ, by the kinds each
 * picked. `--moves` labels each move by the systems it adds to the seat's control. `--from` offsets the
 * seeds, so shards can run side by side. `--detail` labels influences, secures, seizes, plays and taxes
 * by what they act on. `--kept` completes the Fate's objective in the Act before, so the seat keeps it.
 * `node scripts/differ.ts --fate F2 --act 1 --search spaces16 --n 20`
 */
import { parseArgs } from "node:util";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { isGate, SYSTEMS } from "../src/map.ts";
import { fated } from "../src/fated.ts";
import { mulberry32, type Choice, type Policy } from "../src/game.ts";
import { player } from "./campaign.ts";

const { values: args } = parseArgs({
  options: {
    fate: { type: "string" },
    act: { type: "string", default: "1" },
    test: { type: "string", default: "fated" },
    search: { type: "string", default: "spaces16" },
    n: { type: "string", default: "20" },
    from: { type: "string", default: "0" },
    moves: { type: "boolean" },
    detail: { type: "boolean" },
    kept: { type: "boolean" },
  },
});
const fate = args.fate!;
const era = Number(args.act);
const n = Number(args.n);
const bot = fated();
const test = player(args.test);
const search = player(args.search);
const t: Record<string, number> = {};
const add = (k: string) => (t[k] = (t[k] ?? 0) + 1);
const label = (c: Campaign, o: Choice) => {
  const x = o as Choice & { system?: number; defender?: number; declare?: string | null; card?: unknown; imperial?: unknown };
  if (o.kind === "battle") return `battle vs ${x.defender === c.B ? "Blight" : x.defender === c.F ? "Free" : x.defender === c.E ? "Empire" : "player"}${x.imperial ? " imperial" : ""}`;
  if (o.kind === "move" && args.moves) {
    const m = o as Choice & { from: number; to: number; fresh: number };
    const ctl = (s: number) => c.controller(s);
    const after = c.clone();
    after.apply(o);
    const mine = (x: Campaign) => Array.from({ length: SYSTEMS }, (_, s) => x.controller(s)).filter((w) => w === me).length;
    const prey = c.fresh[m.to][c.B] + c.damaged[m.to][c.B] > 0 || c.buildings[m.to].some((b) => b?.owner === c.F);
    const imp = (o as { imperial?: number[] }).imperial?.[0] ? " imperial" : "";
    return `move${imp} ${mine(after) - mine(c)} control, to ${ctl(m.to) === null ? "none" : ctl(m.to) === me ? "mine" : ctl(m.to)! >= c.n ? "npc" : "rival"}${prey ? " prey" : ""}`;
  }
  if (o.kind === "lead") return `lead${x.declare ? " declaring" : ""}`;
  if (args.detail && (o.kind === "influence" || o.kind === "secure")) {
    const k = c.court[x.card as number];
    const attached = k && c.attachments.some((a) => a.under === k.card) ? "+attached" : "";
    return `${o.kind} ${k?.card.kind ?? "?"}${attached}`;
  }
  if (args.detail && (o.kind === "seize" || o.kind === "play")) {
    const card = x.card as { suit?: string; number?: number; faithful?: true } | undefined;
    return `${o.kind} ${(o as { mode?: string }).mode ?? ""} ${card?.suit ?? ""}${card?.faithful ? " faithful" : ""}`.replace(/ +/g, " ").trim();
  }
  if (args.detail && o.kind === "lodge") {
    const to = (o as { to: number }).to;
    const rank = c.players.map((p) => p.power).filter((p) => p > c.players[to].power).length;
    return `lodge to power rank ${rank}${to === c.hearth() ? " (hearth)" : ""}`;
  }
  if (args.detail && o.kind === "station") {
    const s = (o as { system: number }).system;
    const w = c.controller(s);
    const near = c.adj[s].some((t) => c.controller(t) === me);
    const blight = c.fresh[s][c.B] + c.damaged[s][c.B] > 0;
    const city = c.buildings[s].some((b) => b?.owner === me);
    return `station ${w === null ? "none" : w === me ? "mine" : w >= c.n ? "npc" : "rival"}${city ? " city" : ""}${blight ? " blight" : ""}${near ? " near" : ""}${isGate(s) ? " gate" : ""}`;
  }
  if (args.detail && o.kind === "anoint") return `anoint power rank ${c.players.filter((p) => p.power > c.players[(o as { seat: number }).seat].power).length}`;
  if (args.detail && o.kind === "slipstream") {
    const to = (o as { to: number }).to;
    return `slipstream to ${c.controller(to) === null ? "none" : c.controller(to) === me ? "mine" : "other"}`;
  }
  if (args.detail && o.kind === "tax") {
    const b = c.buildings[x.system!][(o as { slot: number }).slot];
    return `tax ${b?.owner === me ? "own" : b && b.owner < c.n ? "rival" : "free"} city`;
  }
  return o.kind;
};

let me = -1;
let runs = 0;
for (let i = Number(args.from); runs < n; i++) {
  const players = 3 + (i % 2);
  const seat = Math.floor(i / 2) % players;
  const pick: Policy = {
    choose: (g, d) => {
      const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === fate);
      return k >= 0 ? k : bot.choose(g, d);
    },
  };
  const rng = mulberry32(i);
  const dealt = shuffle(
    READY.filter((f) => f !== fate),
    rng,
  ).slice(0, players);
  if (READY.includes(fate)) dealt[seat] = fate;
  const g = new Campaign({ players, rng, fates: dealt, policies: Array.from({ length: players }, (_, s) => (s === seat ? pick : bot)) });
  let d = g.decision();
  for (; d && g.era < era; d = g.decision()) {
    if (args.kept && g.era === era - 1 && g.fate[seat] === fate) g.objective[seat] = 0;
    g.apply(d.options[g.policies[d.seat].choose(g, d)]);
  }
  for (; d && g.fate[seat] !== fate; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
  if (!d || g.fate[seat] !== fate) continue;
  runs++;
  me = seat;
  for (; d && g.era === era; d = g.decision()) {
    if (d.seat !== seat) {
      g.apply(d.options[bot.choose(g, d)]);
      continue;
    }
    const mine = test.choose(g, d);
    if (d.options.length > 1 && g.objective[seat] > 0) {
      const theirs = search.choose(g.clone(), d);
      add("decisions");
      if (theirs !== mine) add(`${label(g, d.options[mine])} -> ${label(g, d.options[theirs])}`);
    }
    g.apply(d.options[mine]);
  }
}
console.log(JSON.stringify(t));
