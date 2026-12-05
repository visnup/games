import type { Choice, Decision, Game, Policy } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { redeal } from "./decisions.ts";

/** The card decisions: leading, following and seizing. */
const CARDS = new Set<Choice["kind"]>(["lead", "pass", "play", "seize"]);

/**
 * A player that plays each card decision's options out on `deals` redeals, the same redeals for
 * every option, and picks the best Power margin. Everyone plays on as they're seated, with the
 * default in its own seat. Every other decision is the default's.
 */
export function playouts(deals: number): Policy {
  const self: Policy = {
    choose(g: Game, d: Decision) {
      if (!d.options.every((c) => CARDS.has(c.kind))) return defaultPolicy.choose(g, d);
      const seed = Math.floor(g.rng() * 2 ** 31);
      let [pick, top] = [0, -Infinity];
      d.options.forEach((option, i) => {
        let total = 0;
        for (let j = 0; j < deals; j++) {
          const c = redeal(g, d.seat, seed + j);
          c.policies = c.policies.map((p) => (p === self ? defaultPolicy : p));
          try {
            c.run(option);
          } catch {
            total -= 30;
            continue;
          }
          total += c.players[d.seat].power - Math.max(...c.players.map((p) => (p.seat === d.seat ? -Infinity : p.power))) + (c.winner === d.seat ? 10 : 0);
        }
        if (total > top) [pick, top] = [i, total];
      });
      return pick;
    },
  };
  return self;
}
