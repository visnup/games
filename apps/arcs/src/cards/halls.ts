import { name, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { label, MACHINES } from "../cards.ts";
import { same } from "../game.ts";
import { act, BURY, copies, RIOTS, type Rule, STRIKES, SYMPATHY, TWISTED, TYPED } from "./rule.ts";

const TUCK = { says: "Tuck this card.", goes: "tuck" } as const;

/** The Halls cards' rules, by id. */
export const HALLS_RULES: Record<string, Rule> = {
  // Solidarity
  RA04: {
    kit: {
      declared: {
        says: "When you declare or win an ambition, you may attach Free Cities Revolt to the Imperial Council and flip it to In Session.",
        does: (g, seat) => g.stack.push({ t: "solidarity", seat }),
      },
      actions: [
        act({
          says: "Rally (Influence): Place a damaged Cadre at its matching planet. If it's on the map already, you may remove it first.",
          as: "influence",
          kind: "rally",
          offers(g, seat, out) {
            if (!g.cadres.length) return;
            for (let s = 0; s < SYSTEMS; s++) {
              const c = TYPE[s] && g.cadres[RESOURCES.indexOf(TYPE[s]!)];
              if (c && c.by === null && !(c.at === s && c.worn >= 2)) out.push({ kind: "rally", system: s });
            }
          },
          does(g, seat, c) {
            const cadre = g.cadres[RESOURCES.indexOf(TYPE[c.system]!)];
            [cadre.at, cadre.worn] = [c.system, 2];
            g.log?.(`${seat} places a damaged Cadre at ${name(c.system)}`);
          },
        }),
      ],
    },
  },
  // Clashes
  BO03: {
    kit: {
      actions: [
        act({
          says: "Clash (Battle): Choose a card in the Court with Loyal agents. You roll 1 skirmish die plus one per Loyal agent there, and Rivals roll 1 skirmish die per agent of theirs there. For each hit, take a Rival agent as a Trophy, and vice versa.",
          as: "battle",
          kind: "clash",
          offers: (g, seat, out) => g.court.forEach(({ agents }, card) => agents[seat] && agents.some((k, o) => k && o !== seat) && out.push({ kind: "clash", card })),
          does: (g, seat, c) => g.clash(seat, c.card),
        }),
      ],
    },
  },
  // Machine Age
  MA03: {
    kit: {
      actions: [
        act({
          says: "Expand the Machine Mind (Build): Tuck a action card from your hand, except an event, into this card, keeping its suit and number visible, then spend a number of different resources, Captives, and Trophies equal to the number of cards tucked here. Draw a Machine action card of your choice.",
          as: "build",
          kind: "expand",
          offers(g, seat, out) {
            if (g.mind && g.forged.length < MACHINES.length && g.items(seat).length > g.mind.length) for (const card of g.players[seat].hand) if (!card.event) out.push({ kind: "expand", card });
          },
          does(g, seat, c) {
            const p = g.players[seat];
            p.hand = p.hand.filter((x) => !same(x, c.card));
            g.mind!.push(c.card);
            g.log?.(`${seat} expands the Machine Mind with ${label(c.card)}`);
            g.stack.push({ t: "forge", seat }, { t: "fee", seat, left: g.mind!.length, from: 0 });
          },
        }),
      ],
    },
  },
  // Reach Congress
  RA21: {
    kit: {
      declared: {
        says: "When you declare an ambition you're winning, you may place resources you hold onto that ambition box.",
        does: (g, seat, a) => g.pledges.length && a !== "edenguard" && a !== "blightkin" && g.places(a)[seat] === 1 && g.stack.push({ t: "pledge", seat, a }),
      },
    },
  },
  // Tax Riots
  RA07: {
    crisis: [{ says: "Damage each city at a Cadre, except Solidarity's holder.", does: (g, card) => g.unrest(card, "city") }],
    secured: [
      BURY,
      {
        says: "Tax all Loyal cities.",
        does(g, seat) {
          const left = g.dues(seat);
          if (left.length) g.stack.push({ t: "riots", seat, left });
        },
      },
    ],
    court: RIOTS,
  },
  // Starport Strikes
  RA08: {
    crisis: [{ says: "Damage each starport at a Cadre, except Solidarity's holder.", does: (g, card) => g.unrest(card, "starport") }],
    secured: [
      BURY,
      {
        says: ["Repair all Loyal ships at Loyal starports.", "Damage all fresh Rival ships at their own starports."],
        does(g, seat) {
          for (let s = 0; s < g.fresh.length; s++)
            for (let o = 0; o < g.n; o++) {
              if (!g.starports(s, o)) continue;
              if (o === seat) g.mend(s, o);
              // the Twisted Passage: only a Crisis harms Rivals there
              else g.maim(s, o, s === TWISTED ? 0 : g.loose(s, o));
            }
        },
      },
    ],
    court: STRIKES,
  },
  // Council Sympathizer
  RA12: { store: { says: "You may spend Psionic on this card.", at: SYMPATHY, in: "sympathy", of: "psionic", counts: TYPED } },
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
    court: { says: "Players may infiltrate without spending a resource.", infiltrate: "free" },
  }),
  // An Invitation
  SO06: {
    secured: [
      {
        says: [
          "Declare an action card you don't have that isn't tucked in the Grand Ball.",
          "If a Rival holds it, they must give it to you and draw the bottom action card from the discard pile.",
          "Otherwise, you draw the bottom action card from the discard pile.",
        ],
        does(g, seat, card) {
          // it says nothing of where it goes, so it stays with its player and does nothing
          g.send(card, "scrap");
          g.stack.push({ t: "beckon", seat });
        },
      },
    ],
  },
  // Council Inquisitor
  CO03: { crisis: [{ says: "Take 1 Favor from a Regent's supply.", holder: (g, seat) => g.stack.push({ t: "tribute", seat }) }] },
  // Spies
  SP03: {
    kit: {
      crisis: [
        {
          says: "Players steal Guild cards (unless Protected) with spies, returning them.",
          // Secret War exposes them instead
          holder: (g, seat) => g.spies && !g.court.some(({ card }) => card.id === "SP05" || card.id === "SP06") && g.stack.push({ t: "heist", seat }),
        },
      ],
    },
  },
  // Violent Rhetoric
  BO05: {
    crisis: [{ says: "The player with initiative must declare Warlord or Tyrant.", does: (g) => g.stack.push({ t: "declare", seat: g.initiative, ambitions: ["warlord", "tyrant"], must: true }) }],
    secured: [
      { says: "Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck.", does: (g, seat) => g.stack.push({ t: "propaganda", seat, search: true }) },
      { says: "Shuffle this into the Court deck.", goes: "shuffle" },
    ],
    court: { says: "Players may declare Warlord or Tyrant with any card number.", declare: ["warlord", "tyrant"] },
  },
};
