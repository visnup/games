// The Court cards of the base game and the campaign, as the campaign plays them.
import { AMBITIONS } from "../cards.ts";
import { cluster, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { BURY, type Crisis, DISCARD, type Rule } from "./rule.ts";

/** Blight Looms' Crisis: its repairs, then its new Blight as either print words it. */
const MENDS: Crisis = {
  says: "Repair all Blight in the rolled cluster.",
  does(g, card) {
    const c = g.rolled.cluster;
    g.report(
      `${card.id} repairs ${g.B}'s ships`,
      g.damaged.map((x, s) => (s < SYSTEMS && cluster(s) === c ? x[g.B] : 0)),
    );
    for (let s = c * 4; s < c * 4 + 4; s++) g.mend(s, g.B);
  },
};
const looms = (says: string): Crisis => ({
  says,
  does(g, card) {
    const before = g.damaged.map((x) => x[g.B]);
    for (let s = g.rolled.symbol; s < SYSTEMS; s += 4) if (!g.fresh[s][g.B] && !g.damaged[s][g.B]) g.infest(s, 1, true);
    g.report(
      `${card.id} places ${g.B}'s damaged ships`,
      g.damaged.map((x, s) => x[g.B] - before[s]),
    );
  },
});

export const COURT_RULES: Record<string, Rule> = {
  // Mass Uprising
  BC26: {
    crisis: [
      {
        says: "Destroy every damaged ship.",
        does(g, card) {
          for (let o = 0; o <= g.E; o++)
            g.report(
              `${card.id} destroys ${o}'s damaged ships`,
              g.damaged.map((x) => x[o]),
            );
          for (let s = 0; s < g.fresh.length; s++) for (let o = 0; o <= g.E; o++) g.scrap(s, o);
        },
      },
      BURY,
    ],
    secured: [{ says: "Choose a cluster on the map. You place 1 ship in each system of that cluster.", does: (g, seat) => g.stack.push({ t: "uprising", seat }) }, DISCARD],
  },
  // Outrage Spreads
  BC28: {
    crisis: [
      DISCARD,
      {
        says: "Each player Provokes Outrage of the rolled planet.",
        does(g) {
          const r = TYPE[g.rolled.cluster * 4 + g.rolled.symbol]!;
          for (const seat of g.order()) g.outrage(seat, r, null);
        },
      },
    ],
    secured: [{ says: "You may choose an Outrage type. Each player (even you) must Provoke Outrage of that type.", does: (g, seat) => g.stack.push({ t: "spreads", seat }) }, DISCARD],
  },
  // Call to Action
  BC31: {
    crisis: [
      {
        says: "The player with the most resources takes the When Secured action.",
        does(g) {
          // first in turn order on a tie
          const wealth = (seat: number) => RESOURCES.reduce((x, r) => x + g.owned(seat, r), 0);
          const seat = g.order().reduce((a, b) => (wealth(b) > wealth(a) ? b : a));
          g.players[seat].hand.push(...g.facedown(1).splice(0, 1));
        },
      },
      { says: "Discard Call to Action.", goes: "discard" },
    ],
    secured: [
      { says: "Draw 1 action card from the bottom of the action discard pile.", does: (g, seat) => g.players[seat].hand.push(...g.facedown(1).splice(0, 1)) },
      { says: "Discard Call to Action.", goes: "discard" },
    ],
  },
  // Populist Demands
  CC11: {
    crisis: [
      {
        says: "Return the declared ambition marker of highest Power to Available Ambitions.",
        does(g) {
          const m = g.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
          if (!m) return;
          g.log?.(`the ${m.first}/${m.second} marker on ${m.box} returns to the Available Ambitions`);
          m.box = null;
        },
      },
    ],
    secured: [{ says: "You may declare any ambition. (An ambition marker must be Available.)", does: (g, seat) => g.markers.some((m) => !m.box) && g.stack.push({ t: "declare", seat, ambitions: AMBITIONS }) }, BURY],
  },
  // Council Intrigue
  CC12: {
    crisis: [
      {
        says: "Flip the Imperial Council to In Session. Move agents from here to it. Bury this card.",
        does(g, card) {
          const i = g.court.findIndex((c) => c.card === card) + +(g.tucked !== null);
          g.convene();
          const [{ agents }] = g.court.splice(
            g.court.findIndex((c) => c.card === card),
            1,
          );
          const council = g.court.find((c) => c.card.kind === "council")!;
          agents.forEach((k, owner) => (council.agents[owner] += k));
          g.bury(card);
          g.refill(i);
        },
      },
    ],
    secured: [
      { says: "Flip the Imperial Council to In Session.", does: (g) => g.convene() },
      { says: "You may move any Loyal agents from here to other Court cards (even the Council).", does: (g, seat, card, loyal) => g.stack.push({ t: "agents", seat, n: loyal }) },
      BURY,
    ],
    // Guild Conspiracy
    kit: {
      crisis: [{ says: "Bury this card, and refill the Court using the topmost Guild card from the discard pile if possible. Shuffle the Court deck.", goes: "conspire" }],
      secured: [
        { says: "Seize the initiative,", does: (g, seat) => g.canSeize(seat) && g.seizes(seat) },
        { says: "then resolve this card's Crisis.", goes: "conspire" },
      ],
    },
  },
  // Diplomatic Fiasco
  CC13: {
    crisis: [
      BURY,
      {
        says: "In turn order, each player with more Guild cards than agents in their supply must discard Guild cards until their Guild cards equal their agents.",
        does: (g) => g.each((seat) => ({ t: "fiasco", seat })),
      },
    ],
    secured: [{ says: "Rivals resolve the Crisis.", does: (g, seat) => g.each((rival) => rival !== seat && { t: "fiasco", seat: rival }) }, BURY],
    kit: {
      crisis: [{ says: "In turn order, each player must return 1 Favor.", does: (g) => g.each((seat) => g.favors[seat].some(Boolean) && { t: "forfeit", seat }) }],
      secured: [
        {
          says: "Take 1 agent of each Rival as a Favor from their supply or a card in the Court.",
          does(g, seat) {
            const rivals = g.order().filter((s) => s !== seat && (g.players[s].agents || g.court.some((c) => c.agents[s])));
            if (rivals.length) g.stack.push({ t: "poach", seat, rivals });
          },
        },
        BURY,
      ],
    },
  },
  // Song of Freedom
  CC14: {
    crisis: [{ says: "The player with the most Power must replace a Loyal city with a Free city.", does: (g) => g.stack.push({ t: "anthem", seat: g.ahead()[0] }) }],
    secured: [
      { says: "You may replace any Loyal or Rival city you control with a Free city. If you do, you may seize the initiative.", does: (g, seat) => g.stack.push({ t: "song", seat }) },
      { says: "Shuffle this card into the Court deck.", goes: "shuffle" },
    ],
    // Free States Revolt
    kit: {
      crisis: [{ says: "The First Regent must replace a Loyal city with a Free city.", does: (g) => g.first !== null && g.stack.push({ t: "anthem", seat: g.first }) }],
      secured: [{ says: "You may replace any city you control with a Free city to gain any number of matching resources.", does: (g, seat) => g.stack.push({ t: "song", seat }) }, BURY],
    },
  },
  // Blight Looms
  CC15: {
    crisis: [MENDS, looms("Place 1 damaged Blight at each planet of the rolled symbol with no Blight."), BURY],
    secured: [{ says: "You may destroy all damaged Blight in a cluster with Loyal pieces.", does: (g, seat) => g.stack.push({ t: "looms", seat }) }, BURY],
    kit: {
      crisis: [MENDS, looms("Place 1 damaged Blight at each planet of the rolled symbol with none."), BURY],
      secured: [{ says: "Choose a system. Place 1 fresh ship there for each Blight in its cluster.", does: (g, seat) => g.stack.push({ t: "looms", seat }) }, BURY],
    },
  },
};
