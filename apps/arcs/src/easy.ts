import type { Choice, Decision, Game } from "./game.ts";
import { isGate, SLOTS } from "./map.ts";
import { best, heuristic, NAMES, picking, type StepName, STEPS } from "./players.ts";

/** Medium's steps that act in the Prelude, which Easy goes without. */
const PRELUDE: StepName[] = ["broker", "toss", "spies", "union", "muster", "interests", "silver", "fence", "charm", "corrupt", "spend"];

/** Battle a fleet at most half the size of ours, or buildings no ship defends, with as many dice as we can. */
const battle = picking(["battle"], (g: Game, d: Decision) => {
  // the battle is on, and only its dice are left to pick
  if (g.stack.at(-1)?.t === "railgun") return STEPS.battle(g, d);
  return best(d, "battle", (c) => {
    const theirs = g.ships(c.system, c.defender);
    if (c.assault || g.fresh[c.system][d.seat] < 2 * theirs || (theirs ? c.raid : c.skirmish)) return null;
    return c.skirmish + c.raid;
  });
});

/** Rival cities to tax and room to build, as Medium's `move` counts them. */
const worth = (g: Game, seat: number, s: number) => 2 * g.buildings[s].filter((b) => b?.kind === "city" && b.owner !== seat).length + (SLOTS[s] && g.players[seat].cities && g.buildings[s].includes(null) ? 1 : 0);

/** Medium's `step`, but only to somewhere better, or from an idle planet to a gate, so ships don't move out and straight back. */
const onward = (step: "move" | "gate") =>
  picking(["move"], (g: Game, d: Decision) => {
    const options = d.options.filter((c) => {
      if (c.kind !== "move") return false;
      const from = worth(g, d.seat, c.from);
      return isGate(c.to) ? !from && !isGate(c.from) : from < worth(g, d.seat, c.to);
    });
    const i = STEPS[step](g, { ...d, options });
    return i === undefined ? undefined : d.options.indexOf(options[i]);
  });

/** What Easy leaves alone unless a step picks it. */
const LEFT = new Set<Choice["kind"]>(["battle", "move", "prelude", "spend", "prune"]);
/** Turn down whatever the other steps did, where Medium picks at random. */
const decline = (g: Game, d: Decision) => {
  const rest = d.options.flatMap((c, i) => (LEFT.has(c.kind) ? [] : [i]));
  return rest.length && rest.length < d.options.length ? rest[Math.floor(g.rng() * rest.length)] : undefined;
};

/**
 * Online Easy, for a first game: Medium without its Prelude, battling only when the odds are plain.
 * One Easy at a table of Medium wins 14.9%, 19.0% and 32.2% at 4, 3 and 2 players. One Medium at a
 * table of Easy wins 40.0%, 52.7% and 68.4% (12,000 games each).
 */
export const easy = heuristic(...NAMES.filter((s) => !PRELUDE.includes(s) && s !== "rest").map((s) => (s === "battle" ? battle : s === "move" || s === "gate" ? onward(s) : s)), decline);
