/**
 * Medium's games at every player count, base and campaign, for the systems with the most ships and
 * tokens for their room. Writes each setup's two most varied crowds, a gate's and a planet's, to
 * `src/pages/-/test/crowds.json` for `/-/test/crowds`. Prints how crowded systems with ships get.
 * `node scripts/crowded.ts --n 40`
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { Campaign } from "../src/campaign.ts";
import type { Game } from "../src/game.ts";
import { isGate, SLOTS } from "../src/map.ts";
import { replay } from "../src/replay.ts";

/** What the map draws of a game. */
const BASE = ["n", "blocked", "adj", "setup", "fresh", "damaged", "buildings"] as const;
const CAMPAIGN = [
  "E",
  "B",
  "F",
  "regent",
  "first",
  "fate",
  "flagship",
  "golems",
  "passages",
  "clues",
  "opened",
  "portal",
  "pilgrims",
  "banners",
  "tattered",
  "fragments",
  "hammer",
  "broken",
  "rumors",
  "bunkers",
  "cadres",
  "worn",
  "witnesses",
  "peace",
  "seats",
  "twist",
  "dead",
] as const;

type Crowd = { players: number; campaign: boolean; seed: number; at: number; system: number; ships: number; seats: number; tokens: number; load: number; state: Record<string, unknown> };

const tokensAt = (g: Game, s: number) => {
  if (!(g instanceof Campaign)) return 0;
  const lists = [g.passages, g.pilgrims, g.banners, g.fragments, g.broken, g.bunkers, g.witnesses];
  return (
    lists.reduce((t, l) => t + l.filter((x) => x === s).length, 0) +
    [...g.golems, ...g.clues, ...g.rumors, ...g.cadres.map((c) => ({ system: c.at }))].filter((x) => x.system === s).length +
    Number(g.opened && g.portal === s) +
    Number(g.hammer === s) +
    Number(isGate(s) && g.peace.length > 0) +
    g.seats.filter((x) => x?.[0] === s).length
  );
};

export function crowds(players: number, campaign: boolean, seed: number, n: number) {
  const best = new Map<string, Crowd>();
  const loads: number[] = [];
  for (let i = 0; i < n; i++) {
    const at = seed * 1000 + i;
    const seen = new Map<string, Crowd>();
    let k = -1;
    replay({ players, seed: at, bots: Array(players).fill("default"), campaign }, [], {}, (g) => {
      k++;
      const clusters = 6 - g.setup.blocked.length;
      for (let s = 0; s < 24; s++) {
        const here = g.fresh[s].map((x, p) => x + g.damaged[s][p]);
        const ships = here.reduce((a, b) => a + b, 0);
        if (!ships) continue;
        const [seats, tokens] = [here.filter(Boolean).length, tokensAt(g, s)];
        // pieces' area over the system's, gates from 92 to 168 pixels out and planets from 168 to 312, less its slots
        const wedge = isGate(s) ? (Math.PI * (168 ** 2 - 92 ** 2)) / clusters : (Math.PI * (312 ** 2 - 168 ** 2)) / clusters / 3 - 900 * SLOTS[s];
        const load = (ships * 756 + tokens * 900) / wedge;
        if (k % 20 === 0) loads.push(load);
        // the busiest moment of each mix in the game
        const key = `${s}:${seats}:${tokens > 1}`;
        if ((seen.get(key)?.load ?? 0) >= load) continue;
        const state = structuredClone(Object.fromEntries([...BASE, ...(campaign ? CAMPAIGN : [])].map((f) => [f, (g as unknown as Record<string, unknown>)[f]])));
        seen.set(key, { players, campaign, seed: at, at: k, system: s, ships, seats, tokens, load, state });
      }
    });
    for (const c of seen.values()) {
      const key = `${isGate(c.system) ? "gate" : "planet"}:${c.seats}:${c.tokens > 1}`;
      if ((best.get(key)?.load ?? 0) < c.load) best.set(key, c);
    }
  }
  return { best: [...best], loads };
}

if (import.meta.main) {
  const { n } = parseArgs({ options: { n: { type: "string", default: "40" } } }).values;
  const setups = [2, 3, 4, 5].flatMap((p) => [[p, false] as const, ...(p < 5 ? [[p, true] as const] : [])]);
  const all: Crowd[] = [];
  for (const [players, campaign] of setups) {
    const { best, loads } = await parallel<ReturnType<typeof crowds>>(import.meta.filename, "crowds", [players, campaign], Number(n), (a, b) => ({ best: [...a.best, ...b.best], loads: a.loads.concat(b.loads) }));
    loads.sort((a, b) => a - b);
    console.log(
      `${players} players${campaign ? ", campaign" : ""}: load ${[0.5, 0.9, 0.99, 1].map((q) => loads[Math.min(loads.length - 1, Math.floor(q * loads.length))].toFixed(2)).join(" / ")} (median, 90%, 99%, most) of ${loads.length} systems`,
    );
    for (const kind of ["gate", "planet"]) {
      const top = new Map<string, Crowd>();
      for (const [key, c] of best) if (key.startsWith(kind) && (top.get(key)?.load ?? 0) < c.load) top.set(key, c);
      // the fullest, then in a campaign the fullest with tokens, or else with another number of players there
      const [first, ...rest] = [...top.values()].toSorted((a, b) => b.load - a.load);
      all.push(first, rest.find((c) => c.tokens > 1) ?? rest[0]);
    }
  }
  for (const c of all) console.log(`${c.players}p ${c.campaign ? "campaign" : "base"} seed ${c.seed} at ${c.at}: system ${c.system}, ${c.ships} ships of ${c.seats}, ${c.tokens} tokens, load ${c.load.toFixed(2)}`);
  writeFileSync(new URL("../src/pages/-/test/crowds.json", import.meta.url), JSON.stringify(all) + "\n");
}
