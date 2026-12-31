// The leaders. A campaign plays them the same way.
import type { Game } from "../game.ts";
import { SLOTS } from "../map.ts";
import { play, type Rule } from "./rule.ts";

export const LEADER_RULES: Record<string, Rule<Game>> = {
  // Profiteer
  LEAD26: {
    powers: [
      {
        says: "When you seize the initiative, you may discard a Guild card you hold to gain 3 resources of its suit.",
        on: "seize",
        offers: (g, t, id, out) => g.players[t.seat].guild.forEach((_, target) => out.push({ kind: "use", card: id, target })),
        does(g, { seat }, c) {
          const { id, suit } = g.players[seat].guild[c.target!];
          g.drop(seat, id);
          g.log?.(`${seat} discards ${id}`);
          for (let i = 0; i < 3; i++) g.gain(seat, suit!);
        },
      },
    ],
  },
  // Elder
  LEAD01: {
    fought: {
      says: "After defending in battle, you may influence if the attacker took any Trophies.",
      after: (g, seat, c, attacker) => (seat === attacker ? undefined : { t: "beloved", seat, trophies: g.trophied(g.players[attacker]) }),
    },
  },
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
  // Quartermaster
  LEAD16: {
    fought: {
      says: "After any battle with you, repair 1 Loyal ship in the battle system per starport on the map you control.",
      after: (g, seat) => ({ t: "resilient", seat }),
      drills: (g, seat, s) => g.damaged[s][seat] > 0 && g.docks(seat) > 0,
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
