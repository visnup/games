/**
 * Plays Hard games and, at each decision, tallies Medium's pick against Hard's, by a short label of
 * each. Prints the most common disagreements, to suggest rules Medium could learn from Hard.
 */
import { parseArgs } from "node:util";
import { type Choice, type Decision, Game, mulberry32 } from "../src/game.ts";
import { hard as model } from "../src/hard.ts";
import { expert } from "../src/search.ts";
import { isGate, TYPE } from "../src/map.ts";
import { defaultPolicy, want } from "../src/players.ts";

const { values: args } = parseArgs({
  options: { n: { type: "string", default: "200" }, players: { type: "string", default: "4" }, top: { type: "string", default: "30" }, moves: { type: "boolean" }, expert: { type: "boolean" } },
});

const say = (g: Game, d: Decision, c: Choice) => {
  const hand = g.players[d.seat].hand;
  const rank = (n: number) => (n === Math.max(...hand.map((x) => x.number)) ? "high" : n === Math.min(...hand.map((x) => x.number)) ? "low" : "mid");
  switch (c.kind) {
    case "lead":
      return `lead ${rank(c.card.number)} ${c.card.suit.slice(0, 5)}${c.declare ? " declare" : ""}`;
    case "play":
      return `${c.mode} ${rank(c.card.number)} ${c.card.suit.slice(0, 5)} on ${g.lead!.suit.slice(0, 5)}`;
    case "seize":
      return c.card ? `seize ${rank(c.card.number)}` : "no seize";
    case "move":
      if (!args.moves) return `move ${c.fresh === g.fresh[c.from][d.seat] ? "all" : "some"}${c.damaged ? "+dmg" : ""}`;
      return [
        "move",
        c.fresh === g.fresh[c.from][d.seat] ? "all" : "some",
        isGate(c.to) ? "gate" : "planet",
        g.players.some((q) => q.seat !== d.seat && g.present(c.to, q.seat)) ? "rivals" : "empty",
        g.buildings[c.to].some((b) => b && b.owner !== d.seat) ? "their-bldg" : "",
        g.controller(c.to) === d.seat ? "ours" : "",
        g.buildings[c.from].some((b) => b?.owner === d.seat) ? "leaves-bldg" : "",
      ]
        .filter(Boolean)
        .join(" ");
    case "tax":
      if (!args.moves) return "tax";
      return `tax ${TYPE[c.system]} ${g.buildings[c.system][c.slot]!.owner === d.seat ? "own" : "rival"} want ${want(g, TYPE[c.system]!)}${g.supply[TYPE[c.system]!] && g.empty(g.players[d.seat]) ? "" : " no-room"}`;
    case "build":
    case "repair":
      return `${c.kind} ${c.piece}`;
    case "battle":
      return args.moves
        ? `battle s${c.skirmish} a${c.assault} r${c.raid} vs ${g.ships(c.system, c.defender)} ships${g.buildings[c.system].some((b) => b?.owner === c.defender) ? " +bldg" : ""}`
        : `battle${c.raid ? " raid" : ""}`;
    default:
      return c.kind;
  }
};

const hard = args.expert ? expert : model;
const rng = mulberry32(1);
const pairs = new Map<string, number>();
const totals = new Map<string, number>();
for (let i = 0; i < Number(args.n); i++) {
  const g = new Game({ players: Number(args.players), rng, policies: hard });
  for (let d = g.decision(); d; d = g.decision()) {
    const h = hard.choose(g, d);
    const m = defaultPolicy.choose(g, d);
    const ms = say(g, d, d.options[m]);
    totals.set(ms, (totals.get(ms) ?? 0) + 1);
    if (h !== m) {
      const k = `${ms} → ${say(g, d, d.options[h])}`;
      pairs.set(k, (pairs.get(k) ?? 0) + 1);
    }
    g.apply(d.options[h]);
  }
}
console.log("Medium's pick → Hard's: decisions, share of Medium's picks of that label");
for (const [k, v] of [...pairs].sort((a, b) => b[1] - a[1]).slice(0, Number(args.top))) {
  const t = totals.get(k.split(" → ")[0])!;
  console.log(`${String(v).padStart(6)} ${((100 * v) / t).toFixed(0).padStart(3)}%  ${k}`);
}
