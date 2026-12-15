/**
 * Campaigns with `--test` in one seat, turning with each game, and Medium in the rest, at 2, 3 and
 * 4 players in turn. Prints the test seat's wins as a multiple of a fair share, and for each Act's
 * Fates how often their holders win the campaign and complete the Act's objective, for the test seat
 * and the field, and the objective spaces left at the Act's end. An Act III objective counts as
 * complete only for the winner.
 * `--test` is `medium`, `fated`, `fated-<step>` without one of its steps, `PLAYER`'s, its own or
 * Medium's, or `fated+<step>+…` with trial steps. `bare` is `fated` without `PLAYER`'s steps.
 * `spaces16` is the search scored by spaces left, the ceiling test. `spaces16x10` scores a space at 10
 * points of win chance instead of 1,000. `spaces16a` races battles with assault dice too.
 * `search16` is the online Hard on 16 redeals, and `search16+<step>` searches over `fated` with those
 * trial steps.
 * `--field` plays the other seats the same way as `--test` does, `medium` by default.
 * `--fate F3` seats that A Fate in the test seat, and others the rest. A B or C Fate there means
 * the test seat picks it whenever it's offered. `--fate F7,F11` does both.
 * `--from 1000` starts the seeds past 1000, for more campaigns that don't repeat a run's.
 * `--field passive` is `fated` that never battles the Planet Breaker or moves onto its Fragments.
 * Each run also saves a `Row` per campaign to `dataset/runs/<time>-<test>-<field>/`.
 * `node scripts/campaign.ts --test fated --n 20000`
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import { fated, PLAYER, SLOW } from "../src/fated.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { campaignSearch, deny, spaces, swallowed } from "../src/search.ts";
import { AMBITIONS } from "../src/cards.ts";
import { RESOURCES } from "../src/map.ts";
import { features } from "../src/value.ts";

type Tally = Record<string, number>;

/**
 * One campaign, as a line of `<seed>.jsonl.gz`. To replay campaign `i`, run `campaigns` at the
 * `meta.json` commit with its arguments and that file's seed, through campaign `i`. `acts[a]` holds each seat's Fate, whether it completed and the objective
 * spaces left. `offered` holds each pick of Fates: what each seat was offered. `chapters` holds a row at each chapter's end, the last one included: `declared` and `counts` (each seat's
 * count for each of `AMBITIONS`) just before scoring. Then, per seat, `value.ts`'s `features`, the
 * resources in its slots for each of `RESOURCES`, and `favors[seat]` after scoring.
 */
export type Row = {
  i: number;
  players: number;
  me: number;
  winner: number | null;
  power: number[];
  acts: { fate: (string | null)[]; done: boolean[]; left: number[] }[];
  offered: string[][][];
  chapters: { era: number; chapter: number; declared: string[]; counts: number[][]; seats: { f: number[]; res: number[]; favors: number[] }[] }[];
};

function seats(g: Campaign) {
  return g.players.map((p, s) => ({ f: features(g, s), res: RESOURCES.map((r) => p.slots.filter((x) => x === r).length), favors: g.favors[s].slice() }));
}

function standing(g: Campaign) {
  return { declared: g.markers.flatMap((m) => (m.box ? [m.box] : [])), counts: g.players.map((p) => AMBITIONS.map((a) => g.count(a, p))) };
}

/** `Row`'s `chapters` for `g`. Call `see` before each decision, and `end` after the last one. */
export function chapters(g: Campaign) {
  const rows: Row["chapters"] = [];
  let [era, chapter, before] = [g.era, g.chapter, standing(g)];
  return {
    rows,
    see() {
      if (g.era !== era || g.chapter !== chapter) {
        rows.push({ era, chapter, ...before, seats: seats(g) });
        [era, chapter] = [g.era, g.chapter];
      }
      before = standing(g);
    },
    end: () => void rows.push({ era, chapter, ...before, seats: seats(g) }),
  };
}

/** A new `dataset/runs/<time>-<name>/` with a `meta.json` of the commit and `args`. */
export function runs(script: string, name: string, args: object) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
  const dir = new URL(`../dataset/runs/${stamp}-${name.replaceAll(",", "+")}${process.env.HRF ? "-hrf" : ""}${process.env.KIT ? "-kit" : ""}`, import.meta.url).pathname;
  mkdirSync(dir, { recursive: true });
  const git = (c: string) => execSync(`git ${c}`, { cwd: new URL(".", import.meta.url), encoding: "utf8" }).trim();
  writeFileSync(
    `${dir}/meta.json`,
    JSON.stringify(
      { script, ...args, ...(process.env.HRF ? { hrf: true } : {}), ...(process.env.KIT ? { kit: true } : {}), commit: git("rev-parse HEAD"), dirty: git("status --porcelain -- . ../../packages") !== "" },
      null,
      2,
    ) + "\n",
  );
  return dir;
}

