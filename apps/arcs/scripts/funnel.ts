/**
 * Where a Fate's objective engine breaks. Medium plays every seat to Act `--act`, with one seat
 * taking `--fate` whenever offered, then `--test` plays it through the Act. For each source on the
 * Fate's sheet (`sheets.ts`) it prints the spaces the source gave, the triggers it had, how many
 * triggers passed each link in order, and its capacity: the spaces it would give if every link held.
 * `--grant <link>` makes the links whose names contain it true from the seat's first turn.
 * `--picks` also prints how many of the seat's decisions offered each kind of choice, and how often it took one.
 * `node scripts/funnel.ts --fate F7 --act 1 --n 400 [--grant winning] [--picks]`
 */
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import { mulberry32, type Choice, type Policy } from "../src/game.ts";
import { player } from "./campaign.ts";
import { SHEETS } from "./sheets.ts";

type Tally = Record<string, number>;
const src = readFileSync(new URL("../src/campaign.ts", import.meta.url), "utf8").split("\n");
const method = (line: number) => {
  let at = line;
  while (at > 0 && !/^ {2}[a-zA-Z]+\(.*\)(: [^{]*)? \{$/.test(src[at - 1])) at--;
  return at ? src[at - 1].trim().split("(")[0] : "?";
};

let on: Campaign | null = null;
let me = -1;
let era = 1;
let t: Tally = {};
const add = (k: string, x = 1) => (t[k] = (t[k] ?? 0) + x);
const context: string[] = [];

const { advance, apply, auto, intermission } = Campaign.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
Object.assign(Campaign.prototype, {
  /** The Act ends here: its Resolution and the Intermission's Edicts aren't the Fate's chances. */
  intermission(this: Campaign, ...a: unknown[]) {
    if (this === on && this.era === era) on = null;
    return intermission.call(this, ...a);
  },
  advance(this: Campaign, seat: number, k: number, ...rest: unknown[]) {
    if (this === on && seat === me && this.era === era && ((rest[0] as number | undefined) ?? 1) === era && this.objective[seat] > 0 && k > 0) {
      const line = Number(new Error().stack!.split("\n")[2].match(/campaign\.ts:(\d+)/)?.[1] ?? 0);
      const at = method(line);
      const via = context.at(-1) ?? "";
      const k2 = Math.min(k, this.objective[seat]);
      const s = SHEETS[`${this.fate[seat]}|${era}`]?.find((s) => s.at === at && (!s.via || s.via.includes(via)) && (!s.part || s.part === rest[1]));
      add(s ? `spaces|${s.name}` : `other|${line} ${at} via ${via || "-"}`, k2);
    }
    return advance.call(this, seat, k, ...rest);
  },
  apply(this: Campaign, c: Choice) {
    if (this !== on) return apply.call(this, c);
    context.push(c.kind);
    try {
      return apply.call(this, c);
    } finally {
      context.pop();
    }
  },
  auto(this: Campaign, task: { t: string }) {
    if (this !== on) return auto.call(this, task);
    // with The Arbiter held, `endChapter` runs first for its gifts alone, then again to score
    const gifts = task.t === "endChapter" && !this.arbitrated && this.players.some((p) => this.has(p, "F2403"));
    if (!gifts) fire(this, (tr) => "task" in tr && tr.task === task.t);
    context.push(task.t);
    try {
      return auto.call(this, task);
    } finally {
      context.pop();
    }
  },
});

/** Counts each source's trigger that `match` picks out, and the links that held then. */
function fire(g: Campaign, match: (tr: (typeof SHEETS)[string][number]["trigger"]) => boolean) {
  for (const s of SHEETS[`${g.fate[me]}|${era}`] ?? []) {
    if (!match(s.trigger)) continue;
    add(`triggers|${s.name}`);
    add(`capacity|${s.name}`, s.per(g, me));
    let all = true;
    s.links.forEach((l, i) => {
      let ok = false;
      try {
        ok = l.holds(g, me);
      } catch {
        // a link may read what an earlier one checked
      }
      if (ok) add(`alone|${s.name}|${i}`);
      if ((all &&= ok)) add(`link|${s.name}|${i}`);
    });
  }
}

export function run(fate: string, act: number, test: string, grants: string[], counts: number[], seed: number, n: number): Tally {
  era = act;
  t = {};
  const bot = fated();
  const tested = player(test);
  const sheet = SHEETS[`${fate}|${act}`] ?? [];
  for (let i = 0, runs = 0; i < n * 4 && runs < n; i++) {
    const players = counts[i % counts.length];
    const seat = Math.floor(i / counts.length) % players;
    const pick: Policy = {
      choose: (g, d) => {
        const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === fate);
        return k >= 0 ? k : bot.choose(g, d);
      },
    };
    const rng = mulberry32(seed * 100_003 + i);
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
      for (; d && g.era < act; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      if (act === 1) for (; d && g.fate[seat] !== fate; d = g.decision()) g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      if (!d || g.fate[seat] !== fate) continue;
      g.policies = g.policies.map((_, s) => (s === seat ? tested : bot));
      me = seat;
      on = g;
      runs++;
      add("campaigns");
      add("start", g.objective[seat]);
      let ch = g.chapter;
      let turn = g.turn;
      let granted = false;
      let left = g.objective[seat];
      for (; d && g.era === act; d = g.decision()) {
        left = g.objective[seat];
        if (on === g) {
          if (g.chapter !== ch) {
            fire(g, (tr) => "chapter" in tr);
            ch = g.chapter;
          }
          if (g.turn && g.turn !== turn && g.turn.seat === seat) {
            turn = g.turn;
            if (!granted) for (const s of sheet) for (const l of s.links) if (l.grant && grants.some((x) => l.name.includes(x))) l.grant(g, seat);
            granted = true;
            fire(g, (tr) => "turn" in tr);
          }
          if (d.seat === seat) {
            fire(g, (tr) => "offered" in tr && d!.options.some((o) => o.kind === tr.offered && (!tr.ok || tr.ok(o, g))));
            for (const k of new Set(d.options.map((o) => o.kind))) add(`offered|${k}`);
          }
        }
        const c = d.options[g.policies[d.seat].choose(g, d)];
        if (on === g && d.seat === seat) add(`picked|${c.kind}`);
        g.apply(c);
      }
      on = null;
      if (g.era === act) left = g.objective[seat];
      add("left", Math.max(0, left));
      add("complete", +(left <= 0));
    } catch (e) {
      if (process.env.DEBUG) console.error(e);
      on = null;
      add("errors");
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      fate: { type: "string" },
      act: { type: "string", default: "1" },
      test: { type: "string", default: "fated" },
      n: { type: "string", default: "400" },
      grant: { type: "string", default: "" },
      picks: { type: "boolean" },
      players: { type: "string", default: "3,4" },
    },
  });
  const fate = args.fate!;
  const act = Number(args.act);
  const grants = args.grant ? args.grant.split(",") : [];
  const r = await parallel<Tally>(new URL(import.meta.url).pathname, "run", [fate, act, args.test, grants, args.players.split(",").map(Number)], Number(args.n));
  const runs = r.campaigns ?? 0;
  const per = (k: string) => ((r[k] ?? 0) / runs).toFixed(2).padStart(6);
  const name = [...FATES, ...B_FATES, ...C_FATES].find((f) => f.id === fate)?.name ?? fate;
  console.log(`${runs} campaigns of ${args.test} as ${name} in Act ${act}${grants.length ? `, granting ${grants.join(", ")}` : ""}${r.errors ? `, ${r.errors} errors` : ""}`);
  console.log(`complete ${((100 * (r.complete ?? 0)) / runs).toFixed(1)}%, spaces ${per("start")} to start, ${per("left")} left`);
  for (const s of SHEETS[`${fate}|${act}`] ?? []) {
    const tr = r[`triggers|${s.name}`] ?? 0;
    console.log(`\n${s.name}\n${per(`spaces|${s.name}`)}  spaces, of capacity ${per(`capacity|${s.name}`).trim()}\n${per(`triggers|${s.name}`)}  triggers`);
    let flagged = false;
    s.links.forEach((l, i) => {
      const k = r[`link|${s.name}|${i}`] ?? 0;
      const prev = i ? (r[`link|${s.name}|${i - 1}`] ?? 0) : tr;
      const dead = !flagged && prev > 0 && k / prev < 0.3;
      if (dead) flagged = true;
      console.log(`${per(`link|${s.name}|${i}`)}  ${l.name}${prev ? ` (${Math.round((100 * k) / prev)}%, ${Math.round((100 * (r[`alone|${s.name}|${i}`] ?? 0)) / tr)}% alone)` : ""}${dead ? "  ◀ dead link" : ""}`);
    });
    const passed = r[`link|${s.name}|${s.links.length - 1}`] ?? 0;
    if (passed) console.log(`${((r[`spaces|${s.name}`] ?? 0) / passed).toFixed(2).padStart(6)}  spaces a trigger that passed every link: near 0, the bot declines the play`);
  }
  if (args.picks) {
    console.log("\nEach kind of choice: decisions offering it, and times picked, a campaign");
    for (const [k, v] of Object.entries(r)
      .filter(([k]) => k.startsWith("offered|"))
      .sort((a, b) => b[1] - a[1]))
      console.log(`${(v / runs).toFixed(1).padStart(6)} ${per(`picked|${k.slice(8)}`)}  ${k.slice(8)}`);
  }
  const other = Object.entries(r).filter(([k]) => k.startsWith("other|"));
  if (other.length) {
    console.log("\nSpaces from sources not on the sheet");
    for (const [k, v] of other.sort((a, b) => b[1] - a[1])) console.log(`${(v / runs).toFixed(2).padStart(6)}  ${k.slice(6)}`);
  }
}
