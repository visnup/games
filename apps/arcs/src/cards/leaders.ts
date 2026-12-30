// The leaders. A campaign plays them the same way.
import type { Game } from "../game.ts";
import { SLOTS } from "../map.ts";
import { play, type Rule } from "./rule.ts";

export const LEADER_RULES: Record<string, Rule<Game>> = {
  // Anarchist
  LEAD13: {
    actions: [
      play({
        says: "In systems with Loyal ships, you may tax Rival cities ignoring control, and you may tax empty building slots like Loyal cities.",
        as: "tax",
        kind: "tax",
        offers(g, seat, out) {
          g.buildings.forEach((bs, s) => {
            if (g.ships(s, seat)) for (let slot = 0; slot < Math.min(bs.length, SLOTS[s]); slot++) if (!bs[slot] && !g.tapped(seat, s, slot)) out.push({ kind: "tax", system: s, slot });
          });
        },
      }),
    ],
  },
};
