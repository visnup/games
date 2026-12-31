import type { Campaign, CampaignTask } from "../campaign.ts";
import { BANNER, COUNCIL, FAITH, ROGUES } from "../fates.ts";
import { type Action, AMBITIONS, type Ambition, highest } from "../cards.ts";
import { type Choice, pull, same, SHIP, type Target, type Task } from "../game.ts";
import { cluster, isGate, name, type Resource, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { shuffle } from "kit/rng.ts";
import { act, ARSENAL, box, BURY, CAPTIVE, copies, DISCARD, HOARD, LEAGUE, type Rule, type Tasks, TWISTED, TYPED, VAULT, WELL } from "./rule.ts";

/** Whether Golem `kind` is out of play: no player has it, and it isn't on the map. */
const gone = (kind: number) => (g: Campaign) => !g.golems.some((x) => x.kind === kind && (x.seat !== null || x.system !== null));

/** A system `seat` controls, for each of card `id`'s choices. */
const muster = (g: Campaign, seat: number, id: string, out: Choice[]) => {
  for (let s = 0; s < g.fresh.length; s++) if (g.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
};
/** A Guild Liaison, whose Prelude declares `a`, and whose holder may gain an `r` on a Copy to `action`. */
const liaison = (a: Ambition, says: string, action: Action, r: Resource, copy: string): Rule => ({
  copied: { says: copy, does: (g, seat, taken) => taken === action && g.stack.push({ t: "liaison", seat, resource: r }) },
  prelude: {
    says,
    offers(g, seat, { id }, i, out) {
      if (g.barred(seat, a) || !g.markers.some((m) => !m.box)) return;
      for (const [target, x] of g.court.entries()) if (!x.agents.some(Boolean) && !g.attachments.some((y) => y.under === x.card)) out.push({ kind: "prelude", card: id, target });
    },
    does(g, seat, c) {
      g.attachments.push({ under: g.court[c.target!].card, card: pull(g.players[seat].guild, (x) => x.id === c.card)[0] });
      g.declare(seat, a);
    },
  },
});
/** A Guildmaster of `suit`. */
const guildmaster = (suit: Resource, says: string): Rule => ({ declared: { says, does: (g, seat, a) => box(suit) === a && g.stack.push({ t: "guildmaster", seat, suit }) } });
/** A Cartel, whose Prelude steals an `r`. */
const cartel = (r: Resource, says: string): Rule => ({
  prelude: {
    says,
    offers(g, seat, { id }, i, out) {
      if (g.players.some((q) => q.seat !== seat && !g.guarded(q.seat) && g.stealable(q.seat, r)) && g.robs(seat, i, r)) out.push({ kind: "prelude", card: id });
    },
    does(g, seat, c) {
      g.drop(seat, c.card);
      g.stack.push({ t: "rob", seat, what: r, n: 1, optional: false });
    },
  },
});

/** Spreading the Faith's Teach, as either print words it. */
const teach = (says: string) =>
  act({
    says,
    as: "influence",
    kind: "teach",
    offers(g, seat, out) {
      if (!g.faith.length) return;
      const types = new Set<Resource | null>();
      // Campaign Kit One: or a city they control
      g.buildings.forEach((bs, s) => bs.some((b) => b?.kind === "city" && (b.owner === seat || (g.kit && g.controls(s, seat)))) && types.add(TYPE[s]));
      g.court.forEach(({ card }, i) => card.kind === "guild" && types.has(card.suit!) && !g.attachments.some((x) => x.under === card) && out.push({ kind: "teach", card: i }));
    },
    does(g, seat, c) {
      const k = g.faith.pop()!;
      g.attachments.push({ under: g.court[c.card].card, card: FAITH(k) });
      g.issued++;
      const i = g.facedown(1).findIndex((x) => !x.event && !(g.kit && x.faithful));
      if (i < 0) return;
      const [x] = g.discard.splice(i, 1);
      if (x.faithful) g.joined = g.joined.filter((n) => n !== x.number);
      g.burned.push(x);
    },
  });

/** A Refugees card, for planets of type `r`. */
const refugees = (id: string, r: Resource, gains: string): Rule => ({
  actions: [
    act({
      says: `Resettle (Build): Build a Free city on a ${r[0].toUpperCase()}${r.slice(1)} planet you control. If you do, clear your ${r[0].toUpperCase()}${r.slice(1)} Outrage, gain ${gains} up to your number of empty resource slots, and tuck this card under the Breaking Worlds card.`,
      as: "build",
      kind: "resettle",
      offers(g, seat, out) {
        if (g.freeCities) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === r && g.buildings[s].includes(null) && g.controls(s, seat)) out.push({ kind: "resettle", card: id, system: s });
      },
      // any Refugees card's record carries out a Resettle, so this reads the choice
      does(g, seat, c) {
        const r = TYPE[c.system]!;
        g.free(c.system, "city", seat);
        g.calm(seat, r);
        pull(g.players[seat].guild, (x) => x.id === c.card);
        g.issued--;
        g.untucked = g.untucked.filter((x) => x !== r);
        for (let k = g.empty(g.players[seat]); k > 0; k--) g.gain(seat, r);
      },
    }),
  ],
});

/** An agent onto a Rumor: one in a system with Loyal pieces, or `anywhere`. */
const RUMOR: Tasks["rumor"] = {
  options(g, t) {
    if (!g.players[t.seat].agents) return null;
    const out: Choice[] = [{ kind: "stop" }];
    g.rumors.forEach((r, token) => !r.agents[t.seat] && (t.anywhere || g.present(r.system, t.seat)) && out.push({ kind: "rumor", token }));
    return out.length > 1 ? out : null;
  },
  apply: {
    rumor(g, t, c) {
      g.stack.pop();
      g.rumors[c.token].agents[t.seat] = 1;
      g.players[t.seat].agents--;
    },
  },
};

const FEAST: Tasks["feast"] = {
  says: "You may replace 1 Rival city that has a Seat token with a Loyal city, keeping its Seat.",
  options(g, t) {
    const out: Choice[] = [{ kind: "stop" }];
    if (g.players[t.seat].cities) g.seats.forEach((_, c) => g.lord(c) !== null && g.lord(c) !== t.seat && out.push({ kind: "feast", cluster: c }));
    return out.length > 1 ? out : null;
  },
  apply: {
    feast(g, t, c) {
      g.stack.pop();
      const [s, slot] = g.seats[c.cluster]!;
      g.convert(s, slot, t.seat);
      g.seats[c.cluster] = [s, slot];
    },
  },
};
/** Against Hegemony asks for a Banner at a time. */
const COLORS: Tasks["colors"] = {
  says: "You may take any Banners you control as Trophies.",
  options(g, t) {
    const out = g.banners.filter((s) => g.controls(s, t.seat)).map((system): Choice => ({ kind: "colors", system }));
    return out.length ? [{ kind: "stop" }, ...out] : null;
  },
  apply: {
    colors(g, t, c) {
      g.banners.splice(g.banners.indexOf(c.system), 1);
      if (g.tattered.includes(c.system)) g.tattered.splice(g.tattered.indexOf(c.system), 1);
      g.prize(t.seat, g.herald!, BANNER);
    },
  },
};
/** Imperial Defectors: the `inter` task then asks where the card goes. */
const DEFECTORS: Tasks["defectors"] = {
  says: "You may resolve the Crisis in a cluster of your choice. Bury or discard this card.",
  options: () => [{ kind: "stop" }, ...[0, 1, 2, 3, 4, 5].map((cluster): Choice => ({ kind: "cluster", cluster }))],
  apply: {
    cluster(g, t, c) {
      g.stack.pop();
      g.stack.push({ t: "inter", seat: t.seat, card: t.card });
      g.defect(c.cluster);
    },
    stop(g, t) {
      g.stack.pop();
      g.stack.push({ t: "inter", seat: t.seat, card: t.card });
    },
  },
};

/** The Fate cards' rules, by id. */
export const FATE_RULES: Record<string, Rule> = {
  // Spirit of Freedom
  F224: {
    actions: [
      act({
        says: "You may secure cards from the Court where you are tied for most agents (but not zero) with a Rival who is not a Commonwealth Member.",
        as: "secure",
        kind: "secure",
        offers: (g, seat, out) => g.court.forEach((_, card) => g.spirit(seat, card) && out.push({ kind: "secure", card })),
      }),
    ],
  },
  // Prospectors
  F322: {
    actions: [
      act({
        says: "You may build cities on any planets if you don't have the Monopoly matching that planet type.",
        as: "build",
        kind: "build",
        offers(g, seat, out) {
          if (!g.players[seat].cities) return;
          for (let s = 0; s < SYSTEMS; s++) {
            if (!TYPE[s] || !g.buildings[s].includes(null) || g.monopolies[RESOURCES.indexOf(TYPE[s]!)] === seat) continue;
            if (!out.some((c) => c.kind === "build" && c.system === s && c.piece === "city" && !c.summon && !c.cloud && !c.flagship)) out.push({ kind: "build", system: s, piece: "city" });
          }
        },
      }),
    ],
  },
  // Pilgrims
  F908: {
    actions: [
      act({
        says: ["Use the Portal (Move): If you control the Portal token, take all Pilgrims from its system onto your objective card.", "Untuck a Seek the Portal card from here and place it on top of the Court deck."],
        as: "move",
        kind: "deliver",
        offers: (g, seat, out) => g.opened && g.controls(g.portal!, seat) && out.push({ kind: "deliver" }),
        does(g) {
          const here = g.pilgrims.map((s) => s === g.portal);
          g.delivered += here.filter(Boolean).length;
          g.pilgrims = g.pilgrims.filter((_, k) => !here[k]);
          g.walked = g.walked.filter((_, k) => !here[k]);
          g.untuck();
        },
      }),
    ],
  },
  // Building Bunkers
  F1803: {
    actions: [
      act({
        says: "You can build Bunkers on planets, max 1 per planet, in systems with Loyal pieces if you also scrap 1 agent from your supply.",
        as: "build",
        kind: "bunker",
        offers(g, seat, out) {
          if (!g.players[seat].agents || g.bunkers.length + g.wrecks.reduce((x, k) => x + (k ?? 0), 0) >= 9) return;
          // it captures an agent from a Rival's supply
          const rivals = g.players.flatMap((q, o) => (o !== seat && q.agents ? [o] : []));
          for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !g.bunkers.includes(s) && g.present(s, seat)) for (const rival of rivals.length ? rivals : [null]) out.push({ kind: "bunker", system: s, rival });
        },
        does(g, seat, c) {
          g.players[seat].agents--;
          g.eaten[seat] = (g.eaten[seat] ?? 0) + 1;
          g.bunkers.push(c.system);
          g.worn.push(g.hostile(c.system, seat) ? 2 : 0);
          if (c.rival !== null) g.capture(seat, c.rival);
        },
      }),
    ],
  },
  // Imperial Authority
  F102: {
    actions: [
      act({
        says: "You may tax any cities controlled by the Empire like they are Loyal, ignoring the Empire's Presence and Truce Laws.",
        as: "tax",
        kind: "tax",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++) if (g.fresh[s][g.E]) g.buildings[s].forEach((_, slot) => g.taxing(seat, s, slot, out));
        },
      }),
    ],
    taxed: { says: "(Don't take Captives.)", captive: (g, seat, c) => !g.fresh[c.system][g.E] },
  },
  // Tax Collectors
  F106: {
    taxed: {
      says: "When you tax an Outlaw's city, you may take the resource from their player board.",
      gain(g, seat, c, r) {
        const from = g.buildings[c.system][c.slot]?.owner ?? seat;
        if (from === seat || from >= g.n || g.regent[from] || !g.players[from].slots.includes(r)) return false;
        g.stack.push({ t: "collect", seat, from, resource: r });
        return true;
      },
    },
    tasks: {
      // from the supply, or from the Outlaw's board
      collect: {
        says: "When you tax an Outlaw's city, you may take the resource from their player board.",
        options: (g, t) => [{ kind: "collect", board: false }, { kind: "collect", board: true }, ...g.others(t.from, t.resource).map((slot): Choice => ({ kind: "collect", board: true, slot }))],
        apply: {
          collect(g, t, c) {
            g.stack.pop();
            if (!c.board) return g.gain(t.seat, t.resource);
            g.hold(t.seat, g.vacate(t.from, c.slot ?? g.players[t.from].slots.indexOf(t.resource)));
          },
        },
      },
    },
  },
  // Pirate Smugglers
  F1205: {
    actions: [
      act({
        says: "You may tax Rival cities with any Loyal ships, ignoring control,",
        as: "tax",
        kind: "tax",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++) if (g.ships(s, seat)) g.buildings[s].forEach((b, slot) => b && b.owner !== seat && b.owner < g.n && g.taxing(seat, s, slot, out));
        },
      }),
    ],
    taxed: { says: "but you do not capture an agent if you do not control it.", captive: (g, seat, c) => g.controls(c.system, seat) },
  },
  // Book of Liberation
  F204: {
    actions: [
      act({
        says: ["You may build Free buildings, except in Empire-controlled systems.", "When you build a Free building on a planet, clear your Outrage of its type."],
        as: "build",
        kind: "raise",
        offers(g, seat, out) {
          for (let s = 0; s < SYSTEMS; s++) {
            if (g.fresh[s][g.E] || !g.buildings[s].includes(null) || !g.present(s, seat)) continue;
            if (g.freeCities) out.push({ kind: "raise", system: s, piece: "city" });
            if (g.freeStarports) out.push({ kind: "raise", system: s, piece: "starport" });
          }
        },
        does(g, seat, c) {
          g.log?.(`${seat} builds a Free ${c.piece} at ${name(c.system)}`);
          g.free(c.system, c.piece, seat);
          if (TYPE[c.system]) g.calm(seat, TYPE[c.system]!);
        },
      }),
    ],
  },
  // Forgeworld, Blazeworld, Deadworld, Lostworld and Heartworld Refugees
  F1105: refugees("F1105", "material", "Material"),
  F1106: refugees("F1106", "fuel", "Fuel"),
  F1107: refugees("F1107", "weapon", "Weapons"),
  F1108: refugees("F1108", "relic", "Relic"),
  F1109: refugees("F1109", "psionic", "Psionic"),
  // Well of Empathy
  F1403: { store: { says: ["You may hold any number of Psionic here.", "Their raid cost is key key each."], at: WELL, keys: 2, in: "well", of: "psionic", takes: ["psionic"], counts: TYPED } },
  // Pirate Hoard
  F1202: {
    store: {
      says: [
        "You may place resources you steal here.",
        "Their raid cost is key key each.",
        "(You can spend them and add them to ambitions. Remember, you can raid Free buildings!)",
        "Outrage doesn't discard resources here.",
      ],
      at: HOARD,
      spared: true,
      steals: true,
      keys: 2,
      in: "hoard",
      counts: TYPED,
    },
  },
  // Merchant League
  F302: {
    store: { says: "These resources are frozen except for the Transfer Asset action in Summits.", at: LEAGUE, in: "league", frozen: () => true },
    crisis: [
      {
        says: "Discard all resources from here.",
        holder(g) {
          for (const r of g.league.splice(0)) g.expend(r);
        },
      },
    ],
    declared: { says: "When you declare an ambition, you may gain any 2 resources onto here.", does: (g, seat) => g.stack.push({ t: "league", seat, n: 2 }) },
  },
  // Arsenal Keepers
  F1503: {
    store: {
      says: ["When you take a Weapon, you may place it here instead.", "Weapons on this card are frozen.", "Their raid cost is key key each."],
      at: ARSENAL,
      keys: 2,
      in: "arsenal",
      of: "weapon",
      frozen: () => true,
      takes: ["weapon"],
    },
  },
  // Green Vault: what its holder froze stays with them, thawed, once the card leaves (F2002 FAQ)
  F2002: {
    store: {
      says: [
        "When you take Material or Fuel, you may place it in your Captives.",
        "Material and Fuel in your Captives are frozen.",
        "(They add to both Tyrant and Tycoon, and they return to the supply if Tyrant is scored.)",
      ],
      at: VAULT,
      in: "vault",
      held: (g, seat) => g.keeper === seat,
      frozen: (g, seat) => g.knows(seat, "F2002"),
      takes: ["material", "fuel"],
      counts: CAPTIVE,
    },
  },
  // Dealmakers
  F103: {
    actions: [
      act({
        says: "Bargain (Secure): Choose a Court card that a Rival could secure. They secure it but return agents they would capture. You influence once for each agent they had on the card, then you secure once.",
        as: "secure",
        kind: "bargain",
        offers(g, seat, out) {
          g.court.forEach(({ agents }, card) => {
            const rival = agents.findIndex((k, o) => o !== seat && k > 0 && agents.every((x, other) => other === o || x < k));
            if (rival >= 0) out.push({ kind: "bargain", card, rival });
          });
        },
        // the Rival secures and captures nobody. The Court refills before the influences and the secure.
        does(g, seat, c) {
          const { agents } = g.court[c.card];
          g.log?.(`${seat} bargains with ${c.rival}`);
          g.stack.push({ t: "bargain", seat, n: agents[c.rival] });
          g.disperse(agents, (o) => o !== c.rival);
          g.secure(c.rival, c.card, "captives");
        },
      }),
    ],
  },
  // Freedom Fighters
  F227: {
    actions: [
      act({
        says: "Incite Revolt (Battle): In a system with a fresh Free city, destroy all damaged Rival and Imperial ships, ignoring the Imperial Truce Law. Don't take Trophies.",
        as: "battle",
        kind: "revolt",
        offers(g, seat, out) {
          for (let s = 0; s < SYSTEMS; s++)
            if (g.buildings[s].some((b) => b?.owner === g.F && b.kind === "city" && !b.damaged) && g.revolted(seat, s).length && g.mayHarm(seat, s, g.revolted(seat, s))) out.push({ kind: "revolt", system: s });
        },
        does(g, seat, c) {
          const revolted = g.revolted(seat, c.system);
          g.ceasefire(seat, c.system, revolted);
          for (const o of revolted) {
            g.harm(c.system, o, seat);
            g.scrap(c.system, o);
          }
        },
      }),
    ],
  },
  // Guild Investigators
  F402: {
    actions: [
      act({
        says: "Recover (Move): Attach the topmost Guild card from the Court discard pile to a card in the Court with no agents.",
        as: "move",
        kind: "recover",
        offers(g, seat, out) {
          if (!g.courtDiscard.some((c) => c.kind === "guild")) return;
          // a tucked Council is "technically still" in the Court (FAQ on 13.2)
          if (g.tucked !== null && !g.attachments.some((x) => x.under.kind === "council")) out.push({ kind: "recover", card: -1 });
          g.court.forEach(({ card, agents }, i) => !agents.some(Boolean) && !g.attachments.some((x) => x.under === card) && out.push({ kind: "recover", card: i }));
        },
        does(g, seat, c) {
          const i = g.courtDiscard.findLastIndex((x) => x.kind === "guild");
          g.attachments.push({ under: c.card < 0 ? COUNCIL : g.court[c.card].card, card: g.courtDiscard.splice(i, 1)[0] });
          if (g.plays(seat, "F4") && g.has(seat, "F403")) g.advance(seat, 2);
        },
      }),
    ],
  },
  // Golem Beacon
  F502: {
    actions: [
      act({
        says: "Awaken (Influence): Take any Golems you control from the map and place them on your Golem Hearth card. Flip these Golems to Awake if you are winning a declared ambition.",
        as: "influence",
        kind: "awaken",
        offers: (g, seat, out) => g.golems.some((x) => x.system !== null && g.controls(x.system, seat)) && out.push({ kind: "awaken" }),
        does(g, seat) {
          const awake = g.winning(seat);
          g.golems.forEach((x, k) => {
            if (x.system === null || !g.controls(x.system, seat)) return;
            g.receive(seat, k);
            x.awake ||= awake;
          });
        },
      }),
    ],
  },
  // Informants
  F602: {
    actions: [
      act({
        says: "Spy (Influence): Once per turn, give your action card of highest number to a Rival. After you do, they must give you their action card of highest number.",
        as: "influence",
        kind: "spy",
        offers(g, seat, out) {
          if (!g.spied) for (const card of highest(g.players[seat].hand)) for (let to = 0; to < g.n; to++) if (to !== seat) out.push({ kind: "spy", to, card });
        },
        does(g, seat, c) {
          const [p, q] = [g.players[seat], g.players[c.to]];
          p.hand = p.hand.filter((x) => !same(x, c.card));
          q.hand = [...q.hand, c.card];
          g.spied = true;
          g.stack.push({ t: "inform", seat: c.to, to: seat });
        },
      }),
    ],
  },
  // Spreading the Faith
  F803: {
    actions: [
      teach(
        "Teach (Influence): Attach the top Faithful action card from its stack to a Guild card in the Court whose suit matches a planet with a Loyal city. If you do, scrap the bottom non-Event action card from the discard pile.",
      ),
    ],
    kit: {
      actions: [
        teach(
          "Teach (Influence): Attach the top Faithful action card from its stack to a Guild card in the Court whose suit matches a planet with a Loyal city or a city you control. If you do, scrap the bottommost action card from the discard pile that's not an event or Faithful card.",
        ),
      ],
    },
  },
  // Song of the Banner
  F1004: {
    actions: [
      act({
        says: "Call Spirits (Tax): Once per turn, gain 2 resources of a planet with a Banner.",
        as: "tax",
        kind: "spirits",
        offers(g, seat, out) {
          if (!g.spirited) for (const s of g.banners) if (g.stocked(TYPE[s]!)) out.push({ kind: "spirits", system: s });
        },
        does(g, seat, c) {
          g.spirited = true;
          for (let i = 0; i < 2; i++) g.gain(seat, TYPE[c.system]!);
        },
      }),
      act({
        says: "Call Bodies (Build): Once per turn, place 2 fresh ships at a Banner.",
        as: "build",
        kind: "bodies",
        offers(g, seat, out) {
          if (g.players[seat].ships && !g.bodied) for (const s of g.banners) out.push({ kind: "bodies", system: s });
        },
        does(g, seat, c) {
          g.bodied = true;
          g.place(seat, c.system, Math.min(2, g.players[seat].ships));
        },
      }),
    ],
  },
  // Mind Managers
  F1006: {
    actions: [
      act({
        says: "Manipulate (Influence): Choose a Rival that you have a Captive of. Peek at their hand, take 1 card from it, then give any card from your hand.",
        as: "influence",
        kind: "manipulate",
        offers(g, seat, out) {
          g.players.forEach((_, rival) => {
            if ((g.players[seat].captives[rival] || g.hosts[seat]?.[rival]) && g.players[rival].hand.length) out.push({ kind: "manipulate", rival });
          });
        },
        does(g, seat, c) {
          g.glimpsed.push({ by: seat, of: c.rival, cards: g.players[c.rival].hand.slice() });
          g.stack.push({ t: "manage", seat, rival: c.rival });
        },
      }),
    ],
  },
  // Happy Hosts
  F1012: {
    actions: [
      act({
        says: "Pacify (Secure): Capture all damaged ships you control except Loyal ones.",
        as: "secure",
        kind: "pacify",
        offers: (g, seat, out) => g.damaged.some((row, s) => g.controls(s, seat) && row.some((k, o) => k && o !== seat && o !== g.B)) && out.push({ kind: "pacify" }),
        does(g, seat) {
          g.damaged.forEach((row, s) => {
            if (!g.controls(s, seat)) return;
            row.forEach((k, o) => {
              if (!k || o === seat || o === g.B) return;
              g.impound(seat, o, k);
              row[o] = 0;
            });
          });
        },
      }),
    ],
  },
  // Planet Hammer
  F1104: {
    actions: [
      act({
        says: "Break World (Battle): If you did not Prepare this turn, resolve the Breaking Worlds card.",
        as: "battle",
        kind: "breakWorld",
        offers: (g, seat, out) => g.hammer !== null && !g.prepared && g.breakable(seat, g.hammer) && out.push({ kind: "breakWorld" }),
        // "This action harms all buildings on the planet", with no hits. Then each Rival may battle, in turn order.
        does(g, seat) {
          const s = g.hammer!;
          g.ceasefire(seat, s, g.smashed(s));
          for (const b of g.buildings[s]) if (b && !g.spares(seat, b.owner)) g.harm(s, b.owner, seat);
          g.stack.push({ t: "shatter", seat });
          g.each((o) => o !== seat && { t: "resist", seat: o, against: seat });
        },
      }),
      act({
        says: ["Prepare (Build): Place a Hammer token at a planet you control.", "If one is already on the map, return it to your supply first."],
        as: "build",
        kind: "prepare",
        // 6 Hammer tokens
        offers(g, seat, out) {
          if (g.broken.length < 6) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && s !== g.hammer && g.controls(s, seat)) out.push({ kind: "prepare", system: s });
        },
        does(g, seat, c) {
          g.hammer = c.system;
          g.prepared = true;
        },
      }),
    ],
  },
  // Spore Ships
  F1302: {
    actions: [
      act({
        says: "Spawn (Build): Damage 1 fresh Blight you control to place 1 damaged Blight in the same system.",
        as: "build",
        kind: "spawn",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++) if (g.fresh[s][g.B] && g.controls(s, seat)) out.push({ kind: "spawn", system: s });
        },
        does(g, seat, c) {
          g.cull(seat);
          g.harm(c.system, g.B, seat);
          const before = g.damaged[c.system][g.B];
          g.fresh[c.system][g.B]--;
          g.damaged[c.system][g.B]++;
          g.infest(c.system, 1, true);
          if (g.plays(seat, "F13")) g.advance(seat, g.damaged[c.system][g.B] - before - 1, 2);
        },
      }),
    ],
  },
  // Blight Reapers
  F1306: {
    actions: [
      act({
        says: ["Harvest (Tax): Destroy 1 damaged Blight from a system you control.", "Gain 1 resource of the planet in that system, or gain any 1 resource if it is a gate."],
        as: "tax",
        kind: "harvest",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++)
            if (g.damaged[s][g.B] && g.controls(s, seat)) {
              // with an empty supply, it gains nothing
              const types = TYPE[s] ? [TYPE[s]!] : RESOURCES.filter((as) => g.supply[as]);
              for (const as of types.length ? types : [RESOURCES[0]]) out.push({ kind: "harvest", system: s, as });
            }
        },
        does(g, seat, c) {
          g.damaged[c.system][g.B]--;
          g.blight++;
          g.cull(seat);
          g.harm(c.system, g.B, seat);
          g.gain(seat, c.as);
        },
      }),
    ],
  },
  // Witnesses
  F1402: {
    actions: [
      act({
        says: "You may move Witnesses you control.",
        as: "move",
        kind: "witness",
        offers(g, seat, out) {
          for (const from of new Set(g.witnesses))
            if (g.controls(from, seat)) for (const to of g.adj[from]) for (let k = g.witnesses.filter((s) => s === from).length; k > 0; k--) out.push({ kind: "witness", from, to, k });
        },
        does(g, seat, c) {
          for (let k = 0; k < c.k; k++) g.witnesses[g.witnesses.indexOf(c.from)] = c.to;
        },
      }),
    ],
  },
  // Warden's Levy
  F1612: {
    actions: [
      act({
        says: ["Levy (Tax): Place 1 ship here from a Vassal's supply.", "This card can hold a max of 1 ship of a Vassal for each Fief where you are their Lord."],
        as: "tax",
        kind: "levy",
        offers(g, seat, out) {
          g.players.forEach((q, vassal) => {
            if (q.ships && (g.levy[vassal] ?? 0) < g.levies(seat, vassal)) out.push({ kind: "levy", vassal });
          });
        },
        does(g, seat, c) {
          g.players[c.vassal].ships--;
          g.levy[c.vassal] = (g.levy[c.vassal] ?? 0) + 1;
        },
      }),
    ],
  },
  // Spore Guides
  F2103: {
    actions: [
      act({
        says: "Seed (Build): Roll the number die. For each Loyal agent you choose to return from the Court, change the roll by 1—“6” wraps to “1” and vice versa. In the rolled cluster, place 1 damaged Blight in a system with no Blight.",
        as: "build",
        kind: "seed",
        offers: (g, seat, out) => out.push({ kind: "seed" }),
        does: (g, seat) => g.stack.push({ t: "seed", seat, rolled: Math.floor(g.rng() * 6) }),
      }),
    ],
  },
  // Golem Hearth
  F503: {
    crisis: [
      {
        says: "Flip all Sleeping Golems that are not on the map to Awake.",
        holder(g) {
          for (const x of g.golems) if (x.seat !== null) x.awake = true;
        },
      },
    ],
  },
  // Guild Librarians
  F513: {
    crisis: [{ says: "The player holding this card must attach it to a card in the Court.", holder: (g, seat) => g.stack.push({ t: "shelf", seat }) }],
    tasks: {
      shelf: {
        says: "The player holding this card must attach it to a card in the Court.",
        options: (g) => g.bare().map((card): Choice => ({ kind: "shelf", card })),
        apply: {
          shelf(g, t, c) {
            g.stack.pop();
            g.attachments.push({ under: g.court[c.card].card, card: pull(g.players[t.seat].guild, (x) => x.id === "F513")[0] });
          },
        },
      },
    },
  },
  // Claims of Nobility
  F1602: {
    crisis: [{ says: "The player holding this card must take the Claim Fief action.", holder: (g, seat) => g.stack.push({ t: "fief", seat }) }],
    actions: [
      act({
        says: "Claim Fief (Tax): Attach this to a Court card. If you do, place a Seat token above a Loyal city you control in a cluster with no Seat.",
        as: "tax",
        kind: "fief",
        offers: (g, seat, out) => out.push(...g.fiefs(seat)),
        does: (g, seat, c) => g.enfeoff(seat, c),
      }),
    ],
  },
  // Monopolies
  F319: {
    kit: {
      crisis: [
        {
          says: ["Return the Monopoly with the fewest resources to the supply.", "The player with initiative breaks ties."],
          holder(g, seat) {
            const held = RESOURCES.flatMap((_, i) => (g.monopolies[i] !== null && g.monopolies[i] !== undefined ? [i] : []));
            const low = Math.min(...held.map((i) => g.supply[RESOURCES[i]]));
            const tied = held.filter((i) => g.supply[RESOURCES[i]] === low);
            if (tied.length === 1) g.monopolies[tied[0]] = null;
            else if (tied.length) g.stack.push({ t: "unmonopoly", seat, tied });
          },
        },
      ],
    },
  },
  // Parade Fleets
  F202: {
    declared: {
      says: "When you declare an ambition, you may place 2 fresh ships at a Free city. Then, if you are a Regent, you may become an Outlaw.",
      does: (g, seat) => g.stack.push({ t: "defect", seat }, { t: "parade", seat }),
    },
  },
  // Commonwealth Ambition
  F214: {
    declared: {
      says: "The Founder of the Commonwealth can add the Commonwealth Ambition marker to an ambition they declare.",
      does: (g, seat, a) => g.plays(seat, "F2") && !g.commonwealth && a !== "edenguard" && a !== "blightkin" && g.stack.push({ t: "commonwealth", seat, ambition: a }),
    },
    tasks: {
      commonwealth: {
        says: "The Founder of the Commonwealth can add the Commonwealth Ambition marker to an ambition they declare.",
        options: () => [{ kind: "stop" }, { kind: "commonwealth" }],
        apply: {
          commonwealth(g, t) {
            g.stack.pop();
            g.commonwealth = t.ambition;
          },
        },
      },
    },
  },
  F417: guildmaster("material", "When you declare the Tycoon ambition, you may steal a Material Guild card."),
  F418: guildmaster("fuel", "When you declare the Tycoon ambition, you may steal a Fuel Guild card."),
  F419: guildmaster("weapon", "When you declare the Warlord ambition, you may steal a Weapon Guild card."),
  F420: guildmaster("relic", "When you declare the Keeper ambition, you may steal a Relic Guild card."),
  F421: guildmaster("psionic", "When you declare the Empath ambition, you may steal a Psionic Guild card."),
  // Stone-Speakers
  F504: {
    declared: {
      says: "When you declare an ambition, you may end your turn immediately. If you do, take any Golems from Rivals, then roll the event die and resolve Crises if you roll it.",
      does: (g, seat) => g.stack.push({ t: "speakers", seat }),
    },
    kit: {
      declared: {
        says: "When you declare an ambition, you may roll the event die. If you roll Crises, resolve them. If you roll Edicts, steal an Awake Golem.",
        does: (g, seat) => g.stack.push({ t: "speakers", seat }),
      },
    },
  },
  // Partisan's lore
  F617: {
    declared: {
      says: "When you declare an ambition, you may clear 1 Outrage you have as long as you have more Guild cards of the Outrage type than each Rival.",
      does: (g, seat) => g.stack.push({ t: "hero", seat }),
    },
  },
  // Faithful Disciples
  F802: {
    declared: {
      says: "If you play a Faithful action card and declare an ambition you're winning, gain one more action pip.",
      does(g, seat, a) {
        if (!g.played.some((x) => x.seat === seat && x.card.faithful) || g.places(a)[seat] !== 1) return;
        const turn = g.stack.findLast((t): t is Extract<Task, { t: "turn" }> => t.t === "turn" && t.seat === seat);
        if (turn) turn.pips++;
        else if (g.turn?.seat === seat) g.turn.pips++;
      },
    },
  },
  // Imperial Officers
  F107: {
    prelude: {
      says: "You may discard this to place 3 ships in a system you control.",
      offers: (g, seat, { id }, i, out) => g.players[seat].ships && muster(g, seat, id, out),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.place(seat, c.system!, 3);
      },
    },
  },
  // Populist Demands
  ...copies(["F110", "F111"], {
    prelude: {
      says: "You may discard this to declare any ambition.",
      offers: (g, seat, { id }, i, out) => g.markers.some((m) => !m.box) && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
      },
    },
  }),
  F309: cartel("weapon", "You may discard this to steal 1 Weapon."),
  F310: cartel("psionic", "You may discard this to steal 1 Psionic."),
  F311: cartel("relic", "You may discard this to steal 1 Relic."),
  F405: liaison("tycoon", "You may attach this to a Court card with no agents to declare the Tycoon ambition.", "build", "material", "When you Copy to build, you may gain 1 Material."),
  F406: liaison("tycoon", "You may attach this to a Court card with no agents to declare the Tycoon ambition.", "move", "fuel", "When you Copy to move, you may gain 1 Fuel."),
  F407: liaison("warlord", "You may attach this to a Court card with no agents to declare the Warlord ambition.", "battle", "weapon", "When you Copy to battle, you may gain 1 Weapon."),
  F408: liaison("keeper", "You may attach this to a Court card with no agents to declare the Keeper ambition.", "secure", "relic", "When you Copy to secure, you may gain 1 Relic."),
  F409: liaison("empath", "You may attach this to a Court card with no agents to declare the Empath ambition.", "influence", "psionic", "When you Copy to influence, you may gain 1 Psionic."),
  // Rogue Admirals
  ...copies(["F706", "F707"], {
    prelude: {
      says: "You may discard this to place 3 Imperial ships in a system you control.",
      offers: (g, seat, { id }, i, out) => g.imperial && muster(g, seat, id, out),
      does(g, seat, c) {
        g.drop(seat, c.card);
        const k = Math.min(3, g.imperial);
        g.imperial -= k;
        g.fresh[c.system!][g.E] += k;
        g.placed(k, seat);
      },
    },
    kit: { prelude: null, crisis: [{ says: "Bury any Guild card you hold.", holder: (g, seat) => g.stack.push({ t: "rogue", seat }) }] },
  }),
  // The Young Light, The Prodigal One and The Prophet
  ...copies(["F816", "F818", "F825"], {
    prelude: {
      says: "You may discard 1 non-Event action card to place this card next to a played Faithful card.",
      offers(g, seat, { id }, i, out) {
        for (const [target, x] of g.played.entries())
          if (x.card.faithful && (x.up || x.seat === seat) && !g.unions.some((u) => u.target === target && ["F816", "F818", "F825"].includes(u.card.id)))
            for (const [slot, h] of g.players[seat].hand.entries()) if (!h.event) out.push({ kind: "prelude", card: id, target, slot });
      },
      does(g, seat, c) {
        const p = g.players[seat];
        g.discard.push(...p.hand.splice(c.slot!, 1));
        g.unions.push({ seat, card: pull(p.guild, (x) => x.id === c.card)[0], target: c.target! });
      },
    },
  }),
  // Sycophants
  F1102: {
    tasks: {
      // `outrage` asks, for the printing `card`
      sycophants: {
        says: "When you Provoke Outrage, keep this card, and you may place 2 fresh ships at a planet of the Outrage type once per turn.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          if (!g.fawned.includes(t.card) && g.players[t.seat].ships) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === t.resource) out.push({ kind: "fawn", system: s });
          return out.length > 1 ? out : null;
        },
        apply: {
          fawn(g, t, c) {
            g.stack.pop();
            g.fawned = [...g.fawned, t.card];
            g.place(t.seat, c.system, Math.min(2, g.players[t.seat].ships));
          },
        },
      },
    },
    prelude: {
      says: "You may discard this to place 3 ships in a system you control.",
      offers: (g, seat, { id }, i, out) => g.players[seat].ships && muster(g, seat, id, out),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.place(seat, c.system!, Math.min(3, g.players[seat].ships));
      },
    },
  },
  // Arms Interest
  ...copies(["F1505", "F1506"], {
    actions: [act({ says: "Assemble (Build): Gain 1 Weapon.", as: "build", kind: "assemble", offers: (g, seat, out) => g.supply.weapon && out.push({ kind: "assemble" }), does: (g, seat) => g.gain(seat, "weapon") })],
    prelude: {
      says: "You may discard this to gain Weapons up to your number of empty resource slots. If the Weapon supply empties, steal the Weapon instead.",
      offers(g, seat, { id }, i, out) {
        for (let count = 1; count <= g.capacity(seat, "weapon"); count++) out.push({ kind: "prelude", card: id, count });
      },
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.interest(seat, "weapon", c.count!);
      },
    },
  }),
  // Oath of Peace
  F1502: {
    cannot: [{ says: "You cannot declare Warlord or gain Power from scoring it.", declare: (g, seat, a) => a === "warlord" }],
    scored: { says: "You cannot declare Warlord or gain Power from scoring it.", does: (g, seat, a, place, before) => a === "warlord" && (g.players[seat].power = before[seat]) },
  },
  // Vow of Survival
  F1802: {
    cannot: [{ says: "You cannot declare the Tyrant ambition.", declare: (g, seat, a) => a === "tyrant" }],
    scored: {
      says: "In scoring, when you win any ambition, you only gain Power for second place.",
      does(g, seat, a, place, before) {
        // a Member's share of the Commonwealth's win stays
        if (place[seat] !== 1 || (a === g.commonwealth && g.members[seat])) return;
        const second = g.markers.filter((m) => m.box === a).reduce((x, m) => x + m.second, 0);
        g.players[seat].power = Math.min(g.players[seat].power, before[seat] + second);
      },
    },
  },
  // Ire of the Keepers
  F1902: {
    cannot: [
      { says: "You cannot declare the Keeper ambition.", declare: (g, seat, a) => a === "keeper" },
      { says: "You cannot tax Loyal cities on Relic planets that you do not control.", tax: (g, seat, s) => TYPE[s] === "relic" && !g.controls(s, seat) },
    ],
  },
  // Ire of the Tycoons
  F2003: {
    cannot: [
      // with Edenguard, they may declare it in Tycoon's place
      { says: "You cannot declare Tycoon or gain Power from scoring it.", declare: (g, seat, a) => a === "tycoon" && !g.laws.includes("F2004") },
      { says: "You cannot tax Loyal cities on Material and Fuel planets that you do not control.", tax: (g, seat, s) => (TYPE[s] === "material" || TYPE[s] === "fuel") && !g.controls(s, seat) },
    ],
    scored: { says: "You cannot declare Tycoon or gain Power from scoring it.", does: (g, seat, a, place, before) => a === "tycoon" && (g.players[seat].power = before[seat]) },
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
    tasks: { rumor: { says: "You may place an agent on a Rumor token in a system with Loyal pieces.", ...RUMOR } },
  }),
  // Rumors of the Haven
  F1211: {
    tasks: {
      // `rumored` asks
      rumor: { says: "In battle, if a player steals anything from the Pirate, they may also place 1 agent on a Rumor without a Loyal agent.", ...RUMOR },
      // `finish` asks the Pirate's Rivals in turn order
      guess: {
        says: "At the end of the Act, you gain 10 Power and make the Pirate lose 10 Power if you control the Haven's planet and guess it.",
        options(g, t) {
          const out: Choice[] = [];
          for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && g.holds(s, t.seat)) out.push({ kind: "guess", system: s });
          return out.length ? out : null;
        },
        apply: {
          guess(g, t, c) {
            g.stack.pop();
            if (c.system === g.haven) g.finders.push(t.seat);
          },
        },
      },
    },
  },
  // Guild Overseers
  F403: {
    tasks: {
      // `hired` asks
      search: {
        says: "Search the Court deck and discard pile to take any 1 Guild card. If you searched the deck, shuffle it.",
        options(g) {
          const seen = new Set<string>();
          const out: Choice[] = [];
          for (const discard of [false, true]) (discard ? g.courtDiscard : g.courtDeck).forEach((x, card) => x.kind === "guild" && !seen.has(x.id) && seen.add(x.id) && out.push({ kind: "search", discard, card }));
          return out.length ? out : null;
        },
        apply: {
          search(g, t, c) {
            g.stack.pop();
            g.players[t.seat].guild.push(...(c.discard ? g.courtDiscard : g.courtDeck).splice(c.card, 1));
            if (!c.discard) g.shuffleIn();
          },
        },
      },
    },
  },
  // Council Insiders
  F116: {
    tasks: {
      // `hired` asks
      insiders: {
        says: "When you secure a Guild card, you may flip the Imperial Council to In Session or you may influence the Imperial Council if it is already In Session.",
        options: (g, t) => (!g.session || (!g.jammed && g.players[t.seat].agents && g.court.some((c) => c.card.kind === "council")) ? [{ kind: "stop" }, { kind: "insiders" }] : null),
        apply: {
          insiders(g, t) {
            g.stack.pop();
            if (!g.session) return g.convene();
            g.court.find((x) => x.card.kind === "council")!.agents[t.seat]++;
            g.players[t.seat].agents--;
          },
        },
      },
    },
  },
  // Conspiracies
  F2303: {
    tasks: {
      // the token is one of a player color's two
      plot: {
        says: ["Instead, you place a Conspiracy from your supply facedown in the declared ambition box.", "place a Conspiracy facedown in an ambition box with no ambition marker."],
        options: (g) => [0, 1, 2, 3].filter((of) => g.plots.filter((x) => x.of === of).length < 2).map((of): Choice => ({ kind: "plot", of })),
        apply: {
          plot(g, t, c) {
            g.stack.pop();
            g.plots.push({ box: t.box, of: c.of, seen: { places: g.places(t.box), power: g.players.map((p) => p.power) } });
          },
        },
      },
    },
  },
  // Uncovering Clues
  F902: {
    tasks: {
      // the 6 Clue tokens: with none left, the player who places one picks one to come off the map
      unclue: {
        options: (g) => g.clues.slice(0, 6).map((_, clue) => ({ kind: "unclue", clue })),
        apply: {
          unclue(g, t, c) {
            g.stack.pop();
            g.clues.splice(c.clue, 1);
          },
        },
      },
    },
  },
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
    secured: [{ says: "You may replace 1 Rival city that has a Seat token with a Loyal city, keeping its Seat.", does: (g, seat) => g.stack.push({ t: "feast", seat }) }, BURY],
    tasks: { feast: FEAST },
    court: { says: "While this is in the Court, players cannot harm each other in Fiefs.", calm: (g, s) => !!g.seats[cluster(s)] },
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
    moot: { says: "Scrap this if no Banners are on the map.", if: (g) => !g.banners.length },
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
    tasks: { colors: COLORS },
  }),
  // Imperial Defectors
  ...copies(["F710", "F711"], {
    crisis: [{ says: "In the rolled cluster, replace all Imperial ships with ships of the Outlaw earliest in turn order.", does: (g) => g.defect(g.rolled.cluster) }, BURY],
    secured: [{ says: "You may resolve the Crisis in a cluster of your choice. Bury or discard this card.", does: (g, seat, card) => g.stack.push({ t: "defectors", seat, card }) }],
    tasks: { defectors: DEFECTORS },
  }),
  // Command Chaos
  F713: {
    crisis: [
      {
        says: "Attach Imperial Officers here.",
        does: (g, card) => g.kidnap(card, "F702"),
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
  // Unstable Harvester
  F508: {
    moot: { says: "Scrap this if the Harvester is not in play.", if: gone(3) },
    crisis: [
      {
        says: "The player with the Harvester discards all of their resources.",
        does(g, card) {
          const seat = g.golemed(3);
          if (seat === null) return;
          const p = g.players[seat];
          if (RESOURCES.some((r) => g.owned(seat, r))) g.log?.(`${card.id} discards ${seat}'s resources`);
          for (const r of RESOURCES) g.strip(p.seat, r);
        },
      },
    ],
    secured: [{ says: "Flip the Harvester to Awake and take it.", does: (g, seat) => g.rouse(seat, 3) }, DISCARD],
  },
  // Unstable Seeker
  F509: {
    moot: { says: "Scrap this if the Seeker is not in play.", if: gone(2) },
    crisis: [
      {
        says: "The player with the Seeker places their Loyal ships from planets of the rolled symbol onto the gate in the rolled cluster.",
        does(g, card) {
          const seat = g.golemed(2);
          if (seat === null) return;
          const gate = g.passages.includes(g.rolled.cluster * 4) ? TWISTED : g.rolled.cluster * 4;
          const f = g.flagship[seat];
          g.report(
            `${card.id} moves ${seat}'s ships to ${name(gate)}`,
            g.fresh.map((_, s) => (s < SYSTEMS && s % 4 === g.rolled.symbol ? g.ships(s, seat) : 0)),
            "from",
          );
          for (let s = g.rolled.symbol; s < SYSTEMS; s += 4) {
            g.fresh[gate][seat] += g.fresh[s][seat];
            g.damaged[gate][seat] += g.damaged[s][seat];
            g.fresh[s][seat] = g.damaged[s][seat] = 0;
            if (f?.system === s) f.system = gate;
          }
        },
      },
    ],
    secured: [{ says: "Flip the Seeker to Awake and take it.", does: (g, seat) => g.rouse(seat, 2) }, DISCARD],
  },
  // Unstable Protector
  F510: {
    moot: { says: "Scrap this if the Protector is not in play.", if: gone(1) },
    crisis: [
      {
        says: "Repair all ships except those of the player with the Protector.",
        does(g, card) {
          const seat = g.golemed(1);
          if (seat === null) return;
          for (let o = 0; o <= g.n; o++)
            if (o !== seat)
              g.report(
                `${card.id} repairs ${o}'s ships`,
                g.damaged.map((x) => x[o]),
              );
          for (let s = 0; s < g.fresh.length; s++) for (let o = 0; o <= g.n; o++) if (o !== seat) g.mend(s, o);
        },
      },
    ],
    secured: [{ says: "Flip the Protector to Awake and take it.", does: (g, seat) => g.rouse(seat, 1) }, DISCARD],
  },
  // Unstable Warrior
  F511: {
    moot: { says: "Scrap this if the Warrior is not in play.", if: gone(0) },
    crisis: [
      {
        says: "Destroy all damaged Loyal ships of the player with the Warrior.",
        does(g, card) {
          const seat = g.golemed(0);
          if (seat === null) return;
          g.report(
            `${card.id} destroys ${seat}'s damaged ships`,
            g.damaged.map((x) => x[seat]),
          );
          for (let s = 0; s < g.fresh.length; s++) g.scrap(s, seat);
        },
      },
    ],
    secured: [{ says: "Flip the Warrior to Awake and take it.", does: (g, seat) => g.rouse(seat, 0) }, DISCARD],
  },
  // Plot to Kidnap
  F817: {
    crisis: [
      { says: "Attach The Young Light or The Prophet here.", does: (g, card) => g.kidnap(card, "F816", "F825") },
      {
        says: "Each player discards their highest-number Faithful action card.",
        does(g) {
          for (const p of g.players) {
            const top = p.hand.reduce((best, x, k) => (x.faithful && (best < 0 || x.number > p.hand[best].number) ? k : best), -1);
            if (top >= 0) g.discard.push(...p.hand.splice(top, 1));
          }
        },
      },
    ],
    secured: [
      {
        says: "Search the action discard pile, draw the Faithful action card of highest number, then shuffle it.",
        does(g, seat) {
          // both piles, with split piles (card FAQ)
          g.discard.push(...g.faceup.splice(0));
          const top = g.discard.reduce((best, x, i) => (x.faithful && (best < 0 || x.number > g.discard[best].number) ? i : best), -1);
          if (top >= 0) g.players[seat].hand.push(...g.discard.splice(top, 1));
          g.discard = shuffle(g.discard, g.rng);
        },
      },
      { says: "Discard Plot to Kidnap.", goes: "discard" },
    ],
  },
  // Passage Storms
  F2206: {
    drawn: {
      says: "The player with initiative attaches this to a card in the Court.",
      does(g, card, i) {
        // the slot draws again
        g.refill(i);
        if (!g.court.length) return void g.court.splice(i, 0, g.seated(card));
        g.attachments.push({ under: g.court[Math.min(i, g.court.length - 1)].card, card });
        g.stack.push({ t: "storms", seat: g.initiative, cause: card.id });
      },
    },
    crisis: [
      {
        // Blight shrugs a hit off. A Flagship takes it on its rightmost Armor, then Upgrade. Nobody takes Trophies.
        says: "Hit each piece in the Twisted Passage.",
        does(g, card) {
          const [fresh, damaged] = [g.fresh[TWISTED], g.damaged[TWISTED]];
          for (let o = 0; o < fresh.length; o++) {
            if (o === g.B) continue;
            const f = g.aboard(TWISTED, o);
            const flagship = f ? 1 : 0;
            if (damaged[o]) g.log?.(`${card.id} destroys ${o}'s damaged ships: ${damaged[o]} at ${name(TWISTED)}`);
            if (fresh[o] > flagship) g.log?.(`${card.id} damages ${o}'s ships: ${fresh[o] - flagship} at ${name(TWISTED)}`);
            g.perish(o, damaged[o]);
            [fresh[o], damaged[o]] = [flagship, fresh[o] - flagship];
            const armor = f ? f.armor.findLastIndex(Boolean) : -1;
            const slot = armor >= 0 ? armor : (f?.upgrades.findLastIndex(Boolean) ?? -1);
            if (slot >= 0) g.hit(TWISTED, o, `flagship ${slot}`, g.F);
          }
          for (const b of [...g.buildings[TWISTED]]) if (b) g.hit(TWISTED, b.owner, `${b.damaged ? "damaged " : ""}${b.kind}` as Target, g.F);
        },
      },
      { says: "Place this under the top card of the Court deck.", does: (g, card) => g.courtDeck.splice(1, 0, g.leave(card)) },
    ],
    secured: [
      // it slides into the spot instead of a refill
      { says: "This card remains in the Court.", does: (g, seat, card) => g.attachments.push({ under: card, card }) },
      { says: "Move any number of times from the Twisted Passage to any planets.", does: (g, seat) => g.stack.push({ t: "storm", seat }) },
    ],
    tasks: {
      storms: {
        says: "The player with initiative attaches this to a card in the Court.",
        // a card with no other attached card, or any card if none is free
        options(g) {
          const out = g.bare("F2206").map((card): Choice => ({ kind: "shelf", card }));
          return out.length ? out : null;
        },
        apply: {
          shelf(g, t, c) {
            g.stack.pop();
            const x = g.attachments.find((x) => x.card.id === "F2206");
            if (x) x.under = g.court[c.card].card;
          },
        },
      },
      storm: {
        says: "Move any number of times from the Twisted Passage to any planets.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          const adj = g.adj;
          g.adj = adj.slice();
          g.adj[TWISTED] = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !isGate(s) && !g.blocked[s]);
          g.moves(t.seat, TWISTED, g.fresh[TWISTED][t.seat], g.damaged[TWISTED][t.seat], out);
          g.adj = adj;
          return out.length > 1 ? out : null;
        },
        apply: {
          move(g, t, c) {
            g.rode = false;
            g.hop(t.seat, c, false, 0, g.drives(t.seat, c));
          },
        },
      },
    },
  },
};
