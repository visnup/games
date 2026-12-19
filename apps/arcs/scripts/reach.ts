/**
 * How often `fated` campaigns reach each known bug and missing rule (`TODO.md`'s engine
 * correctness), and each option kind offered and taken. Prints, for each, the campaigns that reach
 * it and how often.
 * `node scripts/reach.ts --n 1500`
 */
import { parallel } from "kit/parallel.ts";
import { parseArgs } from "node:util";
import { Campaign, TWISTED } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { type Choice, mulberry32 } from "../src/game.ts";

const ROGUES = ["F706", "F707"];
const DISCARDS = [...ROGUES, "F1505", "F1506", "F1102"];

/** Each one's condition on the game at a decision, given the pick. `CHAPTER`'s count at each chapter's last decision. */
const AT: Record<string, (g: Campaign, seat: number, pick: Choice, options: Choice[]) => boolean> = {
  "a kept Advocate discards Rogue Admirals, Arms or F1102 for a Prelude": (g, seat, pick) => g.fate[seat] === "F4" && pick.kind === "prelude" && DISCARDS.includes(pick.card),
  "the Judge's Chosen acts with the Judge's Flagship": (g, seat) => g.judge(seat) >= 0 && !!g.flagship[g.judge(seat)],
  "a completed Pirate in a Prelude with Hoard resources": (g, seat) => g.fate[seat] === "F12" && g.objective[seat] === 0 && g.hoard.length > 0 && !!g.turn?.prelude && g.turn.seat === seat,
  "a Golem in a closed slot": (g) => (g.golems ?? []).some((x) => x.seat !== null && x.slot !== null && x.slot !== 6 && x.slot >= g.open(g.players[x.seat])),
  "a Regent with Rogue Admirals at a battle": (g, seat, _, options) => !!g.regent[seat] && g.players[seat].guild.some((c) => ROGUES.includes(c.id)) && options.some((o) => o.kind === "battle"),
  "Edenguard or Blightkin declared": (g) => g.eden[0] || g.kin[0],
};
const CHAPTER: Record<string, (g: Campaign) => boolean> = {
  "someone holds The Arbiter at a chapter's end": (g) => g.players.some((p) => p.guild.some((c) => c.id === "F2403")),
  "the Naturalist holds the Twisted Passage with Blight at an Act III chapter's end": (g) => {
    const s = g.fate.indexOf("F21");
    return g.era === 3 && s >= 0 && g.fresh.length > TWISTED && g.fresh[TWISTED][g.B] > 0 && g.holds(TWISTED, s);
  },
  "the Judge with Edenguard or Blightkin declared at an Act III chapter's end": (g) => g.era === 3 && g.fate.includes("F24") && (g.eden[0] || g.kin[0]),
  "a law of a Fate nobody holds at a chapter's end": (g) => g.laws.some((id) => /^F\d+$/.test(id) && !g.fate.includes(id.slice(0, -2))),
};

export function reach(seed: number, n: number) {
  const out: Record<string, number> = {};
  const bump = (k: string) => (out[k] = (out[k] ?? 0) + 1);
  const bot = fated(undefined, (process.env.ADD ?? "").split("+").filter(Boolean));
  for (let i = 0; i < n; i++) {
    const players = 2 + ((seed + i) % 3);
    const g = new Campaign({ players, rng: mulberry32(100_003 * seed + i), policies: bot });
    const hit = new Set<string>();
    let [era, chapter] = [g.era, g.chapter];
    let last: Record<string, boolean> = {};
    const end = () => {
      for (const k in last) if (last[k]) (bump(`events ${k}`), hit.add(k));
    };
    for (let d = g.decision(); d; d = g.decision()) {
      if (g.era !== era || g.chapter !== chapter) (end(), ([era, chapter] = [g.era, g.chapter]));
      last = Object.fromEntries(Object.entries(CHAPTER).map(([k, f]) => [k, f(g)]));
      const i = bot.choose(g, d);
      const pick = d.options[i];
      for (const [k, f] of Object.entries(AT)) if (f(g, d.seat, pick, d.options)) (bump(`events ${k}`), hit.add(k));
      for (const kind of new Set(d.options.map((o) => o.kind))) bump(`offered ${kind}`);
      bump(`taken ${pick.kind}`);
      if (d.options.some((o) => o.kind === "stop")) for (const kind of new Set(d.options.map((o) => o.kind))) (bump(`beside ${kind}`), pick.kind === "stop" && bump(`stopped ${kind}`));
      g.apply(pick);
    }
    end();
    for (const k of hit) bump(`campaigns ${k}`);
    bump("campaigns");
  }
  return out;
}

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "1500" } } });
  const t = await parallel<Record<string, number>>(import.meta.url, "reach", [], Number(args.n));
  const n = t.campaigns;
  console.log(`${n} campaigns of fated in every seat, 2 to 4 players\n`);
  for (const k of [...Object.keys(AT), ...Object.keys(CHAPTER)]) console.log(`${(((t[`campaigns ${k}`] ?? 0) / n) * 100).toFixed(1).padStart(5)}% of campaigns, ${String(t[`events ${k}`] ?? 0).padStart(6)} times: ${k}`);
  console.log("\noption kinds: decisions offering them, times taken, offered beside stop, stop taken then");
  const kinds = Object.keys(t)
    .filter((k) => k.startsWith("offered "))
    .map((k) => k.slice(8));
  for (const k of kinds.sort((a, b) => (t[`taken ${a}`] ?? 0) / t[`offered ${a}`] - (t[`taken ${b}`] ?? 0) / t[`offered ${b}`]))
    console.log(`${String(t[`offered ${k}`]).padStart(8)} ${String(t[`taken ${k}`] ?? 0).padStart(8)} ${String(t[`beside ${k}`] ?? 0).padStart(8)} ${String(t[`stopped ${k}`] ?? 0).padStart(8)}  ${k}`);
}
