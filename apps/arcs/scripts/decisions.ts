import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { label } from "../src/cards.ts";
import { courtName } from "../src/court.ts";
import { cardTitle, describe as words } from "../src/describe.ts";
import { isCards } from "../src/learned.ts";
import { isGate } from "../src/map.ts";
import { type Choice, type Decision, Game, mulberry32, randomPolicy } from "../src/game.ts";
import { redeal } from "../src/search.ts";
import { hard as hardPolicy } from "../src/hard.ts";
import { defaultPolicy, NAMES, STEPS, type StepName } from "../src/players.ts";

/** The step that makes the default's pick, and the pick. */
export function why(g: Game, d: Decision): [StepName | "random", number] {
  for (const s of NAMES) {
    const i = STEPS[s](g, d);
    if (i !== undefined) return [s, i];
  }
  return ["random", randomPolicy.choose(g, d)];
}

/** A short name for a choice. */
export function describe(g: Game, seat: number, c: Choice): string {
  switch (c.kind) {
    case "prelude":
      return `prelude ${title(c.card)}${c.ambition ? ` declaring ${c.ambition}` : ""}`;
    case "influence":
    case "secure":
      return `${c.kind} ${g.court[c.card].card.name}`;
    case "move": {
      const all = c.fresh === g.fresh[c.from][seat] ? "all" : `${c.fresh} of ${g.fresh[c.from][seat]}`;
      const to = g.buildings[c.to].some((b) => b && b.owner !== seat && b.kind === "city")
        ? "a Rival city"
        : g.players.some((q) => q.seat !== seat && g.present(c.to, q.seat))
          ? "Rivals"
          : g.buildings[c.to].includes(null)
            ? "room to build"
            : isGate(c.to)
              ? "a gate"
              : g.buildings[c.to].some((b) => b?.owner === seat)
                ? "our buildings"
                : "nothing";
      return `move ${all}${c.damaged ? `+${c.damaged}d` : ""} to ${to}`;
    }
    case "lead":
      return `lead ${label(c.card)}${c.declare ? ` declaring ${c.declare}` : ""}`;
    case "play":
      return `${c.mode} ${label(c.card)}`;
    case "seize":
      return c.card ? `seize ${label(c.card)}` : "seize nothing";
    case "build":
    case "repair":
      return `${c.kind} ${c.piece}`;
    case "battle":
      return `battle ${c.assault}a ${c.skirmish}s ${c.raid}r`;
    case "spend":
      return `spend ${c.as}`;
    case "hit":
      return `hit ${c.target}`;
    case "discard":
      return `discard ${c.resource}`;
    case "mulligan":
      return c.redraw ? "mulligan" : "keep";
    case "stop":
    case "done":
      return c.kind;
    default:
      return words(g, seat, c, (s) => (s === seat ? "me" : "a Rival"));
  }
}

const NEW = new Set<Choice["kind"]>(["use", "fetch", "gather", "slip", "prophesy", "inquire", "pilfer", "keep", "repatriate"]);

/** The new card or choice `c` uses, by name, or null. */
function fresh(c: Choice): string | null {
  if (c.kind === "pilfer") return "pilfer";
  return NEW.has(c.kind) || (c.kind === "prelude" && /^K[AC]/.test(c.card)) ? ("card" in c && typeof c.card === "string" ? title(c.card) : c.kind) : null;
}
const title = (id: string) => (id.startsWith("KC") ? courtName(id) : cardTitle(id));

/** Plays `option` out from `g` on a redeal, everyone playing on as in `g`: whether `seat` won, and its Power less the best Rival's. */
function playout(g: Game, seat: number, option: Choice, seed: number) {
  const c = redeal(g, seat, seed);
  try {
    c.run(option);
  } catch {
    return null;
  }
  return { win: +(c.winner === seat), margin: c.margin(seat) };
}

export type Row = {
  players: number;
  chapter: number;
  step: string;
  options: number;
  pick: string;
  best: string;
  /** Win rate of the best option less the pick's, on the same redeals. */
  gain: number;
  /** Power margin of the best option less the pick's. */
  margin: number;
  se: number;
  playouts: number;
};

/**
 * Plays `n` default games, and at about one decision in `every` plays out each option on up to
 * `deals` redeals, 8 at a time. An option drops out once its margin is 2 standard errors behind
 * the leader's. The default's pick never drops. With `hard`, everyone plays `hard` and only the
 * decisions it leaves to the default count. With `only` "new", only decisions that offer a new card
 * count, against what the default does without it. Its groups are the cards a change would use or hold. With a leader's id, one seat holds that leader, and only its decisions count.
 */
