// The base game's Court cards. A campaign plays them the same way.
import { AMBITIONS } from "../cards.ts";
import type { Game } from "../game.ts";
import { DISCARD, type Rule } from "./rule.ts";

export const BASE_RULES: Record<string, Rule<Game>> = {
  // Mass Uprising
  BC26: { secured: [{ says: "Choose a cluster on the map. You place 1 ship in each system of that cluster.", does: (g, seat) => g.stack.push({ t: "uprising", seat }) }, DISCARD] },
  // Populist Demands
  BC27: { secured: [{ says: "You may declare any ambition. (An ambition marker must be Available.)", does: (g, seat) => g.placeable(seat) && g.stack.push({ t: "declare", seat, ambitions: AMBITIONS }) }, DISCARD] },
  // Outrage Spreads
  BC28: { secured: [{ says: "You may choose an Outrage type. Each player (even you) must Provoke Outrage of that type.", does: (g, seat) => g.stack.push({ t: "spreads", seat }) }, DISCARD] },
  // Song of Freedom
  BC29: {
    secured: [
      { says: "You may return any one city you control to its player board. If you do, you may seize the initiative.", does: (g, seat) => g.stack.push({ t: "song", seat }) },
      { says: "Shuffle this card into the Court deck.", goes: "shuffle" },
    ],
  },
  // Guild Struggle
  BC30: {
    secured: [
      {
        says: ["You may steal 1 Guild card from a Rival.", "Shuffle all Guild cards from the Court discard pile into the Court deck."],
        does: (g, seat) => g.stack.push({ t: "struggle" }, { t: "rob", seat, what: "guild", n: 1, optional: true }),
      },
      { says: "Discard Guild Struggle.", goes: "discard" },
    ],
  },
  // Call to Action
  BC31: {
    secured: [
      { says: "Draw 1 action card from the bottom of the action discard pile.", does: (g, seat) => g.players[seat].hand.push(...g.facedown(1).splice(0, 1)) },
      { says: "Discard Call to Action.", goes: "discard" },
    ],
  },
};
