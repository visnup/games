/**
 * Plays random games on the live engine. At each new kind of moment, this checkout's engine takes the
 * board over and plays 25 picks on. Lists what breaks.
 * `node scripts/carry.ts --n 60` for campaigns, `--n 400 --base` for base games.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import * as mine from "../src/frozen.ts";
import { mulberry32 } from "../src/game.ts";
import { setupOf } from "./fuzz.ts";

type Result = { games: number; loads: number; found: Record<string, { n: number; example: string }> };
export async function carry(engine: string, base: boolean, from: number, chunk: number, n: number): Promise<Result> {
  const theirs = (await import(`../engines/${engine}.js`)) as typeof mine;
  const out: Result = { games: 0, loads: 0, found: {} };
  for (let i = 0; i < n; i++) {
    const seed = from + chunk + i * 256;
    const setup = setupOf(seed, base);
    const own = mulberry32(seed * 13 + 5);
    const g = theirs.begin(setup, mulberry32(seed));
    const seen = new Map<string, number>();
    for (let step = 0; step < 30000; step++) {
      const d = g.decision();
      if (!d) break;
      const at = g.stack
        .slice(-6)
        .map((t) => t.t)
        .join(" < ");
      const count = seen.get(at) ?? 0;
      if (count < 2) {
        seen.set(at, count + 1);
        out.loads++;
        let where = "load";
        try {
          const h = mine.takeOver(setup, { board: theirs.save(g), draws: 0 }).game;
          h.rng = mulberry32(seed + step);
          for (let k = 0; k < 25; k++) {
            where = `${h.stack
              .map((t) => t.t)
              .slice(-3)
              .join(" < ")}`;
            const e = h.decision();
            if (!e) break;
            h.apply(e.options[Math.floor(own() * e.options.length)]);
          }
        } catch (e) {
          const f = (out.found[`${String(e).slice(0, 160)} in ${where}`] ??= { n: 0, example: `seed ${seed} step ${step} from ${at}` });
          f.n++;
        }
      }
      g.apply(d.options[Math.floor(own() * d.options.length)]);
    }
    out.games++;
  }
  return out;
}
if (import.meta.main) {
  const pushed: string[] = JSON.parse(readFileSync(new URL("../engines/list.json", import.meta.url), "utf8"));
  const { values: a } = parseArgs({ options: { n: { type: "string", default: "100" }, base: { type: "boolean", default: false }, from: { type: "string", default: "1060000" } } });
  const r = await parallel(import.meta.url, "carry", [pushed.at(-1), a.base, +a.from], +a.n, (x: Result, y: Result) => {
    for (const [k, v] of Object.entries(y.found)) x.found[k] ? (x.found[k].n += v.n) : (x.found[k] = v);
    x.games += y.games;
    x.loads += y.loads;
    return x;
  });
  console.log(r.games, "games", r.loads, "boards carried over");
  for (const [k, v] of Object.entries(r.found).sort(([, x], [, y]) => y.n - x.n)) console.log(v.n, k, "|", v.example);
}
