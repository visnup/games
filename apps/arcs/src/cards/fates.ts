import { RESOURCES } from "../map.ts";
import { ARSENAL, copies, HOARD, LEAGUE, type Rule, VAULT, WELL } from "./rule.ts";

/** The Fate cards' rules, by id. */
export const FATE_RULES: Record<string, Rule> = {
  // Well of Empathy
  F1403: { store: { at: WELL, in: "well", of: "psionic", takes: ["psionic"] } },
  // Pirate Hoard
  F1202: { store: { at: HOARD, in: "hoard" } },
  // Merchant League
  F302: { store: { at: LEAGUE, in: "league", frozen: () => true } },
  // Arsenal Keepers
  F1503: { store: { at: ARSENAL, in: "arsenal", of: "weapon", frozen: () => true, takes: ["weapon"] } },
  // Green Vault: frozen for whoever knows it. What they froze stays with them, thawed, once the card leaves (F2002 FAQ)
  F2002: { store: { at: VAULT, in: "vault", held: (g, seat) => g.keeper === seat, frozen: (g, seat) => g.knows(seat, "F2002"), takes: ["material", "fuel"] } },
  // Guild Struggle
  F411: {
    secured: (g, seat, card) => void g.stack.push({ t: "mend", card }, { t: "rob", seat, what: "guild", n: 1, optional: true }),
    crisis(g, card) {
      g.bury(g.leave(card));
      g.gifts = [];
      g.each((seat) => ({ t: "pass", seat }));
    },
  },
  // Guild Fair: Rival agents leave the Court's Guild cards
  F416: {
    secured(g, seat, card) {
      g.bury(card);
      for (const x of g.court) if (x.card.kind === "guild") g.disperse(x.agents, (o) => o !== seat);
      g.fair([seat]);
    },
    crisis(g, card) {
      g.bury(g.leave(card));
      g.fair(g.order());
    },
  },
  // Guilds Withdraw
  F422: {
    secured(g, seat, card) {
      g.bury(card);
      g.each((rival) => rival !== seat && { t: "withdraw", seat: rival });
    },
    crisis(g, card) {
      g.bury(g.leave(card));
      if (g.rolled.symbol !== 2) g.each((seat) => ({ t: "withdraw", seat }));
    },
  },
  // Call to Pilgrimage
  F905: {
    secured: (g, seat, card) => void g.stack.push({ t: "pilgrimage", seat, card }),
    crisis: (g) => g.rolled.symbol === 1 && g.each((seat) => ({ t: "withdraw", seat, discard: true })),
  },
  // Seek the Portal
  ...copies(["F909", "F910", "F911"], {
    secured: (g, seat, card) => void g.stack.push({ t: "seek", seat, card }),
    crisis: (g) => g.each((seat) => ({ t: "scrapShip", seat })),
  }),
  // Golem Worship
  ...copies(["F517", "F518", "F519"], {
    secured(g, seat, card) {
      g.ditch(card);
      g.stack.push({ t: "idol", seat });
    },
    crisis(g, card) {
      g.bury(g.leave(card));
      g.each((seat) => g.golems.some((x) => x.seat === seat) && { t: "worship", seat });
    },
  }),
  // Terror Strike
  ...copies(["F620", "F621"], {
    secured(g, seat, card) {
      g.terror(seat);
      g.shuffleIn(card);
    },
    crisis(g, card) {
      g.terror(null);
      g.shuffleIn(g.leave(card));
    },
  }),
  // Itinerant Empaths
  ...copies(["F1406", "F1407"], {
    secured(g, seat, card) {
      g.ditch(card);
      g.fill(seat, "psionic");
    },
    crisis(g, card) {
      // the least Power, the earliest in turn order among a tie
      const low = Math.min(...g.players.map((p) => p.power));
      const seat = g.order().find((s) => g.players[s].power === low)!;
      g.ditch(g.leave(card));
      g.fill(seat, "psionic");
    },
  }),
  // Extortion
  ...copies(["F323", "F324"], {
    secured(g, seat, card) {
      g.ditch(card);
      g.stack.push({ t: "rob", seat, what: "any", n: 1, optional: false });
    },
    crisis(g, card) {
      g.ditch(g.leave(card));
      // whoever has the most of a type, ties included, discards 1 of it. "Most" counts the play area. The player picks the discard off the board, the Hoard or the Well: frozen ones and a Monopoly's supply stay.
      for (const r of RESOURCES.toReversed()) {
        const have = g.players.map((_, seat) => g.owned(seat, r));
        const most = Math.max(...have);
        if (most) g.each((seat) => have[seat] === most && { t: "extort", seat, r });
      }
    },
  }),
  // Political Intrigue
  ...copies(["F205", "F206", "F207"], {
    secured(g, seat, card) {
      g.ditch(card);
      g.boons(g.order().flatMap((from) => (from === seat ? [] : [{ from, to: seat, by: seat }])));
    },
    crisis(g, card) {
      g.bury(g.leave(card));
      // the arrow gives left, the moon both ways, and the hex right
      const { symbol } = g.rolled;
      g.boons(g.order().flatMap((from) => [...(symbol < 3 ? [{ from, to: (from + 1) % g.n, by: from }] : []), ...(symbol > 1 ? [{ from, to: (from + g.n - 1) % g.n, by: from }] : [])]));
    },
  }),
};
