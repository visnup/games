import type { CampaignTask } from "../campaign.ts";
import { ROGUES } from "../fates.ts";
import { SHIP } from "../game.ts";
import { cluster, RESOURCES } from "../map.ts";
import { ARSENAL, BURY, copies, DISCARD, HOARD, LEAGUE, type Rule, VAULT, WELL } from "./rule.ts";

/** The Fate cards' rules, by id. */
export const FATE_RULES: Record<string, Rule> = {
  // Well of Empathy
  F1403: { store: { says: "You may hold any number of Psionic here.", at: WELL, in: "well", of: "psionic", takes: ["psionic"] } },
  // Pirate Hoard
  F1202: { store: { says: "You may place resources you steal here.", at: HOARD, in: "hoard" } },
  // Merchant League
  F302: { store: { says: "These resources are frozen except for the Transfer Asset action in Summits.", at: LEAGUE, in: "league", frozen: () => true } },
  // Arsenal Keepers
  F1503: {
    store: { says: ["When you take a Weapon, you may place it here instead.", "Weapons on this card are frozen."], at: ARSENAL, in: "arsenal", of: "weapon", frozen: () => true, takes: ["weapon"] },
  },
  // Green Vault: what its holder froze stays with them, thawed, once the card leaves (F2002 FAQ)
  F2002: {
    store: {
      says: ["When you take Material or Fuel, you may place it in your Captives.", "Material and Fuel in your Captives are frozen."],
      at: VAULT,
      in: "vault",
      held: (g, seat) => g.keeper === seat,
      frozen: (g, seat) => g.knows(seat, "F2002"),
      takes: ["material", "fuel"],
    },
  },
  // Guild Struggle
  F411: {
    crisis: [
      { says: "Bury Guild Struggle.", goes: "bury" },
      {
        says: "In turn order, each player gives 1 Guild card to their left, except the card they were given.",
        does(g) {
          g.gifts = [];
          g.each((seat) => ({ t: "pass", seat }));
        },
      },
    ],
    secured: [
      {
        says: "You may steal 1 Guild card from a Rival. Shuffle all Guild cards from the Court discard pile into the Court deck. Bury Guild Struggle.",
        does: (g, seat, card) => g.stack.push({ t: "mend", card }, { t: "rob", seat, what: "guild", n: 1, optional: true }),
      },
    ],
  },
  // Guild Fair
  F416: {
    crisis: [BURY, { says: "Players secure all Guild cards that they currently can.", does: (g) => g.fair(g.order()) }],
    secured: [
      BURY,
      {
        says: "Return all Rival agents from Guild cards in the Court.",
        does(g, seat) {
          for (const x of g.court) if (x.card.kind === "guild") g.disperse(x.agents, (o) => o !== seat);
        },
      },
      { says: "Secure all Guild cards that you currently can.", does: (g, seat) => g.fair([seat]) },
    ],
  },
  // Guilds Withdraw
  F422: {
    crisis: [BURY, { says: "If a hex or arrow was rolled, each player in turn order must bury 1 Guild card.", does: (g) => g.rolled.symbol !== 2 && g.each((seat) => ({ t: "withdraw", seat })) }],
    secured: [{ says: "Each Rival must bury 1 Guild card.", does: (g, seat) => g.each((rival) => rival !== seat && { t: "withdraw", seat: rival }) }, BURY],
  },
  // Call to Pilgrimage
  F905: {
    crisis: [{ says: "If arrow was rolled, each player in turn order must discard 1 Guild card.", does: (g) => g.rolled.symbol === 1 && g.each((seat) => ({ t: "withdraw", seat, discard: true })) }],
    secured: [
      {
        says: "Choose a suit of a Guild card you have. Clockwise from you, each Rival must discard all of their Guild cards of that suit. Shuffle Call to Pilgrimage into the Court deck.",
        does: (g, seat, card) => g.stack.push({ t: "pilgrimage", seat, card }),
      },
    ],
  },
  // Seek the Portal
  ...copies(["F909", "F910", "F911"], {
    crisis: [{ says: "In turn order, each player must scrap 1 Loyal ship on the map.", does: (g) => g.each((seat) => ({ t: "scrapShip", seat })) }],
    secured: [
      {
        says: "If you control the Portal token, scrap any number of any ships in its system. Gain 2 Power per ship scrapped. Shuffle this card into the Court deck.",
        does: (g, seat, card) => g.stack.push({ t: "seek", seat, card }),
      },
    ],
  }),
  // Golem Worship
  ...copies(["F517", "F518", "F519"], {
    crisis: [
      BURY,
      {
        says: "In turn order, each player with any Golems must return 1 Loyal city to their player board.",
        does: (g) => g.each((seat) => g.golems.some((x) => x.seat === seat) && { t: "worship", seat }),
      },
    ],
    secured: [{ says: "Take any Golem and flip it to Awake.", does: (g, seat) => g.stack.push({ t: "idol", seat }) }, DISCARD],
  }),
  // Terror Strike
  ...copies(["F620", "F621"], {
    crisis: [
      { says: "Destroy all damaged pieces at planets matching any players' Outrage.", does: (g) => g.terror(null) },
      { says: "Shuffle this into the Court deck.", goes: "shuffle" },
    ],
    secured: [
      { says: "Resolve the Crisis but do not destroy Loyal pieces.", does: (g, seat) => g.terror(seat) },
      { says: "Shuffle this into the Court deck.", goes: "shuffle" },
    ],
  }),
  // Itinerant Empaths
  ...copies(["F1406", "F1407"], {
    crisis: [
      DISCARD,
      {
        says: "The player with the least Power gains Psionic up to their number of empty resource slots.",
        does(g) {
          // the earliest in turn order among a tie
          const low = Math.min(...g.players.map((p) => p.power));
          g.fill(
            g.order().find((s) => g.players[s].power === low)!,
            "psionic",
          );
        },
      },
    ],
    secured: [{ says: "Gain Psionic up to your number of empty resource slots.", does: (g, seat) => g.fill(seat, "psionic") }, DISCARD],
  }),
  // Extortion
  ...copies(["F323", "F324"], {
    crisis: [
      DISCARD,
      {
        says: "For each resource type, the player with most of it, or the players tied for the most of it, must discard 1 resource of that type.",
        does(g) {
          // "Most" counts the play area. The player picks the discard off the board, the Hoard or the Well: frozen ones and a Monopoly's supply stay.
          for (const r of RESOURCES.toReversed()) {
            const have = g.players.map((_, seat) => g.owned(seat, r));
            const most = Math.max(...have);
            if (most) g.each((seat) => have[seat] === most && { t: "extort", seat, r });
          }
        },
      },
    ],
    secured: [{ says: "Steal 1 resource from a Rival.", does: (g, seat) => g.stack.push({ t: "rob", seat, what: "any", n: 1, optional: false }) }, DISCARD],
  }),
  // Political Intrigue
  ...copies(["F205", "F206", "F207"], {
    crisis: [
      BURY,
      {
        says: "Each player gives Favors as follows. If arrow was rolled, give one to your left. If hex was rolled, give one right. If moon was rolled, give one to both your left and right.",
        does(g) {
          const { symbol } = g.rolled;
          g.boons(g.order().flatMap((from) => [...(symbol < 3 ? [{ from, to: (from + 1) % g.n, by: from }] : []), ...(symbol > 1 ? [{ from, to: (from + g.n - 1) % g.n, by: from }] : [])]));
        },
      },
    ],
    secured: [{ says: "Take 1 Favor from each Rival.", does: (g, seat) => g.boons(g.order().flatMap((from) => (from === seat ? [] : [{ from, to: seat, by: seat }]))) }, DISCARD],
  }),
  // Empire Falls
  F109: {
    crisis: [
      {
        says: "If arrow was rolled, all Regents become Outlaws, hit each Imperial ship on the map, and discard this card.",
        does(g, card) {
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
            g.scrap(s, g.E);
            g.maim(s, g.E);
          }
          g.send(card, "discard");
        },
      },
    ],
    secured: [{ says: "You may take any Loyal agents from here and place them on other Court cards.", does: (g, seat, card, loyal) => g.stack.push({ t: "agents", seat, n: loyal }) }, BURY],
  },
  // Navy Reprisal
  F115: {
    crisis: [{ says: "Each Imperial ship hits 1 ship of each Outlaw in its system, fresh ships first.", does: (g) => g.reprisal(0, g.fresh.length) }, BURY],
    secured: [
      {
        says: "You may resolve the Crisis in one cluster you choose, or you may hit all Imperial ships in a cluster you choose. Bury this card.",
        does: (g, seat, card) => g.stack.push({ t: "reprisal", seat, card }),
      },
    ],
  },
  // Rumors Spread
  ...copies(["F1209", "F1210"], {
    crisis: [
      {
        says: "In the rolled cluster, flip all Rumor tokens face up and return all agents on them. If this flipped any Rumors, discard this card.",
        does(g, card) {
          const hidden = g.rumors.filter((r) => !r.up && cluster(r.system) === g.rolled.cluster);
          for (const r of hidden) {
            r.up = true;
            g.disperse(r.agents);
          }
          if (hidden.length) g.send(card, "discard");
        },
      },
    ],
    secured: [{ says: "You may place an agent on a Rumor token in a system with Loyal pieces.", does: (g, seat) => g.stack.push({ t: "rumor", seat }) }, DISCARD],
  }),
  // Feast Day
  ...copies(["F1613", "F1614"], {
    crisis: [
      {
        says: "Scrap this card and agents on it.",
        does(g, card) {
          const { agents } = g.court.find((c) => c.card === card)!;
          agents.forEach((k, owner) => (g.eaten[owner] = (g.eaten[owner] ?? 0) + k));
          agents.fill(0);
          g.send(card, "scrap");
        },
      },
    ],
    secured: [{ says: "You may replace 1 Rival city that has a Seat token with a Loyal city.", does: (g, seat) => g.stack.push({ t: "feast", seat }) }, BURY],
  }),
  // Blight Purge
  ...copies(["F1307", "F1308", "F1309"], {
    crisis: [
      {
        says: "Each player gains 2 Power per Blight Trophy they have.",
        does(g) {
          for (const q of g.players) q.power += 2 * q.trophies[g.B][SHIP];
        },
      },
      BURY,
    ],
    secured: [
      { says: "Gain 2 Power per Blight Trophy you have.", does: (g, seat) => (g.players[seat].power += 2 * g.players[seat].trophies[g.B][SHIP]) },
      {
        says: "Return all Blight Trophies of Rivals to the supply.",
        does(g, seat) {
          for (const q of g.players) if (q.seat !== seat) while (q.trophies[g.B][SHIP]) g.relinquish(q.seat, g.B, SHIP);
        },
      },
      DISCARD,
    ],
  }),
  // Blight Panic
  F1310: {
    crisis: [
      {
        says: "In turn order, each player must return 1 Loyal agent from the Court for each Blight at a Loyal building or Flagship. Bury this card.",
        does(g, card) {
          // each picks which agents. The last to pick buries the card.
          const panics = g.order().flatMap((seat): Extract<CampaignTask, { t: "panic" }>[] => {
            let k = 0;
            for (let s = 0; s < g.fresh.length; s++) if (g.aboard(s, seat) || g.buildings[s].some((b) => b?.owner === seat)) k += g.ships(s, g.B);
            k = Math.min(
              k,
              g.court.reduce((x, { agents }) => x + agents[seat], 0),
            );
            return k ? [{ t: "panic", seat, k }] : [];
          });
          if (!panics.length) return g.send(card, "bury");
          panics[panics.length - 1].card = card;
          g.stack.push(...panics.reverse());
        },
      },
    ],
    secured: [{ says: "Destroy all damaged Blight in a cluster with Loyal pieces, taking them as Trophies.", does: (g, seat) => g.stack.push({ t: "looms", seat, keep: true }) }, BURY],
  },
  // Planet-Eater Loose
  F1111: {
    crisis: [
      {
        says: "Roll the event die again. If you roll the same symbol, place a Broken World token on the rolled planet. Resolve the Breaking Worlds card.",
        does(g) {
          const { symbol } = g.rolled;
          const again = 1 + (Math.floor(g.rng() * 6) % 3);
          g.log?.(`Planet-Eater Loose rolls ${["arrow", "moon", "hex"][again - 1]}`);
          if (again !== symbol || g.broken.length >= 6) return;
          g.hammer = g.rolled.cluster * 4 + symbol;
          g.shatter();
        },
      },
    ],
    // take() rolled its 3 hits
    secured: [
      {
        says: "gain 3 Power, draw the bottom card from the action discard pile,",
        does(g, seat) {
          g.players[seat].power += 3;
          if (g.facedown(1).length) g.players[seat].hand.push(g.discard.shift()!);
        },
      },
      { says: "and bury this card.", goes: "bury" },
    ],
  },
  // Against Hegemony
  ...copies(["F1009", "F1010"], {
    crisis: [{ says: ["Scrap this if no Banners are on the map.", "Bury this card."], does: (g, card) => g.send(card, g.banners.length ? "bury" : "scrap") }],
    secured: [
      {
        says: ["Scrap this if no Banners are on the map.", "You may take any Banners you control as Trophies. Discard this card."],
        does(g, seat, card) {
          if (!g.banners.length) return g.send(card, "scrap");
          g.send(card, "discard");
          if (seat !== g.herald) g.stack.push({ t: "colors", seat });
        },
      },
    ],
  }),
  // Imperial Defectors
  ...copies(["F710", "F711"], {
    crisis: [{ says: "In the rolled cluster, replace all Imperial ships with ships of the Outlaw earliest in turn order.", does: (g) => g.defect(g.rolled.cluster) }, BURY],
    secured: [{ says: "You may discard this card or resolve the Crisis in a cluster of your choice.", does: (g, seat, card) => g.stack.push({ t: "defectors", seat, card }) }],
  }),
  // Command Chaos
  F713: {
    crisis: [
      {
        says: "Attach Imperial Officers here.",
        does(g, card) {
          for (const pile of g.players.map((p) => p.guild)) {
            const k = pile.findIndex((c) => c.id === "F702");
            if (k >= 0) g.attachments.push({ under: card, card: pile.splice(k, 1)[0] });
          }
          g.kidnap(card, "F702");
        },
      },
      {
        says: "Shuffle all Rogue Admirals from the Court discard pile into the Court deck.",
        does(g) {
          const rogues = g.dredge((c) => ROGUES.includes(c.id));
          if (rogues.length) g.shuffleIn(...rogues);
        },
      },
    ],
    secured: [
      { says: "Influence once. You may become a Regent.", does: (g, seat) => g.stack.push({ t: "enlist", seat }, { t: "sway", seat }) },
      { says: "Shuffle this card into the Court deck.", goes: "shuffle" },
    ],
  },
};
