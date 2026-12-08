import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { CARDS, COUNCILS, KINGDOM, LOCATIONS, REGIONS } from "../src/cards.ts";
import { type Choice, type Decision, Game, mulberry32, PERMS, randomPolicy } from "../src/game.ts";
import { defaultPolicy, NAMES, STEPS, type StepName } from "../src/players.ts";
import { margin, redeal } from "../src/search.ts";

/** The step that makes the default's pick, and the pick. */
export function why(g: Game, d: Decision): [StepName | "random", number] {
  const t = g.stack[g.stack.length - 1];
  for (const s of NAMES) {
    const i = STEPS[s](g, d, t);
    if (i !== undefined) return [s, i];
  }
  return ["random", randomPolicy.choose(g, d)];
}

/** A short name for a choice. */
export function describe(g: Game, c: Choice): string {
  const t = g.stack[g.stack.length - 1];
  const card = (x?: number) => (x === undefined ? "" : (CARDS[x]?.name ?? x));
  switch (t.t) {
    case "bid":
    case "tie":
      return c.a === undefined ? c.kind : `${c.kind} ${card(c.a)} (${CARDS[c.a].strength})`;
    case "place":
      return `${card(c.a)} (${CARDS[c.a!].strength}) to ${REGIONS[c.b!]}`;
    case "herald":
    case "claim":
      return `${t.t} ${LOCATIONS[c.a!]}`;
    case "resolve":
      return c.kind === "take" ? `take ${KINGDOM[c.a!].name}` : c.kind;
    case "slot": {
      const o = g.players[t.seat].kingdom[c.a!];
      return o ? `replace ${KINGDOM[o.k].name} (${CARDS[o.occ].strength})` : "empty space";
    }
    case "where":
      return `${KINGDOM[t.k].name} to ${t.on === "region" ? REGIONS[c.a!] : LOCATIONS[c.a!]}`;
    case "markers":
      return `markers ${PERMS[c.a!].map((r) => REGIONS[r]).join(", ")}`;
  }
  if (c.kind === "council") return `${t.t === "pick" ? `${t.what} ` : ""}${c.b === undefined ? COUNCILS[c.a!] : `${card(c.a)} to ${COUNCILS[c.b]}`}`;
  if (t.t === "pick" && t.what === "supporters" && c.kind === "to") return `supporters to ${REGIONS[c.a!]}`;
  return `${t.t === "pick" ? `${t.what} ` : t.t === "act" ? `${t.step} ` : ""}${c.kind}${c.a !== undefined && c.kind !== "to" && CARDS[c.a] ? ` ${card(c.a)}` : ""}`;
}

/** Plays option `i` out from `g` on a redeal, everyone playing the default: whether `seat` won, and its Influence less the best opponent's. */
function playout(g: Game, seat: number, i: number, seed: number) {
  const c = redeal(g, seat, seed);
  c.policies = c.policies.map(() => defaultPolicy);
  c.apply(c.decision()!.options[i]);
  c.run();
  return { win: +(c.winners![0] === seat), margin: margin(c, seat) };
}

export type Row = {
  players: number;
  round: number;
  step: string;
  options: number;
  pick: string;
  best: string;
  /** Win rate of the best option less the pick's, on the same redeals. */
  gain: number;
  /** Influence margin of the best option less the pick's. */
  margin: number;
  se: number;
  playouts: number;
};

/**
 * Plays `n` default games, and at about one decision in `every` plays out each option on up to
 * `deals` redeals, 8 at a time. An option drops out once its margin is 2 standard errors behind
 * the leader's. The default's pick never drops.
 */
export function decisions(players: number, every: number, deals: number, max: number, seed: number, n: number): Row[] {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, rng, policies: defaultPolicy });
    for (let d = g.decision(); d; d = g.decision()) {
      const [step, pick] = why(g, d);
      if (d.options.length <= max && rng() * every < 1) rows.push(measure(g, d, step, pick, deals, Math.floor(rng() * 2 ** 31)));
      g.apply(d.options[pick]);
    }
  }
  return rows;
}

