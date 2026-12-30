import type { CampaignTask } from "../campaign.ts";
import { ROGUES } from "../fates.ts";
import { SHIP } from "../game.ts";
import { cluster, RESOURCES } from "../map.ts";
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
  // Empire Falls
  F109: {
    secured(g, seat, card, loyal) {
      g.stack.push({ t: "agents", seat, n: loyal });
      g.bury(card);
    },
    crisis(g, card) {
      if (g.rolled.symbol !== 1) return;
      // all at once, so the title passes to nobody
      const regents = g.order().filter((seat) => g.regent[seat]);
      for (const seat of regents) g.regent[seat] = false;
      for (const seat of regents) g.outlaw(seat);
      g.report(
        `${card.id} destroys ${g.E}'s damaged ships`,
        g.damaged.map((x) => x[g.E]),
      );
      g.report(
        `${card.id} damages ${g.E}'s ships`,
        g.fresh.map((x) => x[g.E]),
      );
      for (let s = 0; s < g.fresh.length; s++) {
        g.perish(g.E, g.damaged[s][g.E]);
        [g.fresh[s][g.E], g.damaged[s][g.E]] = [0, g.fresh[s][g.E]];
      }
      g.ditch(g.leave(card));
    },
  },
  // Navy Reprisal
  F115: {
    secured: (g, seat, card) => void g.stack.push({ t: "reprisal", seat, card }),
    crisis(g, card) {
      g.reprisal(0, g.fresh.length);
      g.bury(g.leave(card));
    },
  },
  // Rumors Spread
  ...copies(["F1209", "F1210"], {
    secured(g, seat, card) {
      g.ditch(card);
      g.stack.push({ t: "rumor", seat });
    },
    crisis(g, card) {
      const hidden = g.rumors.filter((r) => !r.up && cluster(r.system) === g.rolled.cluster);
      for (const r of hidden) {
        r.up = true;
        g.disperse(r.agents);
      }
      if (hidden.length) g.ditch(g.leave(card));
    },
  }),
  // Feast Day
  ...copies(["F1613", "F1614"], {
    secured(g, seat, card) {
      g.bury(card);
      g.stack.push({ t: "feast", seat });
    },
    crisis(g, card) {
      // scrapped with the agents on it
      const { agents } = g.court.find((c) => c.card === card)!;
      agents.forEach((k, owner) => (g.eaten[owner] = (g.eaten[owner] ?? 0) + k));
      agents.fill(0);
      g.scrapped.push(g.leave(card));
    },
  }),
  // Blight Purge
  ...copies(["F1307", "F1308", "F1309"], {
    secured(g, seat, card) {
      g.players.forEach((q, o) => {
        const t = q.trophies[g.B];
        if (o === seat) q.power += 2 * t[SHIP];
        else [g.blight, t[SHIP]] = [g.blight + t[SHIP], 0];
      });
      g.ditch(card);
    },
    crisis(g, card) {
      for (const q of g.players) q.power += 2 * q.trophies[g.B][SHIP];
      g.bury(g.leave(card));
    },
  }),
  // Blight Panic
  F1310: {
    secured(g, seat, card) {
      g.bury(card);
      g.stack.push({ t: "looms", seat, keep: true });
    },
    crisis(g, card) {
      // each player returns a Loyal agent of their choice from the Court for each Blight at a Loyal building or Flagship, then it's buried
      const panics = g.order().flatMap((seat): Extract<CampaignTask, { t: "panic" }>[] => {
        let k = 0;
        for (let s = 0; s < g.fresh.length; s++) if (g.aboard(s, seat) || g.buildings[s].some((b) => b?.owner === seat)) k += g.ships(s, g.B);
        k = Math.min(
          k,
          g.court.reduce((x, { agents }) => x + agents[seat], 0),
        );
        return k ? [{ t: "panic", seat, k }] : [];
      });
      if (!panics.length) return g.bury(g.leave(card));
      panics[panics.length - 1].card = card;
      g.stack.push(...panics.reverse());
    },
  },
  // Planet-Eater Loose
  F1111: {
    secured(g, seat, card) {
      // take() rolled its 3 hits
      g.players[seat].power += 3;
      if (g.facedown(1).length) g.players[seat].hand.push(g.discard.shift()!);
      g.bury(card);
    },
    crisis(g) {
      // only the event die rerolls, and the planet the first roll named breaks
      const { symbol } = g.rolled;
      const again = 1 + (Math.floor(g.rng() * 6) % 3);
      g.log?.(`Planet-Eater Loose rolls ${["arrow", "moon", "hex"][again - 1]}`);
      if (again !== symbol || g.broken.length >= 6) return;
      g.hammer = g.rolled.cluster * 4 + symbol;
      g.shatter();
    },
  },
  // Against Hegemony: "Scrap this if no Banners are on the map."
  ...copies(["F1009", "F1010"], {
    secured(g, seat, card) {
      if (!g.banners.length) return void g.scrapped.push(card);
      g.ditch(card);
      // a Rival takes the Banners they control as Trophies
      if (seat !== g.herald) g.stack.push({ t: "colors", seat });
    },
    crisis(g, card) {
      if (g.banners.length) g.bury(g.leave(card));
      else g.scrapped.push(g.leave(card));
    },
  }),
  // Imperial Defectors
  ...copies(["F710", "F711"], {
    secured: (g, seat, card) => void g.stack.push({ t: "defectors", seat, card }),
    crisis(g, card) {
      g.defect(g.rolled.cluster);
      g.bury(g.leave(card));
    },
  }),
  // Command Chaos
  F713: {
    secured(g, seat, card) {
      g.shuffleIn(card);
      g.stack.push({ t: "enlist", seat }, { t: "sway", seat });
    },
    crisis(g, card) {
      for (const pile of g.players.map((p) => p.guild)) {
        const k = pile.findIndex((c) => c.id === "F702");
        if (k >= 0) g.attachments.push({ under: card, card: pile.splice(k, 1)[0] });
      }
      g.kidnap(card, "F702");
      const rogues = g.dredge((c) => ROGUES.includes(c.id));
      if (rogues.length) g.shuffleIn(...rogues);
    },
  },
};