/** Writes a chunk's rows to `<dir>/<seed>.jsonl.gz`. */
export function save(dir: string, seed: number, rows: object[]) {
  writeFileSync(`${dir}/${seed}.jsonl.gz`, gzipSync(rows.map((r) => JSON.stringify(r) + "\n").join("")));
}

/** A player by its name on the command line. */
export function player(name: string): Policy {
  if (name === "medium") return defaultPolicy;
  if (name === "fated") return fated();
  if (name === "bare") return fated(PLAYER);
  if (name.startsWith("fated-")) {
    const [drop, ...add] = name.slice(6).split("+");
    return fated(drop.split(","), add);
  }
  if (name.startsWith("fated+")) return fated(undefined, name.slice(6).split("+"));
  if (name.startsWith("spaces")) {
    const [knobs, ...add] = name.slice(6).split("+");
    const [deals, weight] = knobs.replace(/a$/, "").split("x").map(Number);
    const base = fated(undefined, add);
    const search = campaignSearch(base, deals || 64, spaces(weight || 1000), knobs.endsWith("a"), fated(SLOW, add));
    return search;
  }
  if (name === "oldhard") return campaignSearch(fated(PLAYER), 16);
  if (name.startsWith("search")) {
    const [deals, ...add] = name.replace(/^searchv?/, "").split("+");
    return campaignSearch(fated(undefined, add), Number(deals) || 64, undefined, false, fated(SLOW, add));
  }
  if (name.startsWith("deny")) {
    const [knobs, ...add] = name.slice(4).split("+");
    const [deals, weight] = knobs.split("x").map(Number);
    return campaignSearch(fated(undefined, add), deals || 16, deny(weight || 2), false, fated(SLOW, add));
  }
  if (name === "passive") return passive(fated());
  throw new Error(`no player ${name}`);
}

/** `base`, never battling the Planet Breaker or moving onto a Fragment or the Hammer, when it has another option. */
function passive(base: Policy): Policy {
  return {
    choose(g, d) {
      const c = g as Campaign;
      const pb = c.fate.indexOf("F11");
      if (pb < 0 || d.seat === pb) return base.choose(g, d);
      const keep = d.options.flatMap((o, i) => ((o.kind === "battle" && o.defender === pb) || (o.kind === "move" && (c.fragments.includes(o.to) || o.to === c.hammer)) ? [] : [i]));
      if (!keep.length || keep.length === d.options.length) return base.choose(g, d);
      return keep[base.choose(g, { ...d, options: keep.map((i) => d.options[i]) })];
    },
  };
}

