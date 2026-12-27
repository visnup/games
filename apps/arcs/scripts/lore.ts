/**
 * What each leader and lore card is worth. Plays games with Leaders & Lore and `--test` in every
 * seat. The bots draft at random, so who holds a card is random too. A card's worth is its
 * holders' win rate and Power margin less every seat's.
 * `node scripts/lore.ts --players 4 --lores 2 --n 100000`
 * `--artifacts` plays the new setup, and adds the artifacts and the extra action card.
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Game, mulberry32, type Policy, randomPolicy } from "../src/game.ts";
import { ARTIFACTS, VAULTS_LEADERS, ZEALOTS } from "../src/artifacts.ts";
import { LEADERS, LORE } from "../src/leaders.ts";
import { policy as named } from "./sim.ts";

type Tally = Record<string, number>;

export function worths(players: number, test: string, lores: number, artifacts: boolean, seed: number, n: number): Tally {
  const rng = mulberry32(seed);
  const base = named(test);
  const policy: Policy = { choose: (g, d) => (d.options[0].kind === "draft" ? randomPolicy : base).choose(g, d) };
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, rng, leaders: true, artifacts, lores, policies: policy });
    const dealt = g.trove?.offers.map((o) => o.artifact);
    try {
      g.run();
    } catch {
      continue;
    }
    if (!g.over) continue;
    for (const p of g.players) {
      const win = +(g.winner === p.seat);
      const margin = g.margin(p.seat);
      for (const id of ["all", p.leader!, ...p.lore, ...(dealt ? [dealt[p.seat], ...(p.lore.length < lores ? ["gather"] : [])] : [])]) {
        add(`${id}|n`, 1);
        add(`${id}|win`, win);
        add(`${id}|win2`, win);
        add(`${id}|margin`, margin);
        add(`${id}|margin2`, margin ** 2);
      }
    }
  }
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "20000" },
      players: { type: "string", default: "4" },
      lores: { type: "string", default: "1" },
      test: { type: "string", default: "hard" },
      artifacts: { type: "boolean", default: false },
    },
  });
  const players = Number(args.players);
  const t = await parallel<Tally>(import.meta.url, "worths", [players, args.test, Number(args.lores), args.artifacts], Number(args.n));
  const get = (k: string) => t[k] ?? 0;
  const mean = (id: string, x: string) => get(`${id}|${x}`) / get(`${id}|n`);
  const se = (id: string, x: string) => Math.sqrt((mean(id, `${x}2`) - mean(id, x) ** 2) / get(`${id}|n`));
  console.log(`${args.n} games of ${players} with Leaders & Lore, ${args.lores} lore each, ${args.artifacts ? "artifacts, " : ""}${args.test} in every seat, drafting at random`);
  console.log("card                     held   win − all (±2se)   margin − all (±2se)");
  const sign = (x: number, d: number) => `${x >= 0 ? "+" : ""}${x.toFixed(d)}`;
  const leaders = [...LEADERS, ...(args.artifacts ? [...VAULTS_LEADERS, ...ZEALOTS] : [])];
  const others = [...(args.artifacts ? [...ARTIFACTS, { id: "gather", name: "An action card" }] : []), ...LORE];
  const rows = [...leaders, ...others].map(({ id, name }) => {
    const win = 100 * (mean(id, "win") - mean("all", "win"));
    const margin = mean(id, "margin") - mean("all", "margin");
    return [
      win,
      `${name.padEnd(22)}${String(get(`${id}|n`)).padStart(7)}   ${sign(win, 1).padStart(6)} (${(200 * se(id, "win")).toFixed(1)})      ${sign(margin, 2).padStart(6)} (${(2 * se(id, "margin")).toFixed(2)})`,
    ] as const;
  });
  for (const group of [rows.slice(0, leaders.length), rows.slice(leaders.length)]) {
    console.log("");
    for (const [, line] of [...group].sort((a, b) => b[0] - a[0])) console.log(line);
  }
}
