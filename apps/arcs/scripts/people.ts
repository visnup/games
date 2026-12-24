// Where people's picks beat Medium's, in games people played online. At each choice a person made
// differently from Medium, plays both picks out on the same redeals to the end of the chapter, and
// groups the gaps by the step that made Medium's pick. As a control, does the same with Hard's
// pick, at people's decisions and at the bots'. `node scripts/people.ts dataset/people/<date>.json`.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { type Choice, type Decision, type Game, mulberry32 } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { isAction, isCards } from "../src/learned.ts";
import { defaultPolicy } from "../src/players.ts";
import { replay, setup } from "../src/replay.ts";
import { redeal } from "../src/search.ts";
import { describe, why } from "./decisions.ts";

type Saved = Parameters<typeof setup>[0] & { table: string; winner?: number | null; log: number[] };
export type Row = {
  game: number;
  n: number;
  who: "person" | "bot";
  leaders: boolean;
  players: number;
  chapter: number;
  step: string;
  kind: string;
  pick: string;
  other: string;
  /** The other pick's Power margin less Medium's at the chapter's end, with Medium in every seat after, and with Hard in the picker's. */
  medium: number;
  hard: number;
  won: boolean;
};

const DEALS = 96;
/** The most decisions of a kind to take from one game. */
const MOST = 80;

function gap(g: Game, d: Decision, a: number, b: number, seat: typeof defaultPolicy, base: number) {
  let total = 0;
  for (let j = 0; j < DEALS; j++) {
    const at = (i: number) => {
      const c = redeal(g, d.seat, base + j);
      c.policies = c.policies.map((_, s) => (s === d.seat ? seat : defaultPolicy));
      try {
        c.decision();
        c.apply(d.options[i]);
        for (let e = c.decision(); e && c.chapter === g.chapter; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
      } catch {
        return -30;
      }
      return c.over ? (c.winner === d.seat ? 20 : -20) : c.margin(d.seat);
    };
    total += at(a) - at(b);
  }
  return total / DEALS;
}

/** Rows and counts for the games whose number is `seed` - 1 more than a multiple of `chunks`. */
export function people(path: string, chunks: number, seed: number) {
  const all: Saved[] = JSON.parse(readFileSync(path, "utf8"));
  const rows: Row[] = [];
  const seen: Record<string, number> = {};
  for (let i = seed - 1; i < all.length; i += chunks) {
    const s = all[i];
    const rng = mulberry32(i + 1);
    const todo: { g: Game; d: Decision; n: number; chose: number; step: string; hint: number; who: Row["who"] }[] = [];
    let n = 0;
    try {
      replay({ ...setup(s), bots: s.seats.map(() => false as const) }, s.log, {}, (g, d, c) => {
        n++;
        if (d.options.length < 2 || c.kind === "draft") return;
        const who = "bot" in s.seats[d.seat] ? "bot" : "person";
        // a clone shares the game's dice
        const mine = Object.assign(g.clone(), { rng: mulberry32(n) });
        const [step, hint] = why(mine, d);
        const key = `${who}|${step}`;
        seen[key] = (seen[key] ?? 0) + 1;
        const chose = d.options.indexOf(c);
        if (who === "person" ? chose !== hint || isCards(d) || isAction(d) : (isCards(d) || isAction(d)) && rng() < 0.3) todo.push({ g: g.clone(), d, n: n - 1, chose, step, hint, who });
      });
    } catch {
      seen.broken = (seen.broken ?? 0) + 1;
      continue;
    }
    for (const who of ["person", "bot"] as const) {
      const mine = todo.filter((t) => t.who === who);
      while (mine.length > MOST) mine.splice(Math.floor(rng() * mine.length), 1);
      for (const { g, d, n, chose, step, hint } of mine) {
        const row = (other: number, kind: string) => {
          if (other === hint) return;
          const base = Math.floor(rng() * 2 ** 31);
          const say = (o: number) => describe(g, d.seat, d.options[o] as Choice);
          rows.push({
            game: i,
            n,
            who,
            leaders: !!s.leaders,
            players: s.seats.length,
            chapter: g.chapter,
            step,
            kind,
            pick: say(hint),
            other: say(other),
            medium: gap(g, d, other, hint, defaultPolicy, base),
            hard: gap(g, d, other, hint, hard, base),
            won: s.winner === d.seat,
          });
        };
        if (who === "person") row(chose, "person");
        if (isCards(d) || isAction(d)) row(hard.choose(g.clone(), d), "hard");
      }
    }
  }
  return { rows, seen: [seen] };
}

if (import.meta.main) {
  const { positionals, values: args } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
  const chunks = 256;
  const start = performance.now();
  const { rows, seen } = await parallel<ReturnType<typeof people>>(import.meta.url, "people", [positionals[0], chunks], chunks, (a, b) => ({ rows: a.rows.concat(b.rows), seen: a.seen.concat(b.seen) }));
  const count: Record<string, number> = {};
  for (const s of seen) for (const k in s) count[k] = (count[k] ?? 0) + s[k];
  console.log(`${rows.length} gaps in ${((performance.now() - start) / 1000).toFixed(0)}s; ${count.broken ?? 0} games don't replay`);
  if (args.out) (await import("node:fs")).writeFileSync(args.out, JSON.stringify({ rows, count }));
}