export function decisions(players: number, every: number, deals: number, cards: boolean, hard: boolean, options: { leaders: boolean; artifacts: boolean; vaults: boolean }, only: string, seed: number, n: number): Row[] {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  const policy = hard ? hardPolicy : defaultPolicy;
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, rng, ...options, policies: policy });
    if (only.startsWith("LEAD")) for (const o of g.trove?.offers.slice(0, 1) ?? []) o.leaders = [only, only];
    try {
      for (let d = g.decision(); d; d = g.decision()) {
        const counts = only === "new" ? d.options.some(fresh) : !only || g.players[d.seat].leader === only;
        const [step, pick] = why(g, d);
        if (counts && (only ? true : cards ? isCards(d) : !hard || !isCards(d)) && rng() * every < 1) rows.push(measure(g, d, step, pick, deals, Math.floor(rng() * 2 ** 31), only === "new"));
        g.apply(d.options[hard ? policy.choose(g, d) : pick]);
      }
    } catch {
      continue;
    }
  }
  return rows;
}

function measure(g: Game, d: Decision, step: string, pick: number, deals: number, base: number, narrow = false): Row {
  const k = d.options.length;
  const wins: number[][] = Array.from({ length: k }, () => []);
  const margins: number[][] = Array.from({ length: k }, () => []);
  let alive = d.options.map((_, i) => i);
  if (narrow) {
    // the new cards' options, and what the default does without them
    const old = alive.filter((i) => !fresh(d.options[i]));
    const without = old.length ? old[defaultPolicy.choose(g, { ...d, options: old.map((i) => d.options[i]) })] : -1;
    alive = alive.filter((i) => i === pick || i === without || fresh(d.options[i]));
  }
  let playouts = 0;
  for (let r = 0; r < deals; r += 8) {
    for (const i of alive)
      for (let j = r; j < r + 8; j++) {
        const x = playout(g, d.seat, d.options[i], base + j);
        playouts++;
        wins[i].push(x?.win ?? 0);
        margins[i].push(x?.margin ?? -30);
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
      return playout(g, d.seat, d.options[i], base + 1_000_000 + j) ?? { win: 0, margin: -30 };
    });
  const [b, p] = [again(best), again(pick)];
  const [uses, holds] = [fresh(d.options[best]), fresh(d.options[pick])];
  if (best !== pick && (uses || holds)) step = uses === holds ? `${uses}, otherwise` : [uses && `use ${uses}`, holds && `hold ${holds}`].filter(Boolean).join(", ");
  const bm = b.map((x) => x.margin);
  const pm = p.map((x) => x.margin);
  return {
    players: g.n,
    chapter: g.chapter,
    step,
    options: k,
    pick: describe(g, d.seat, d.options[pick]),
    best: describe(g, d.seat, d.options[best]),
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
      cards: { type: "boolean", default: false },
      hard: { type: "boolean", default: false },
      leaders: { type: "boolean", default: false },
      artifacts: { type: "boolean", default: false },
      court: { type: "boolean", default: false },
      only: { type: "string", default: "" },
      deals: { type: "string", default: "48" },
      top: { type: "string", default: "25" },
    },
  });
  const players = Number(args.players);
  const start = performance.now();
  const rows = await parallel<Row[]>(
    import.meta.url,
    "decisions",
    [players, Number(args.every), Number(args.deals), args.cards, args.hard, { leaders: args.leaders || args.artifacts, artifacts: args.artifacts, vaults: args.court }, args.only],
    Number(args.n),
    (a, b) => a.concat(b),
  );
  const clear = new Set(rows.filter((r) => r.best !== r.pick && r.margin > 2 * r.se));
  const playouts = rows.reduce((x, r) => x + r.playouts, 0);
  console.log(`${rows.length} decisions in ${args.n} games of ${players}${args.leaders ? " with Leaders & Lore" : ""}, ${playouts} playouts in ${((performance.now() - start) / 1000).toFixed(0)}s`);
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
      .slice(0, args.only ? 6 : 3)
      .map(([k, v]) => `${k} (${v})`)
      .join(", ");
    console.log(
      `${step.padEnd(args.only === "new" ? 34 : 12)} ${String(g.n).padStart(9)}  ${String(g.clear).padStart(5)}  ${(g.gain * scale).toFixed(1).padStart(17)}  ${(g.margin / Math.max(1, g.clear)).toFixed(1).padStart(6)}  ${swaps}`,
    );
  }
  console.log(`\nthe ${args.top} biggest:`);
  for (const r of [...clear].sort((a, b) => b.gain - a.gain).slice(0, Number(args.top)))
    console.log(`  ${r.step.padEnd(10)} ch${r.chapter}  ${r.pick} → ${r.best}  +${(100 * r.gain).toFixed(0)} wins, +${r.margin.toFixed(1)} margin of ${r.options}`);
}
