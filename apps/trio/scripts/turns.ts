import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { header } from "kit/table.ts";
import { type Choice, Game, LINKS, type Mode, mulberry32 } from "../src/game.ts";
import { defaultPolicy, View } from "../src/players.ts";

// How Medium's turns start and how its games are won: each turn's first reveal by what it turns
// up, as the player sees it, how often it takes a trio, and the trios each winner held.

/** What a reveal turns up, as the player sees it. */
function kind(view: View, seat: number, c: Choice) {
  if (c.kind === "mid") return view.knows(view.next(c)) ? "a middle card you know" : "a middle card you don't know";
  if (c.seat === seat) return "your own card";
  return view.knows(view.next(c)) ? "another's card you know" : "another's card you don't know";
}

type Tally = { starts: Record<string, [number, number]>; wins: Record<string, number>; games: number };

export function turns(players: number, mode: Mode, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const t: Tally = { starts: {}, wins: {}, games: n };
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, mode, rng: mulberry32(Math.floor(rng() * 2 ** 32)), policies: defaultPolicy });
    let start = "";
    let before = 0;
    for (let d = g.decision(); d; d = g.decision()) {
      const c = d.options[defaultPolicy.choose(g, d)];
      if (!g.revealed.length) {
        start = kind(new View(g, d.seat), d.seat, c);
        before = g.trios[d.seat].length;
      }
      const turn = g.turns;
      g.apply(c);
      if (g.turns !== turn || g.over) {
        t.starts[start] ??= [0, 0];
        t.starts[start][0]++;
        t.starts[start][1] += +(g.trios[d.seat].length > before);
      }
    }
    if (g.winner !== undefined) {
      const trios = g.trios[g.winner];
      const last = trios[trios.length - 1];
      const key = last === 7 ? "the 7s" : mode === "simple" ? "three trios" : [last, trios.find((v) => LINKS[last].includes(v))!].sort((a, b) => a - b).join(" and ");
      t.wins[key] = (t.wins[key] ?? 0) + 1;
    }
  }
  return t;
}

function combine(a: Tally, b: Tally): Tally {
  for (const [k, [m, trio]] of Object.entries(b.starts)) {
    a.starts[k] ??= [0, 0];
    a.starts[k][0] += m;
    a.starts[k][1] += trio;
  }
  for (const [k, m] of Object.entries(b.wins)) a.wins[k] = (a.wins[k] ?? 0) + m;
  return { ...a, games: a.games + b.games };
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "40000" }, players: { type: "string", default: "3,4,5,6" }, mode: { type: "string", default: "simple" } } });
  const n = Number(args.n);
  const counts = args.players.split(",").map(Number);
  const rs: Tally[] = [];
  for (const players of counts) rs.push(await parallel<Tally>(import.meta.url, "turns", [players, args.mode], n, combine));
  const keys = (f: (r: Tally) => Record<string, unknown>) => [...new Set(rs.flatMap((r) => Object.keys(f(r))))];
  console.log(`\n${n} games of Medium each in ${args.mode} mode. Each turn's first reveal: its share of turns, and how often the turn takes a trio.\n`);
  header(["first reveal"], counts);
  for (const k of keys((r) => r.starts)) {
    const cells = rs.map((r) => {
      const total = Object.values(r.starts).reduce((a, [x]) => a + x, 0);
      const [m, trio] = r.starts[k] ?? [0, 0];
      return `${((100 * m) / total).toFixed(1)}%, ${m ? ((100 * trio) / m).toFixed(0) : 0}% trios`;
    });
    console.log(`| ${k} | ${cells.join(" | ")} |`);
  }
  console.log(`\nHow the winner won, as a share of games:\n`);
  header(["win"], counts);
  const wins = keys((r) => r.wins).sort((a, b) => (rs[0].wins[b] ?? 0) - (rs[0].wins[a] ?? 0));
  for (const k of wins) console.log(`| ${k} | ${rs.map((r) => `${((100 * (r.wins[k] ?? 0)) / r.games).toFixed(1)}%`).join(" | ")} |`);
}
