import { BURY, copies, type Rule, SYMPATHY } from "./rule.ts";

const TUCK = { says: "Tuck this card.", goes: "tuck" } as const;

/** The Halls cards' rules, by id. */
export const HALLS_RULES: Record<string, Rule> = {
  // Council Sympathizer
  RA12: { store: { says: "You may spend Psionic on this card.", at: SYMPATHY, in: "sympathy", of: "psionic" } },
  // Free States Revolt
  RA05: {
    crisis: [
      TUCK,
      {
        says: "The player with Solidarity chooses a Regent city to replace with a Free city, or damages each Imperial ship at a Free piece.",
        does: (g) => g.comrade() >= 0 && g.stack.push({ t: "freeing", seat: g.comrade() }),
      },
    ],
    secured: [{ says: "You may replace any city you control with a Free city to gain any number of matching resources.", does: (g, seat) => g.stack.push({ t: "song", seat }) }, TUCK],
  },
  // Freestate Congress
  RA20: {
    crisis: [
      TUCK,
      {
        says: "For each Free city with a Cadre, the Radical places a matching resource from Growing Discontent on an ambition box.",
        does: (g) => g.stack.push({ t: "canvass", seat: g.fated("F26"), left: g.congress(), mine: false }),
      },
    ],
    secured: [
      {
        says: "You resolve the Crisis (not the Radical) and may gain any of these resources instead of placing them.",
        does: (g, seat) => g.stack.push({ t: "canvass", seat, left: g.congress(), mine: true }),
      },
      TUCK,
    ],
  },
  // Secret War
  ...copies(["SP05", "SP06"], {
    crisis: [
      {
        says: "Instead of stealing cards, all Spies are exposed.",
        does(g) {
          for (const seat of g.order()) g.expose(seat);
        },
      },
      BURY,
    ],
    secured: [{ says: "You seize the initiative.", does: (g, seat) => g.seizes(seat) }, BURY],
  }),
  // An Invitation
  SO06: {
    secured: [
      {
        says: "Declare an action card you don't have that isn't tucked in the Grand Ball.",
        does(g, seat, card) {
          // it says nothing of where it goes, so it stays with its player and does nothing
          g.send(card, "scrap");
          g.stack.push({ t: "beckon", seat });
        },
      },
    ],
  },
  // Violent Rhetoric
  BO05: {
    crisis: [{ says: "The player with initiative must declare Warlord or Tyrant.", does: (g) => g.stack.push({ t: "declare", seat: g.initiative, ambitions: ["warlord", "tyrant"], must: true }) }],
    secured: [
      { says: "Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck.", does: (g, seat) => g.stack.push({ t: "propaganda", seat, search: true }) },
      { says: "Shuffle this into the Court deck.", goes: "shuffle" },
    ],
  },
};
