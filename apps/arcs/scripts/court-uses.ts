import { parseArgs } from "node:util";
import { Game, mulberry32, type Policy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";
import { expert } from "../src/search.ts";

// How often bots use what their Court cards let them do, per player and for the winner: Guild
// preludes and the abilities only a Court card offers. A use counts once per pick. A chance counts
// once per turn in which the option came up.

const { values: args } = parseArgs({ options: { n: { type: "string", default: "500" }, players: { type: "string", default: "4" }, bot: { type: "string", default: "hard" } } });
const bot: Policy = args.bot === "hard" ? hard : args.bot === "expert" ? expert : defaultPolicy;
const KINDS = ["prelude", "manufacture", "synthesize", "pressgang", "execute", "abduct", "trade", "reroll", "secure"] as const;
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
    let turns = 0;
    let turn = g.turn;
    for (let d = g.decision(); d; d = g.decision()) {
      if (g.turn !== turn) [turn, turns] = [g.turn, turns + 1];
      const c = d.options[bot.choose(g, d)];
      for (const k of KINDS) {
        const offered = d.options.some((o) => o.kind === k && (k !== "reroll" || ("hits" in o && o.hits + o.blanks > 0)));
        if (!offered || seen.has(`${turns}${k}`)) continue;
        seen.add(`${turns}${k}`);
        add(seats[d.seat], `${k} chances`);
      }
      if (KINDS.includes(c.kind as (typeof KINDS)[number]) && (c.kind !== "reroll" || c.hits + c.blanks > 0)) add(seats[d.seat], c.kind);
      g.apply(c);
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
  console.log("                    player   winner   used when offered");
  for (const k of [...KINDS, "guild held"]) {
    const used = all[k] ?? 0;
    const chances = all[`${k} chances`] ?? 0;
    const rate = k === "guild held" || k === "secure" || !chances ? "" : `${((100 * used) / chances).toFixed(0)}% of ${(chances / games / players).toFixed(2)}`;
    console.log(`${k.padEnd(18)}${(used / games / players).toFixed(2).padStart(8)}${((winners[k] ?? 0) / won).toFixed(2).padStart(9)}   ${rate}`);
  }
}
