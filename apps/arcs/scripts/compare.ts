/**
 * Plays the same picks and dice on an older frozen engine and this checkout's, and lists each
 * difference a player would see once: another question, other options, or another board after the same pick. The two boards are made
 * equal again after each one, so one change doesn't hide the next.
 * `node scripts/compare.ts --n 200`, `--base` for base games, `--engine <id>` for one that isn't the newest.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { fated } from "../src/fated.ts";
import * as mine from "../src/frozen.ts";
import { type Choice, type Game, mulberry32 } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { setupOf } from "./fuzz.ts";

type Result = { games: number; steps: number; found: Record<string, { n: number; examples: string[] }> };

/** Fields that only say what the engine does next. */
const INNER = ["stack", "turn"];

/** What `x` holds, its keys in order. */
const text = (x: unknown) =>
  JSON.stringify(x, (k, v) =>
    k === "rng" || k === "log" || k === "steps" || k === "policies" ? undefined : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
const fields = (a: string, b: string) => {
  const [x, y] = [JSON.parse(a), JSON.parse(b)];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
};
/** Where two boards part, for each field: the new engine's, then the older one's. */
const changes = (a: string, b: string) => {
  const [x, y] = [JSON.parse(a), JSON.parse(b)];
  return fields(a, b)
    .slice(0, 6)
    .map((k) => {
      const [p, q] = [x, y].map((g) => JSON.stringify(g[k]) ?? "nothing");
      let i = 0;
      while (i < p.length && p[i] === q[i]) i++;
      return `\n        ${k}: ${p.slice(Math.max(0, i - 60), i + 90)}\n        ${" ".repeat(k.length)}  ${q.slice(Math.max(0, i - 60), i + 90)}`;
    })
    .join("");
};
/** A board without the fields its engine alone has, and with `false`, 0 and `[]` alike: a flag that became a count or a list starts out the same. */
const shared = (g: Game, both: Set<string>) => text(Object.fromEntries(Object.entries(g).filter(([k]) => both.has(k)))).replaceAll(/:(false|\[\])(?=[,}])/g, ":0");
const kindOf = (option: string) => (JSON.parse(option) as Choice).kind;

