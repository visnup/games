import { parseArgs } from "node:util";
import { easy } from "../src/easy.ts";
import { Game, mulberry32, type Policy } from "../src/game.ts";
import { hard } from "../src/hard.ts";
import { defaultPolicy } from "../src/players.ts";

// What play looks like among one kind of bot, for the README: how cards are played, what the
// actions go to, when ambitions are declared, how battles roll and how games end.

const { values: args } = parseArgs({ options: { n: { type: "string", default: "500" }, players: { type: "string", default: "4,3,2" }, bot: { type: "string", default: "hard" } } });
const bot: Policy = args.bot === "hard" ? hard : args.bot === "easy" ? easy : defaultPolicy;
const pct = (x: number, of: number) => `${((100 * x) / of).toFixed(1)}%`;

for (const players of args.players.split(",").map(Number)) {
  const plays = new Map<string, number>();
  const actions = new Map<string, number>();
  const declares = new Map<number, number>();
  let cardDecisions = 0;
  let actionCount = 0;
  let [battles, assault, skirmish, raid] = [0, 0, 0, 0];
  let [chapters, power, margin, seizes] = [0, 0, 0, 0];
  const rng = mulberry32(players);
  const n = Number(args.n);
  for (let i = 0; i < n; i++) {
    const g = new Game({ players, rng, policies: bot });
    for (let d = g.decision(); d; d = g.decision()) {
      const c = d.options[bot.choose(g, d)];
      if (c.kind === "lead" || c.kind === "play" || c.kind === "pass") {
        cardDecisions++;
        const k = c.kind === "play" ? c.mode : c.kind;
        plays.set(k, (plays.get(k) ?? 0) + 1);
        if (c.kind === "lead" && c.declare) declares.set(g.chapter, (declares.get(g.chapter) ?? 0) + 1);
      }
      if (c.kind === "seize" && c.card) seizes++;
      if (["tax", "build", "repair", "move", "battle", "influence", "secure"].includes(c.kind)) {
        actionCount++;
        const k = c.kind === "build" || c.kind === "repair" ? `${c.kind} ${c.piece}` : c.kind;
        actions.set(k, (actions.get(k) ?? 0) + 1);
      }
      if (c.kind === "battle") [battles, assault, skirmish, raid] = [battles + 1, assault + c.assault, skirmish + c.skirmish, raid + c.raid];
      g.apply(c);
    }
    chapters += g.chapter;
    const sorted = g.players.map((p) => p.power).sort((a, b) => b - a);
    power += sorted[0];
    margin += sorted[0] - sorted[1];
  }
  console.log(`\n${n} games of ${players} among ${args.bot === "hard" ? "Hard" : args.bot === "easy" ? "Easy" : "Medium"} bots`);
  console.log(`chapters ${(chapters / n).toFixed(2)}, winner's Power ${(power / n).toFixed(1)}, ahead of second by ${(margin / n).toFixed(1)}`);
  console.log(`card plays: ${[...plays].map(([k, v]) => `${k} ${pct(v, cardDecisions)}`).join(", ")}; seizes ${(seizes / n).toFixed(2)} a game`);
  console.log(
    `declared a game, by chapter: ${[...declares]
      .sort((a, b) => a[0] - b[0])
      .map(([ch, v]) => `${ch}: ${(v / n).toFixed(2)}`)
      .join(", ")}`,
  );
  console.log(
    `actions: ${[...actions]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${pct(v, actionCount)}`)
      .join(", ")}`,
  );
  console.log(`battles ${(battles / n).toFixed(1)} a game, dice a battle: ${(assault / battles).toFixed(2)} assault, ${(skirmish / battles).toFixed(2)} skirmish, ${(raid / battles).toFixed(2)} raid`);
}
