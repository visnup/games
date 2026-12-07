import { parseArgs } from "node:util";
import { type Choice, Game, mulberry32, type Policy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";
import { expert } from "../src/search.ts";
import { VARIANTS } from "./variants.ts";

// How bots use the Court, per player and for the winner: Guild preludes, the abilities only a Court
// card offers, what pays for each influence and secure, and the combo of influencing with a psionic
// and securing with a relic on a turn when Administration was led. A chance counts once per turn in
// which the option came up. Uses count every choice applied, lone options the engine takes too.

const { values: args } = parseArgs({ options: { n: { type: "string", default: "500" }, players: { type: "string", default: "4" }, bot: { type: "string", default: "hard" } } });
const bot: Policy = args.bot === "hard" ? hard : args.bot === "expert" ? expert : (VARIANTS[args.bot] ?? defaultPolicy);
const ABILITIES = ["prelude", "manufacture", "synthesize", "pressgang", "execute", "abduct", "trade"] as const;
type Tally = Record<string, number>;
const add = (t: Tally, k: string, x = 1) => (t[k] = (t[k] ?? 0) + x);

for (const players of args.players.split(",").map(Number)) {
  const all: Tally = {};
  const winners: Tally = {};
  let [games, won] = [0, 0];
  const rng = mulberry32(players);
  for (let i = 0; i < Number(args.n); i++) {
    const g = new Game({ players, rng, policies: bot });
    const seats: Tally[] = g.players.map(() => ({}));
    const seen = new Set<string>();
    let [turns, turn, spent] = [0, g.turn, ""];
    let did = new Set<string>();
    const begin = () => {
      [turn, turns, did] = [g.turn, turns + 1, new Set()];
      const p = g.turn && g.players[g.turn.seat];
      if (p && g.lead?.suit === "administration" && p.slots.includes("psionic") && p.slots.includes("relic")) add(seats[p.seat], "combo chances");
    };
    const apply = g.apply.bind(g);
    g.apply = (c: Choice) => {
      if (g.turn !== turn) begin();
      const seat = g.turn?.seat;
      if (seat !== undefined) {
        if (c.kind === "spend") spent = c.as;
        if (c.kind === "influence" || c.kind === "secure") {
          const by = g.stack.at(-1)?.t === "free" ? spent : "pip";
          add(seats[seat], `${c.kind} by ${by === "pip" ? `${g.turn!.suit} pip` : by}`);
          add(seats[seat], c.kind);
          did.add(`${c.kind} ${by}`);
          if (did.has("influence psionic") && did.has("secure relic") && !did.has("combo")) {
            did.add("combo");
            if (g.lead?.suit === "administration") add(seats[seat], "combo");
          }
        }
        if ((ABILITIES as readonly string[]).includes(c.kind)) add(seats[seat], c.kind);
      }
      apply(c);
    };
    for (let d = g.decision(); d; d = g.decision()) {
      if (g.turn !== turn) begin();
      for (const k of ABILITIES) {
        if (!d.options.some((o) => o.kind === k) || seen.has(`${turns}${k}`)) continue;
        seen.add(`${turns}${k}`);
        add(seats[d.seat], `${k} chances`);
      }
      g.apply(d.options[bot.choose(g, d)]);
    }
    games++;
    g.players.forEach((p, s) => add(seats[s], "guild held", p.guild.length));
    for (const t of seats) for (const [k, x] of Object.entries(t)) add(all, k, x);
    if (g.winner !== null) {
      won++;
      for (const [k, x] of Object.entries(seats[g.winner])) add(winners, k, x);
    }
  }
  console.log(`${games} games of ${players} among ${args.bot}: a game, per player and for the winner`);
  console.log("                                    player   winner   used when offered");
  const paid = (kind: string) =>
    Object.keys(all)
      .filter((k) => k.startsWith(`${kind} by`))
      .sort((a, b) => all[b] - all[a]);
  for (const k of [...ABILITIES, "influence", ...paid("influence"), "secure", ...paid("secure"), "combo", "guild held"]) {
    const used = all[k] ?? 0;
    const chances = all[`${k} chances`] ?? 0;
    const rate = chances ? `${((100 * used) / chances).toFixed(0)}% of ${(chances / games / players).toFixed(2)}` : "";
    console.log(`${(k.includes(" by ") ? `  ${k}` : k).padEnd(34)}${(used / games / players).toFixed(2).padStart(8)}${((winners[k] ?? 0) / won).toFixed(2).padStart(9)}   ${rate}`);
  }
}