export async function compare(engine: string, base: boolean, from: number, chunk: number, n: number): Promise<Result> {
  const theirs = (await import(`../engines/${engine}.js`)) as typeof mine;
  const out: Result = { games: 0, steps: 0, found: {} };
  const bot = base ? defaultPolicy : fated();
  for (let i = 0; i < n; i++) {
    const seed = from + chunk + i * 256;
    const setup = setupOf(seed, base);
    const own = mulberry32(seed * 13 + 5);
    const [skill, novel] = [own() * 0.8, own() * 0.6];
    let talked = 0;
    // half the games go where the older engine goes
    const lead = +(own() < 0.5);
    const engines = [mine, theirs];
    const games = engines.map((e) => e.begin(setup, mulberry32(seed)));
    const fresh = JSON.parse(theirs.save(games[1])).o;
    const known = new Set(Object.keys(fresh));
    const both = known.intersection(new Set(Object.keys(games[0])));
    const taken: Record<string, number> = {};
    let [step, last] = [0, "the start"];
    const note = (what: string, detail = "") => {
      const f = (out.found[what.slice(0, 300)] ??= { n: 0, examples: [] });
      if (f.n++ < 3) f.examples.push(`seed ${seed} step ${step} after ${last.slice(0, 200)}${detail}`);
    };
    /** Gives the other engine the leading one's board. */
    const level = () => {
      const board = JSON.parse(engines[lead].save(games[lead]));
      // the older engine refuses fields it doesn't know
      if (!lead) {
        for (const k of Object.keys(board.o)) if (!known.has(k)) delete board.o[k];
        // nor does it load a board without a field this one dropped
        for (const k of known) if (!(k in board.o)) board.o[k] = fresh[k];
      }
      const { rng } = games[1 - lead];
      games[1 - lead] = engines[1 - lead].takeOver(setup, { board: JSON.stringify(board), draws: 0 }).game;
      games[1 - lead].rng = rng;
    };
    const ask = (g: Game) => {
      try {
        return g.decision();
      } catch (e) {
        return String(e);
      }
    };
    for (; step < 30_000; step++) {
      const dice = mulberry32(seed + step * 7919);
      const tape: number[] = [];
      games.forEach((g) => {
        let k = 0;
        g.rng = () => (tape[k++] ??= dice());
      });
      const ds = games.map(ask);
      const d = ds[lead];
      if (typeof d === "string") {
        note(`${lead ? "theirs" : "mine"} throws: ${d}`);
        break;
      }
      const task = games[lead].stack.at(-1)?.t ?? "the end";
      const [a, b] = ds.map((x) => (typeof x === "string" ? [x] : (x?.options ?? []).map(text)));
      const boards = games.map((g) => shared(g, both));
      if (typeof ds[1 - lead] === "string") note(`${lead ? "mine" : "theirs"} throws: ${ds[1 - lead]}`);
      else {
        const asked = games.map((g) => g.stack.at(-1)?.t ?? "the end");
        const [gained, lost] = [a.filter((x) => !b.includes(x)), b.filter((x) => !a.includes(x))];
        const moved = fields(boards[0], boards[1]).filter((k) => !INNER.includes(k));
        const cause = last.split(" ", 3).join(" ");
        if (asked[0] !== asked[1]) note(`asks ${asked[0]}, was ${asked[1]}`);
        else if (moved.length) note(`${cause}: changes ${moved.join(" ")}`, changes(boards[0], boards[1]));
        else
          for (const kind of new Set([...gained, ...lost].map(kindOf))) {
            const [more, fewer] = [gained, lost].map((x) => x.filter((o) => kindOf(o) === kind));
            note(
              `${task} options: ${[more.length && "new", fewer.length && "gone"].filter(Boolean).join(" and ")} ${kind}`,
              [more[0] && `\n        + ${more[0]}`, fewer[0] && `\n        - ${fewer[0]}`].filter(Boolean).join(""),
            );
          }
      }
      if (!d) break;
      if (typeof ds[1 - lead] === "string" || boards[0] !== boards[1]) level();
      let pick = Math.floor(own() * d.options.length);
      if (own() < skill && lead === 0 && task !== "talks" && task !== "answer") pick = bot.choose(Object.assign(games[0].clone(), { rng: mulberry32(seed + step), log: undefined }), d);
      else if (own() < novel) {
        let least = Infinity;
        for (const [k, c] of d.options.entries()) {
          const seen = (taken[c.kind] ?? 0) + own();
          if (seen < least) [least, pick] = [seen, k];
        }
      }
      // the same limit as the fuzz, since people can trade without end in a Summit
      talked = task === "talks" || task === "ask" ? talked + 1 : task === "act" ? 0 : talked;
      if (talked > 50)
        pick = Math.max(
          0,
          d.options.findIndex((c) => c.kind === "stop"),
        );
      const choice = d.options[pick];
      taken[choice.kind] = (taken[choice.kind] ?? 0) + 1;
      last = `${choice.kind} in ${task} ${text(choice)}`;
      const other = ds[1 - lead];
      const same = typeof other === "string" ? undefined : other?.options[(lead ? a : b).indexOf(text(choice))];
      try {
        games[lead].apply(choice);
        if (same) games[1 - lead].apply(same);
      } catch (e) {
        note(`throws on ${choice.kind} in ${task}: ${e}`);
        break;
      }
      if (!same) {
        ask(games[lead]);
        level();
      }
    }
    out.steps += step;
    out.games++;
  }
  return out;
}

if (import.meta.main) {
  const pushed: string[] = JSON.parse(readFileSync(new URL("../engines/list.json", import.meta.url), "utf8"));
  const { values: args } = parseArgs({
    options: { n: { type: "string", default: "200" }, from: { type: "string", default: "0" }, base: { type: "boolean", default: false }, engine: { type: "string", default: pushed.at(-1) } },
  });
  const r = await parallel<Result>(import.meta.url, "compare", [args.engine, args.base, Number(args.from)], Number(args.n), (a, b) => {
    for (const [k, f] of Object.entries(b.found)) {
      const x = (a.found[k] ??= { n: 0, examples: [] });
      x.n += f.n;
      x.examples = [...x.examples, ...f.examples].slice(0, 3);
    }
    a.games += b.games;
    a.steps += b.steps;
    return a;
  });
  console.log(`${r.games} games, ${r.steps} steps against ${args.engine}\n`);
  for (const [what, f] of Object.entries(r.found).sort(([, a], [, b]) => b.n - a.n)) console.log(`${f.n} × ${what}\n${f.examples.map((e) => `    ${e}`).join("\n")}`);
}
