import type { Game } from "./game.ts";

/**
 * Each Guild card's worth in Power to the end of the game: what giving it to a random seat at a
 * random chapter start added to that seat's final margin, against the card out of the game, with
 * Hard in every seat (`scripts/gift.ts`, 200,000 games of 4 on 2026-12-06, averaged over chapters
 * 1 to 3, each ±0.4).
 */
export const WORTH: Record<string, number> = {
  BC01: 1.96, BC02: 1.88, BC03: 2.06, BC04: 4.1, BC05: 3.48, BC06: 2.26, BC07: 2.03, BC08: 1.07, BC09: 1.72, BC10: 2.75, BC11: 3.61, BC12: 3.02, BC13: 2.94,
  BC14: 2.88, BC15: 2.76, BC16: 1.58, BC17: 3.39, BC18: 2.88, BC19: 1.75, BC20: 2.25, BC21: 2.14, BC22: 1.17, BC23: 1.29, BC24: 2.1, BC25: 1.52,
};

/** `seat`'s Power margin over the strongest Rival, counting each held Guild card at its worth. */
export function worthMargin(g: Game, seat: number) {
  const v = (s: number) => g.players[s].power + g.players[s].guild.reduce((x, c) => x + (WORTH[c.id] ?? 0), 0);
  return v(seat) - Math.max(...g.players.map((q) => (q.seat === seat ? -Infinity : v(q.seat))));
}