function measure(g: Game, d: Decision, step: string, pick: number, deals: number, base: number): Row {
  const k = d.options.length;
  const wins: number[][] = Array.from({ length: k }, () => []);
  const margins: number[][] = Array.from({ length: k }, () => []);
  let alive = d.options.map((_, i) => i);
  let playouts = 0;
  for (let r = 0; r < deals; r += 8) {
    for (const i of alive)
      for (let j = r; j < r + 8; j++) {
        const x = playout(g, d.seat, i, base + j);
        playouts++;
        wins[i].push(x.win);
        margins[i].push(x.margin);
      }
    const top = Math.max(...alive.map((i) => mean(margins[i])));
    const lead = alive.find((i) => mean(margins[i]) === top)!;
    alive = alive.filter((i) => i === pick || i === lead || mean(margins[lead]) - mean(margins[i]) < 2 * paired(margins[lead], margins[i]));
  }
  const best = alive.reduce((a, i) => (mean(margins[i]) > mean(margins[a]) ? i : a), pick);
  // The best of many options looks better than it is, so it and the pick play again on fresh redeals.
  const again = (i: number) =>
    Array.from({ length: best === pick ? 0 : deals }, (_, j) => {
      playouts++;
      return playout(g, d.seat, i, base + 1_000_000 + j);
    });
  const [b, p] = [again(best), again(pick)];
  const bm = b.map((x) => x.margin);
  const pm = p.map((x) => x.margin);
  return {
    players: g.players.length,
    round: g.round,
    step,
    options: k,
    pick: describe(g, d.options[pick]),
    best: describe(g, d.options[best]),
    gain: best === pick ? 0 : mean(b.map((x) => x.win)) - mean(p.map((x) => x.win)),
    margin: best === pick ? 0 : mean(bm) - mean(pm),
    se: best === pick ? 1 : paired(bm, pm),
    playouts,
  };
}

const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;

/** The standard error of the mean difference of `a` and `b`, paired by redeal. */
function paired(a: number[], b: number[]) {
  const n = Math.min(a.length, b.length);
  const ds = Array.from({ length: n }, (_, i) => a[i] - b[i]);
  const m = mean(ds);
  return Math.sqrt(ds.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1) / n) || 1e-9;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "200" },
      players: { type: "string", default: "4" },
      every: { type: "string", default: "40" },
      deals: { type: "string", default: "48" },
      max: { type: "string", default: "30" },
      top: { type: "string", default: "25" },
    },
  });
  const players = Number(args.players);
  const start = performance.now();
  const rows = await parallel<Row[]>(import.meta.url, "decisions", [players, Number(args.every), Number(args.deals), Number(args.max)], Number(args.n), (a, b) => a.concat(b));
  const clear = new Set(rows.filter((r) => r.best !== r.pick && r.margin > 2 * r.se));
  const playouts = rows.reduce((x, r) => x + r.playouts, 0);
  console.log(`${rows.length} decisions in ${args.n} games of ${players}, ${playouts} playouts in ${((performance.now() - start) / 1000).toFixed(0)}s`);
  console.log(`playouts clearly prefer another option at ${clear.size} (${((100 * clear.size) / rows.length).toFixed(1)}%)\n`);

  type Group = { n: number; clear: number; gain: number; margin: number; examples: Map<string, number> };
  const groups = new Map<string, Group>();
  for (const r of rows) {
    const g = groups.get(r.step) ?? { n: 0, clear: 0, gain: 0, margin: 0, examples: new Map() };
    g.n++;
    if (clear.has(r)) {
      g.clear++;
      g.gain += r.gain;
      g.margin += r.margin;
      const key = `${r.pick} → ${r.best}`;
      g.examples.set(key, (g.examples.get(key) ?? 0) + 1);
    }
    groups.set(r.step, g);
  }
  // Sampling one decision in `every`, so a game's worth is `every` times the sample's.
  const scale = (100 * Number(args.every)) / Number(args.n);
  console.log("step         decisions  clear  win points a game  margin  top swaps");
  for (const [step, g] of [...groups].sort((a, b) => b[1].gain - a[1].gain)) {
    const swaps = [...g.examples]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} (${v})`)
      .join(", ");
    console.log(`${step.padEnd(12)} ${String(g.n).padStart(9)}  ${String(g.clear).padStart(5)}  ${(g.gain * scale).toFixed(1).padStart(17)}  ${(g.margin / Math.max(1, g.clear)).toFixed(1).padStart(6)}  ${swaps}`);
  }
  console.log(`\nthe ${args.top} biggest:`);
  for (const r of [...clear].sort((a, b) => b.gain - a.gain).slice(0, Number(args.top)))
    console.log(`  ${r.step.padEnd(10)} r${r.round}  ${r.pick} → ${r.best}  +${(100 * r.gain).toFixed(0)} wins, +${r.margin.toFixed(1)} margin of ${r.options}`);
}
