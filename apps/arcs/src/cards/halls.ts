import { copies, type Rule, SYMPATHY } from "./rule.ts";

/** The Halls cards' rules, by id. */
export const HALLS_RULES: Record<string, Rule> = {
  // Council Sympathizer
  RA12: { store: { at: SYMPATHY, in: "sympathy", of: "psionic" } },
  // the Radical's cards go back where they were tucked
  RA05: {
    secured(g, seat) {
      g.issued--;
      g.stack.push({ t: "song", seat });
    },
    crisis(g, card) {
      g.leave(card);
      g.issued--;
      if (g.comrade() >= 0) g.stack.push({ t: "freeing", seat: g.comrade() });
    },
  },
  RA20: {
    secured(g, seat) {
      g.issued--;
      g.stack.push({ t: "canvass", seat, left: g.congress(), mine: true });
    },
    crisis(g, card) {
      g.leave(card);
      g.issued--;
      g.stack.push({ t: "canvass", seat: g.fated("F26"), left: g.congress(), mine: false });
    },
  },
  // Secret War: every holder exposes the Spies on their cards
  ...copies(["SP05", "SP06"], {
    secured(g, seat, card) {
      g.bury(card);
      g.seizes(seat);
    },
    crisis(g, card) {
      for (const seat of g.order()) g.expose(seat);
      g.bury(g.leave(card));
    },
  }),
  SO06: {
    secured(g, seat, card) {
      // it says nothing of where it goes, so it stays with its player and does nothing
      g.scrapped.push(card);
      g.stack.push({ t: "beckon", seat });
    },
  },
  // Violent Rhetoric
  BO05: {
    secured(g, seat, card) {
      g.shuffleIn(card);
      g.stack.push({ t: "propaganda", seat, search: true });
    },
    crisis: (g) => void g.stack.push({ t: "declare", seat: g.initiative, ambitions: ["warlord", "tyrant"], must: true }),
  },
};