export function campaigns(test: string, fate: string, field: string, dir: string, from: number, seed: number, n: number): Tally {
  seed += from;
  const rng = mulberry32(seed);
  const base = player(test);
  const others = player(field);
  const list = fate.split(",");
  const seated = list.find((f) => READY.includes(f));
  const forced = list.filter((f) => f && f !== seated);
  const a: Policy = !forced.length
    ? base
    : {
        choose(g, d) {
          const i = d.options.findIndex((c) => c.kind === "fate" && forced.includes(c.fate));
          return i < 0 ? base.choose(g, d) : i;
        },
      };
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  const rows: Row[] = [];
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const me = Math.floor(i / 3) % players;
    const fates = seated
      ? shuffle(
          READY.filter((f) => f !== seated),
          rng,
        ).slice(0, players)
      : undefined;
    if (fates) fates[me] = seated!;
    const g = new Campaign({ players, rng, fates, policies: Array.from({ length: players }, (_, s) => (s === me ? a : others)) });
    // each Act's Fates and whether their objectives completed, read at its Intermission
    const acts: Row["acts"] = [];
    const ch = chapters(g);
    const offered: Row["offered"] = [];
    const failed = swallowed.n;
    try {
      for (let d = g.decision(); d; d = g.decision()) {
        ch.see();
        if (d.options[0].kind === "fate" && JSON.stringify(offered.at(-1)) !== JSON.stringify(g.offered)) offered.push(g.offered.map((o) => o.slice()));
        if (g.era < 3 && g.chapter > 3 && !acts[g.era - 1]) {
          acts[g.era - 1] = { fate: g.fate.slice(), done: g.objective.map((o) => !o), left: g.objective.slice() };
          if (g.era === 2 && g.fate[me] === "F11") add(`hammer|${g.broken.length ? "broken" : g.hammer !== null ? "prepared" : g.hammers}`, 1);
        }
        const pick = g.policies[d.seat].choose(g, d);
        if (d.seat === me)
          for (const kind of new Set(d.options.map((c) => c.kind)))
            for (const k of [`kind|${g.era}|${g.fate[me]}|${kind}`, `kind|all|${kind}`]) {
              add(`${k}|o`, 1);
              add(`${k}|t`, +(d.options[pick].kind === kind));
            }
        g.apply(d.options[pick]);
      }
      ch.end();
    } catch (e) {
      console.error(
        `chunk ${seed - from}, campaign ${i}, era ${g.era}, chapter ${g.chapter}, stack ${g.stack
          .slice(-4)
          .map((t) => JSON.stringify(t))
          .join(" ")}:`,
        e,
      );
      add("errors", 1);
      continue;
    }
    add("games", 1);
    add("swallowed", swallowed.n - failed);
    add("share", g.winner === me ? players : 0);
    add("share2", g.winner === me ? players ** 2 : 0);
    if (g.era === 3) acts[2] = { fate: g.fate.slice(), done: g.objective.map((o, seat) => g.winner === seat && !o), left: g.objective.slice() };
    acts.forEach(({ fate, done, left }, act) =>
      fate.forEach((f, seat) => {
        const k = `${seat === me ? "test" : "field"}|${act + 1}|${f}`;
        add(`${k}|n`, 1);
        add(`${k}|win`, +(g.winner === seat));
        add(`${k}|done`, +done[seat]);
        add(`${k}|left`, left[seat]);
      }),
    );
    rows.push({ i, players, me, winner: g.winner, power: g.players.map((p) => p.power), acts, offered, chapters: ch.rows });
  }
  save(dir, seed, rows);
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "20000" },
      test: { type: "string", default: "fated" },
      fate: { type: "string", default: "" },
      field: { type: "string", default: "medium" },
      from: { type: "string", default: "0" },
    },
  });
  const dir = runs("campaign.ts", [args.test, args.field, args.fate].filter(Boolean).join("-"), args);
  const t = await parallel<Tally>(import.meta.url, "campaigns", [args.test, args.fate, args.field, dir, Number(args.from)], Number(args.n), (a, b) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
    return a;
  });
  const get = (k: string) => t[k] ?? 0;
  const games = get("games");
  const share = get("share") / games;
  const se = Math.sqrt((get("share2") / games - share ** 2) / games);
  console.log(`${games} campaigns of 2 to 4, ${args.test} in one seat and ${args.field} in the rest${get("errors") ? `, ${get("errors")} errors` : ""}${get("swallowed") ? `, ${get("swallowed")} playouts threw` : ""}`);
  console.log(`${args.test} wins ${share.toFixed(3)}× a fair share (±${(2 * se).toFixed(3)})`);
  const pct = (k: string, x: string) => ((100 * get(`${k}|${x}`)) / Math.max(1, get(`${k}|n`))).toFixed(1).padStart(5);
  const left = (k: string) => (get(`${k}|left`) / Math.max(1, get(`${k}|n`))).toFixed(1).padStart(5);
  for (const act of [1, 2, 3]) {
    console.log(`Act ${act} Fate      test: held  win%  done%  left   field: held  win%  done%  left`);
    for (const { id, name } of [...FATES, ...B_FATES, ...C_FATES]) {
      const [test, field] = [`test|${act}|${id}`, `field|${act}|${id}`];
      if (get(`${test}|n`) + get(`${field}|n`))
        console.log(
          `${name.padEnd(16)}${String(get(`${test}|n`)).padStart(10)} ${pct(test, "win")} ${pct(test, "done")} ${left(test)}  ${String(get(`${field}|n`)).padStart(12)} ${pct(field, "win")} ${pct(field, "done")} ${left(field)}`,
        );
    }
  }
  const stages = Object.keys(t).filter((k) => k.startsWith("hammer|"));
  if (stages.length) console.log(`Planet Breaker at Act II's end: ${stages.map((k) => `${k.slice(7)} ${t[k]}`).join(", ")}`);
  console.log("Choices the test seat takes more or less often with a Fate than with any: taken when offered");
  const rate = (k: string) => get(`${k}|t`) / Math.max(1, get(`${k}|o`));
  for (const act of [1, 2, 3])
    for (const { id, name } of [...FATES, ...B_FATES, ...C_FATES]) {
      if (get(`test|${act}|${id}|n`) < 30) continue;
      const kinds = Object.keys(t)
        .filter((k) => k.startsWith(`kind|${act}|${id}|`) && k.endsWith("|o") && t[k] >= 20)
        .map((k) => k.split("|")[3])
        .map((kind) => ({ kind, r: rate(`kind|${act}|${id}|${kind}`), all: rate(`kind|all|${kind}`) }))
        .sort((a, b) => Math.abs(b.r - b.all) - Math.abs(a.r - a.all))
        .slice(0, 8);
      console.log(`Act ${act} ${name}: ${kinds.map((x) => `${x.kind} ${(100 * x.r).toFixed(0)}% (${(100 * x.all).toFixed(0)}%)`).join(", ")}`);
    }
}
