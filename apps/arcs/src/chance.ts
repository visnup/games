import { score, unpack } from "kit/trees.ts";
import { ARTIFACTS } from "./artifacts.ts";
import { AMBITIONS } from "./cards.ts";
import { type Game, TARGET } from "./game.ts";
import { RESOURCES, SYSTEMS } from "./map.ts";
import artifactModel from "./packed/chance-artifacts.ts";
import model from "./packed/chance.ts";
import { WORTH } from "./players.ts";

const forest = unpack(model);
const artifactForest = unpack(artifactModel);

export const FEATURES = [
  ...["players", "chapter", "power", "margin", "behind", "short", "rivalshort", "leaders", "initiative"],
  ...["cities", "ports", "fresh", "damaged", "rivalships", "agents", "court", "guild", "rivalguild", "outrage"],
  ...RESOURCES,
  ...AMBITIONS.map((a) => `${a}lead`),
];

/** A seat's numbers at a chapter's end. */
export function features(g: Game, seat: number): number[] {
  const p = g.players[seat];
  const rivals = g.players.filter((q) => q.seat !== seat);
  const best = Math.max(...rivals.map((q) => q.power));
  let [cities, ports, fresh, damaged] = [0, 0, 0, 0];
  const fleet = rivals.map(() => 0);
  for (let s = 0; s < (g.feature ? g.fresh.length : SYSTEMS); s++) {
    fresh += g.fresh[s][seat];
    damaged += g.damaged[s][seat];
    rivals.forEach((q, i) => (fleet[i] += g.fresh[s][q.seat] + g.damaged[s][q.seat]));
    for (const b of g.buildings[s]) if (b?.owner === seat) b.kind === "city" ? cities++ : ports++;
  }
  return [
    g.n,
    g.chapter,
    p.power,
    p.power - best,
    rivals.filter((q) => q.power > p.power).length,
    TARGET[g.n] - p.power,
    TARGET[g.n] - best,
    +!!p.leader,
    +(g.initiative === seat),
    cities,
    ports,
    fresh,
    damaged,
    Math.max(...fleet),
    p.agents,
    g.court.reduce((x, c) => x + +(c.agents[seat] > Math.max(...c.agents.filter((_, o) => o !== seat))), 0),
    p.guild.length,
    Math.max(...rivals.map((q) => q.guild.length)),
    p.outrage.length,
    ...RESOURCES.map((r) => g.holding(p.seat, r)),
    ...AMBITIONS.map((a) => g.count(a, p.seat) - Math.max(g.neutral?.[a] ?? 0, ...rivals.map((q) => g.count(a, q.seat)))),
  ];
}

export const ARTIFACT_FEATURES = [...FEATURES, "worth", "rivalworth", ...ARTIFACTS.map((a) => a.id), "rivalartifacts"];

/** A leader's worth to Hard when the model was fit: change `WORTH` for a leader and refit it. */
const worth = (g: Game, seat: number) => WORTH[g.players[seat].leader!]?.[5 - g.n] ?? 0;

/** `features`, the leaders' worths and who holds each artifact: 1 for `seat`, -1 for a Rival. */
export function artifactFeatures(g: Game, seat: number): number[] {
  const artifacts = g.trove?.artifacts ?? [];
  const rivals = g.players.filter((q) => q.seat !== seat);
  return [
    ...features(g, seat),
    worth(g, seat),
    Math.max(...rivals.map((q) => worth(g, q.seat))),
    ...ARTIFACTS.map(({ id }) => {
      const held = artifacts.find((a) => a.id === id);
      return held ? (held.seat === seat ? 1 : -1) : 0;
    }),
    artifacts.filter((a) => a.seat !== seat).length,
  ];
}

/** A seat's chance of winning the game, from the board as a chapter starts. `scripts/basevalue.py` fits the models. */
export function chance(g: Game, seat: number) {
  if (g.over) return +(g.winner === seat);
  return 1 / (1 + Math.exp(-(g.trove ? score(artifactForest, artifactFeatures(g, seat)) : score(forest, features(g, seat)))));
}
