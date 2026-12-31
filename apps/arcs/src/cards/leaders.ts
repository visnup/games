// The leaders. A campaign plays them the same way.
import type { Game } from "../game.ts";
import { SLOTS } from "../map.ts";
import { play, type Rule } from "./rule.ts";

export const LEADER_RULES: Record<string, Rule<Game>> = {
  // Upstart
  LEAD04: { cannot: [{ says: "You cannot tax cities that you do not control.", tax: (g, seat, s) => !g.controls(s, seat), any: true }] },
  // Rebel
  LEAD05: { battle: { says: "In battle, you collect 2 extra dice.", more: () => 2, always: true } },
  // Corsair
  LEAD11: {
    battle: { says: "When attacking in battle, you cannot collect more assault dice than skirmish dice.", wary: true },
    rerolls: {
      says: "When attacking in battle, you may reroll raid dice up to the number of different resources you have.",
      of: "raid",
      max: (g, seat) => g.varied(seat),
    },
  },
  // Anarchist
  LEAD13: {
    cannot: [{ says: "You cannot tax Loyal cities.", tax: () => true }],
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
