import type { Campaign, CampaignTask } from "../campaign.ts";
import { ARMISTICES, BANNER, FAITH, FATE_CARDS, lores, ROGUES } from "../fates.ts";
import { type Action, AMBITIONS, type Ambition, highest } from "../cards.ts";
import { AGENT, type Choice, CITY, type Of, pull, same, SHIP, type Target, type Task } from "../game.ts";
import { cluster, isGate, name, type Resource, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { shuffle } from "kit/rng.ts";
import { cartel } from "./base.ts";
import { act, ARSENAL, type Asked, box, BOXES, BURY, CAPTIVE, captive, copies, DISCARD, type Doing, HOARD, LEAGUE, prelude, type Rule, type Tasks, TWISTED, TYPED, VAULT, WELL } from "./rule.ts";

/** Whether Golem `kind` is out of play: no player has it, and it isn't on the map. */
const gone = (kind: number) => (g: Campaign) => !g.golems.some((x) => x.kind === kind && (x.seat !== null || x.system !== null));

/** A system `seat` controls, for each of card `id`'s choices. */
const muster = (g: Campaign, seat: number, id: string, out: Choice[]) => {
  for (let s = 0; s < g.fresh.length; s++) if (g.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
};
/** A Guild Liaison, whose Prelude declares `a`, and whose holder may gain an `r` on a Copy to `action`. */
const liaison = (a: Ambition, says: string, action: Action, r: Resource, copy: string): Rule => ({
  copied: { says: copy, does: (g, seat, taken) => taken === action && g.stack.push({ t: "liaison", seat, resource: r }) },
  tasks: { liaison: { says: copy, ...LIAISON } },
  prelude: {
    says,
    offers(g, seat, { id }, i, out) {
      if (g.barred(seat, a) || !g.markers.some((m) => !m.box)) return;
      for (const target of g.vacant()) out.push({ kind: "prelude", card: id, target });
    },
    does(g, seat, c) {
      g.attachments.push({ under: g.berth(c.target!), card: pull(g.players[seat].guild, (x) => x.id === c.card)[0] });
      g.declare(seat, a);
    },
  },
});
/** A Guildmaster of `suit`. */
const guildmaster = (suit: Resource, says: string): Rule => ({
  declared: { says, does: (g, seat, a) => box(suit) === a && g.stack.push({ t: "guildmaster", seat, suit }) },
  tasks: { guildmaster: { says, ...GUILDMASTER } },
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

const LIBRARIANS = "After you secure a card, you may draw 1 lore card from the lore deck and attach it to the card that refilled the Court.";
const INSIDERS = "When you secure a Guild card, you may flip the Imperial Council to In Session or you may influence the Imperial Council if it is already In Session.";
const AUTHORITY = "You may tax any cities controlled by the Empire like they are Loyal, ignoring the Empire's Presence and Truce Laws.";
const OUTLAWED: NonNullable<Rule["leaves"]> = { says: "Bury this if you're an Outlaw.", if: (g, seat) => !g.regent[seat], goes: "bury" };
/** A Refugees card, for planets of type `r`. */
const refugees = (id: string, r: Resource, gains: string): Rule => ({
  leaves: { says: "Scrap this if you have the Planet Hammer.", if: (g, seat) => g.knows(seat, "F1104"), goes: "scrap" },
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
      const { courts } = g;
      g.convert(s, slot, t.seat);
      // the Seat never returned, so its Court token stays too
      [g.seats[c.cluster], g.courts] = [[s, slot], courts];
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
const INTER: Tasks["inter"] = {
  says: "Bury or discard this card.",
  options: () => [
    { kind: "inter", bury: true },
    { kind: "inter", bury: false },
  ],
  apply: {
    inter(g, t, c) {
      g.stack.pop();
      if (c.bury) g.bury(t.card);
      else g.ditch(t.card);
    },
  },
};
/** A Guild Liaison's gain on a Copy. */
const LIAISON: Tasks["liaison"] = {
  options: (g, t) => (g.supply[t.resource] ? [{ kind: "gain", resource: t.resource }, { kind: "stop" }] : null),
  apply: {
    gain(g, t, c) {
      g.stack.pop();
      // only the Copy's own action, not Faithful Disciples' extra one (F802 FAQ)
      if (g.turn) g.turn.liaised = true;
      g.gain(t.seat, c.resource);
    },
  },
};
/** A Guildmaster's steal: a Guild card of its suit. */
const GUILDMASTER: Tasks["guildmaster"] = {
  options(g, t) {
    const takes = g.options({ t: "rob", seat: t.seat, what: "guild", n: 1, optional: false }) ?? [];
    const out = takes.filter((c) => c.kind === "take" && g.players[c.from].guild[c.card].suit === t.suit);
    return out.length ? [{ kind: "stop" }, ...out] : null;
  },
  apply: {
    take(g, t, c) {
      g.stack.pop();
      g.pinch(t.seat, c.from, c.card);
    },
  },
};
/** A Loyal agent at a time from the card just secured onto another Court card. */
export const AGENTS: Tasks["agents"] = {
  options(g, t) {
    if (!t.n || !g.players[t.seat].agents) return null;
    return [{ kind: "stop" }, ...g.postable().map((card): Choice => ({ kind: "place", card }))];
  },
  apply: {
    place(g, t, c) {
      t.n--;
      g.players[t.seat].agents--;
      g.court[c.card].agents[t.seat]++;
    },
  },
};
/** A Guild card each player must bury, or discard. */
const WITHDRAW: Tasks["withdraw"] = {
  options(g, t) {
    const cards = g.players[t.seat].guild.flatMap((c, card): Choice[] => (c.keys === 0 || (t.discard && c.spy !== undefined) ? [] : [{ kind: "withdraw", card }]));
    return cards.length ? cards : null;
  },
  apply: {
    withdraw(g, t, c) {
      g.stack.pop();
      const { id } = g.players[t.seat].guild[c.card];
      if (t.discard) g.drop(t.seat, id);
      else g.inter(t.seat, id);
    },
  },
};
/** Blight Looms' When Secured, and Blight Panic's, which is mandatory. Campaign Kit One's Blight Looms places `ships`. */
export const LOOMS: Tasks["looms"] = {
  options(g, t) {
    if (t.ships) return Array.from({ length: SYSTEMS }, (_, system): Choice => ({ kind: "parade", system })).filter((c) => !g.blocked[(c as Of<"parade">).system]);
    const out: Choice[] = [{ kind: "stop" }];
    for (let c = 0; c < 6; c++) {
      const systems = [0, 1, 2, 3].map((k) => c * 4 + k);
      if (systems.some((s) => g.present(s, t.seat)) && systems.some((s) => g.damaged[s][g.B])) out.push({ kind: "purge", cluster: c });
    }
    if (t.keep) out.shift();
    return out.length > (t.keep ? 0 : 1) ? out : null;
  },
  apply: {
    parade(g, t, c) {
      g.stack.pop();
      const k = Array.from({ length: 4 }, (_, j) => cluster(c.system) * 4 + j).reduce((x, s) => x + g.ships(s, g.B), 0);
      g.place(t.seat, c.system, k);
    },
    purge(g, t, c) {
      g.stack.pop();
      g.cull(t.seat);
      for (let s = c.cluster * 4; s < c.cluster * 4 + 4; s++) {
        if (g.damaged[s][g.B]) g.harm(s, g.B, t.seat);
        for (let k = g.damaged[s][g.B]; k > 0; k--) g.trophy(t.seat, g.B, SHIP);
        g.damaged[s][g.B] = 0;
      }
    },
  },
};
/** An Armistice from under the Edict onto a Court card. */
const ARMISTICE: Tasks["armistice"] = {
  options: (g) => (g.court.length && g.armistices ? [{ kind: "stop" }, ...g.bare().map((card): Choice => ({ kind: "armistice", card }))] : null),
  apply: {
    armistice(g, t, c) {
      g.stack.pop();
      g.attachments.push({ under: g.court[c.card].card, card: FATE_CARDS[ARMISTICES[--g.armistices]] });
      g.issued++;
    },
  },
};
const DOCTRINE: Tasks["doctrine"] = {
  options: () => [{ kind: "stop" }, { kind: "doctrine" }],
  apply: {
    doctrine(g) {
      g.stack.pop();
      g.doctrine = g.doctrine === "zeal" ? "wisdom" : "zeal";
    },
  },
};
/** Imperial Quorum's two steps, with what either print does on a tie. */
const tops = (says: string, tied: (g: Campaign, t: Doing<"tops">, among: number[]) => unknown): Asked<Campaign, "tops"> => ({
  says: ["The Regent with the most starports built may take the Imperial Action.", "The Regent with the most cities built may change the Policy of Edict 03.", says],
  auto(g, t) {
    const among = g.tops(t.step === "action" ? "starport" : "city");
    if (among.length === 1) g.stack.push({ t: "quorum", seat: among[0], step: t.step });
    else tied(g, t, among);
  },
});
/** Peace Dividends' Power. */
const SOWS = "At the end of a round, when you get the initiative marker from Surpassing, you may place a Loyal agent on a Rival's empty Outrage slot.";
const FEUDAL = "When you influence an empty card in the Court except the Imperial Council, you may also place the Court token from the supply for a Fief where you are a Lord or Vassal.";
const dividends = (g: Campaign) =>
  g.players.forEach((p, seat) => {
    for (let s = 0; s < SYSTEMS; s++) if (g.peace[cluster(s)] && (g.fresh[s][g.E] ? g.first === seat && g.govern[0] === "peace" : g.controller(s) === seat)) p.power += 2;
  });
/** An Imperial ship in place of `seat`'s ship in `c`'s system. */
const requisition = (g: Campaign, seat: number, c: Of<"foundry">) => {
  const row = c.piece === "fresh" ? g.fresh[c.system] : g.damaged[c.system];
  row[seat]--;
  row[g.E]++;
  g.restore(seat, SHIP);
  g.imperial--;
};

/** The Fate cards' rules, by id. */
const RELICS = "After scoring, Rivals discard all Relics.";
export const FATE_RULES: Record<string, Rule> = {
  // War Profiteering
  F320: {
    counts: {
      says: "The Warlord ambition now counts the total of Trophies and Weapons icons from resources and cards.",
      // less the Weapon Monopoly's supply, which the engine counts already
      adds: (g, seat, a) => (a === "warlord" ? g.weapons(g.players[seat]) - (g.monopolies[RESOURCES.indexOf("weapon")] === seat ? g.supply.weapon : 0) : 0),
      icon: (g, a, suit) => a === "warlord" && suit === "weapon",
    },
  },
  // Guild Loyalty
  F424: { provoked: { says: "When you Provoke Outrage, you do not discard Guild cards.", keeps: () => true } },
  // Guild Supremacy
  F425: {
    counts: {
      says: "When scoring, Guild cards count twice.",
      adds: (g, seat, a) => (g.scoring ? g.players[seat].guild.filter((c) => g.icon(seat, a, c.suit!)).length : 0),
    },
  },
  // Guild Negotiations
  F414: {
    deals: {
      says: [
        "In Summits, you can take a new Negotiation action, Transfer Guild Support:",
        "Give a Guild card.",
        "This requires the Advocate's consent if they are in play.",
        "You may force the Advocate's consent by returning 1 Favor of theirs to them.",
      ],
      offers: (g, from, to, out) => g.players[from].guild.forEach((c, card) => c.keys !== 0 && out.push({ a: "guild", card })),
      consent: (g) => g.role("Advocate"),
    },
  },
  // Reconcile with the Outraged
  F1411: {
    deals: {
      says: [
        "In Summits, you can take a new Negotiation action, Forgive: Take a Rival's Outrage as a Favor.",
        "In the Call to Order, the player who called the Summit may Forgive a Rival without their consent by giving a Psionic to that Rival.",
      ],
      offers(g, from, to, out) {
        for (const r of g.players[from].outrage) out.push({ a: "forgive", r });
      },
      called(g, seat, out) {
        for (const { slot } of g.tender(seat).filter((x) => x.r === "psionic"))
          g.players.forEach((q, from) => {
            if (from === seat || g.consents(seat, from, { a: "resource", slot }, null).length) return;
            for (const r of q.outrage) out.push({ kind: "absolve", from, r, slot });
          });
      },
    },
  },
  // Sharing Rumors
  F1212: {
    deals: {
      says: "In Summits, Rivals of the Pirate can take a new Negotiation action, Share Rumor: A Rival places their Loyal agent on a Rumor token that has your Loyal agent.",
      offers(g, from, to, out) {
        if (![from, to].includes(g.role("Pirate")) && g.players[to].agents) g.rumors.forEach((r, token) => r.agents[from] && !r.agents[to] && out.push({ a: "share", token }));
      },
    },
  },
  // Peace Accords
  F1511: {
    deals: {
      says: "In Summits, you can take a new Negotiation action, Broker Peace: Flip a Ceasefire token from War to Peace, with the consent of players who control at least 2 systems in total in that cluster, including yourself.",
      offers(g, from, to, out) {
        g.peace.forEach((at, c) => {
          if (at) return;
          let k = 0;
          for (let s = 4 * c; s < 4 * c + 4; s++) if (g.holds(s, from) || g.holds(s, to)) k++;
          if (k >= 2) out.push({ a: "peace", cluster: c });
        });
      },
      // alone, or by returning a Favor of each Rival whose systems it takes
      unasked(g, seat, t, out) {
        g.peace.forEach((at, cluster) => {
          if (at) return;
          const held = (o: number) => [0, 1, 2, 3].filter((k) => g.holds(4 * cluster + k, o)).length;
          const own = held(seat);
          if (own >= 2) return void out.push({ kind: "broker", cluster, favors: [] });
          // a Favor is -1, and an Info Dealer's Spy is its card
          const pays = (o: number) => [...(g.favors[seat][o] ? [-1] : []), ...(t.caller === seat ? g.bribes(seat, o).flatMap((x) => (x.length === 1 ? x : [])) : [])];
          const rivals = g.players.flatMap((_, o) => (o !== seat && pays(o).length && held(o) ? [o] : []));
          const broker = (...favors: number[]) => {
            for (const spies of favors.reduce<number[][]>((sets, o) => sets.flatMap((x) => pays(o).map((i) => [...x, i])), [[]]))
              out.push({ kind: "broker", cluster, favors, ...(spies.some((i) => i >= 0) && { spies }) });
          };
          for (const [i, a] of rivals.entries())
            if (own + held(a) >= 2) broker(a);
            else for (const b of rivals.slice(i + 1)) if (own + held(a) + held(b) >= 2 && own + held(b) < 2) broker(a, b);
        });
      },
    },
  },
  // Knowledge Set Free
  F514: {
    deals: {
      says: ["In Summits, you can take these new Negotiation actions:", "Transfer Lore: Give a lore card to a Rival.", "Transfer Golem: Give a Golem to a Rival."],
      offers(g, from, to, out) {
        for (const id of g.players[from].lore) if (lores([id])) out.push({ a: "lore", id });
        g.golems.forEach((x, golem) => x.seat === from && out.push({ a: "golem", golem }));
      },
    },
  },
  // Spirit of Freedom
  F224: {
    secures: {
      says: "You may secure cards from the Court where you are tied for most agents (but not zero) with a Rival who is not a Commonwealth Member.",
      tied(g, seat, i) {
        const { agents } = g.court[i];
        const k = agents[seat];
        return k > 0 && agents.every((x) => x <= k) && agents.some((x, o) => o !== seat && x === k && !g.members[o]);
      },
    },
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
    prelude: prelude({
      says: "Once per turn, you may move each Pilgrim token once into a system that you control or has your Flagship.",
      kind: "pilgrim",
      offers: (g, seat, card, i, out) => void (!g.walked.length && out.push(...g.walks(seat))),
      does(g, seat, c) {
        g.pilgrims[c.token] = c.to;
        g.walked[c.token] = true;
        // the rest move before any other Prelude action
        if (g.stack.at(-1)?.t !== "pilgrims") g.stack.push({ t: "pilgrims", seat });
      },
    }),
    tasks: {
      pilgrims: {
        says: ["Once per turn, you may move each Pilgrim token once into a system that you control or has your Flagship.", "You cannot interrupt this Prelude action with other ones, like spending Fuel."],
        options(g, t) {
          const out = g.walks(t.seat);
          return out.length ? [{ kind: "stop" }, ...out] : null;
        },
        apply: { stop: (g) => g.stack.pop() },
      },
    },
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
    leaves: OUTLAWED,
    ignores: { says: AUTHORITY, laws: ["truce"], taxing: (g, seat, s) => g.fresh[s][g.E] > 0 },
    actions: [
      act({
        says: AUTHORITY,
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
    leaves: OUTLAWED,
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
    cannot: [{ says: "You cannot harm Free buildings.", harm: (g, seat, owner) => owner === g.F }],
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
  F1403: {
    store: { says: ["You may hold any number of Psionic here.", "Their raid cost is key key each."], at: WELL, keys: 2, in: "well", of: "psionic", takes: ["psionic"], counts: TYPED },
    trophies: {
      says: "When defending in battle, if you take Trophies, return them and gain 1 Psionic for each Trophy returned.",
      yields: (g, seat) => (g.battle?.defender === seat ? "psionic" : undefined),
    },
    kit: {
      trophies: {
        says: "If you take Trophies, return them and gain 1 Psionic for each Trophy returned unless you were attacking.",
        yields: (g, seat) => (g.battle?.attacker !== seat ? "psionic" : undefined),
      },
    },
  },
  // Pirate Fleet
  F1203: {
    battle: {
      says: ["When attacking in battle, you may collect raid dice even if there are no defending buildings or Flagships.", "If you do this, you can only steal resources, max 1 per damaged defending ship."],
      unbuilt: true,
    },
  },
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
    store: { says: "These resources are frozen except for the Transfer Asset action in Summits.", at: LEAGUE, in: "league", frozen: () => true, summits: true },
    crisis: [
      {
        says: "Discard all resources from here.",
        holder: (g) => g.unstock("F302", true),
      },
    ],
    declared: { says: "When you declare an ambition, you may gain any 2 resources onto here.", does: (g, seat) => g.stack.push({ t: "league", seat, n: 2 }) },
    tasks: {
      league: {
        says: "When you declare an ambition, you may gain any 2 resources onto here.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          if (t.n) for (const resource of RESOURCES) if (g.supply[resource]) out.push({ kind: "gain", resource });
          return out.length > 1 ? out : null;
        },
        apply: {
          gain(g, t, c) {
            g.supply[c.resource]--;
            g.stock("F302", c.resource);
            if (!--t.n) g.stack.pop();
          },
        },
      },
    },
  },
  // Arsenal Keepers
  F1503: {
    store: {
      says: ["When you take a Weapon, you may place it here instead.", "(Even if you're taking for the Imperial Trust!)", "Weapons on this card are frozen.", "Their raid cost is key key each."],
      at: ARSENAL,
      keys: 2,
      in: "arsenal",
      of: "weapon",
      frozen: () => true,
      takes: ["weapon"],
      trust: (seat) => ({ t: "stow", seat, r: "weapon", to: "arsenal", trust: true }),
      lapses: true,
    },
  },
  // Green Vault: what its holder froze stays with them, thawed, once the card leaves (F2002 FAQ)
  F2002: {
    store: {
      says: [
        "When you take Material or Fuel, you may place it in your Captives.",
        "(Even if you're taking for the Imperial Trust!)",
        "Material and Fuel in your Captives are frozen.",
        "(They add to both Tyrant and Tycoon, and they return to the supply if Tyrant is scored.)",
      ],
      at: VAULT,
      in: "vault",
      held: (g, seat) => g.keeper === seat,
      frozen: (g, seat) => g.knows(seat, "F2002"),
      takes: ["material", "fuel"],
      trust: (seat, r) => ({ t: "freeze", seat, r, trust: true }),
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
            const rival = agents.findIndex((k, o) => o !== seat && k > 0 && (agents.every((x, other) => other === o || x < k) || g.spirit(o, card)));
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
    tasks: {
      bargain: {
        says: "You influence once for each agent they had on the card, then you secure once.",
        options(g, t) {
          const all = g.actions(t.seat, t.n ? ["influence", "secure"] : ["secure"]);
          const influences = all.filter((c) => c.kind === "influence");
          const out = influences.length ? influences : all.filter((c) => c.kind === "secure");
          return out.length ? out : null;
        },
        apply: {
          influence(g, t, c) {
            t.n--;
            g.players[t.seat].agents--;
            g.court[c.card].agents[t.seat]++;
          },
          secure(g, t, c) {
            g.stack.pop();
            g.secure(t.seat, c.card, "captives");
          },
        },
      },
    },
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
          for (const card of g.vacant()) out.push({ kind: "recover", card });
        },
        does(g, seat, c) {
          const i = g.courtDiscard.findLastIndex((x) => x.kind === "guild");
          g.attachments.push({ under: g.berth(c.card), card: g.courtDiscard.splice(i, 1)[0] });
          if (g.role("Advocate") === seat && g.has(seat, "F403")) g.advance(seat, 2);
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
  // Partisan Seizing
  ...copies(["F603", "F616"], {
    seizing: {
      says: ["You cannot seize the initiative by discarding a second action card.", "if you choose to Provoke Outrage with a non-Outraged resource."],
      discards: false,
      offers(g, seat, out) {
        for (const resource of RESOURCES) if (!g.players[seat].outrage.includes(resource)) out.push({ kind: "outrage", resource });
      },
    },
  }),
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
    tasks: {
      inform: {
        says: "After you do, they must give you their action card of highest number.",
        options: (g, t) => highest(g.players[t.seat].hand).map((card) => ({ kind: "hand", card })),
        apply: {
          hand(g, t, c) {
            g.stack.pop();
            g.players[t.seat].hand = g.players[t.seat].hand.filter((x) => !same(x, c.card));
            g.players[t.to].hand = [...g.players[t.to].hand, c.card];
          },
        },
      },
    },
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
  // Planting Banners
  F1002: {
    leaves: { says: "Scrap this if you don't have a Flagship.", if: (g, seat) => !g.flagship[seat] && !g.stack.some((t) => t.t === "flagship" && t.seat === seat), goes: "scrap" },
    prelude: prelude({
      says: "You may place a Banner at your Flagship's planet if it has no Banners and no ships or buildings that are not Loyal.",
      kind: "banner",
      offers(g, seat, card, i, out) {
        const s = g.flagship[seat]?.system;
        if (s === undefined || !TYPE[s] || g.banners.length + g.spoils.reduce((x, k) => x + (k ?? 0), 0) >= g.flags || g.banners.includes(s)) return;
        const others = g.fresh[s].some((k, o) => o !== seat && o !== g.B && k + g.damaged[s][o] > 0) || g.buildings[s].some((b) => b && b.owner !== seat);
        if (!others) out.push({ kind: "banner" });
      },
      does(g, seat) {
        g.turn!.preludes++;
        g.banners.push(g.flagship[seat]!.system);
        g.herald = seat;
      },
    }),
  },
  // Song of the Banner
  F1004: {
    moving: {
      says: "You may move between planets with Banners as if they were adjacent.",
      lanes: (g, seat, s) => (g.banners.includes(s) ? g.banners.filter((x) => x !== s && !g.adj[s].includes(x)) : []),
    },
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
            if (rival !== seat && (g.players[seat].captives[rival] || g.hosts[seat]?.[rival]) && g.players[rival].hand.length) out.push({ kind: "manipulate", rival });
          });
        },
        does(g, seat, c) {
          g.glimpsed.push({ by: seat, of: c.rival, cards: g.players[c.rival].hand.slice() });
          g.stack.push({ t: "manage", seat, rival: c.rival });
        },
      }),
    ],
    tasks: {
      manage: {
        says: "Peek at their hand, take 1 card from it, then give any card from your hand.",
        options(g, t) {
          const { hand } = g.players[t.seat];
          // giving back the card they took changes nothing, whichever it was
          const out: Choice[] = [{ kind: "manipulate", rival: t.rival, take: 0, give: hand.length }];
          g.players[t.rival].hand.forEach((_, take) => hand.forEach((_, give) => out.push({ kind: "manipulate", rival: t.rival, take, give })));
          return out;
        },
        apply: {
          manipulate(g, { seat, rival }, c) {
            g.stack.pop();
            const [mine, theirs] = [g.players[seat].hand, g.players[rival].hand];
            const [taken] = theirs.splice(c.take!, 1);
            mine.push(taken);
            const [given] = mine.splice(c.give!, 1);
            theirs.push(given);
            if (given !== taken) g.glimpsed.push({ by: seat, of: rival, cards: [given] }, { by: rival, of: seat, cards: [taken] });
          },
        },
      },
    },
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
  // Hammer Fragments
  F1103: {
    actions: [
      act({
        says: ["Repair Hammer (Repair): Take 1 Hammer Fragment token you control and place it on this card. Place 1 fresh ship at the planet you took it from.", "Untuck the Planet Hammer card from here and take it."],
        as: "repair",
        kind: "fragment",
        offers(g, seat, out) {
          for (const s of g.fragments) if (g.controls(s, seat)) out.push({ kind: "fragment", system: s });
        },
        does(g, seat, c) {
          g.fragments = g.fragments.filter((s) => s !== c.system);
          g.place(seat, c.system, Math.min(1, g.players[seat].ships));
          g.advance(seat, 1, 2);
          if (++g.hammers >= 6) g.grant(seat, "F1104");
        },
      }),
    ],
  },
  // Breaking Worlds, the side of the Planet Breaker's card that Break World resolves
  F1103B: {
    tasks: {
      resist: {
        says: "In turn order, each Rival may choose to battle you at the planet with the Hammer token.",
        options(g, t) {
          if (g.hammer === null) return null;
          const out: Choice[] = [];
          g.battles(t.seat, out);
          const fights = out.filter((c) => c.kind === "battle" && c.system === g.hammer && c.defender === t.against);
          return fights.length ? [{ kind: "stop" }, ...fights] : null;
        },
        apply: {
          battle(g, t, c) {
            g.stack.pop();
            g.act(t.seat, c, false);
          },
        },
      },
      shatter: {
        says: "After these battles, if you control the planet, flip the Hammer token to its Broken World side and resolve this.",
        auto(g, t) {
          if (g.hammer !== null && g.controls(g.hammer, t.seat)) g.shatter(t.seat);
        },
      },
    },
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
          const harmed = g.buildings[s].filter((b) => b && !g.spares(seat, b.owner));
          for (const b of harmed) g.harm(s, b!.owner, seat);
          // the action sets off Empathy for All with nothing there to harm too (card FAQ)
          if (!harmed.length) g.empathize(s, seat);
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
  // Honor Guard
  F705: { guards: { says: "Your Weapon Guild cards cannot be stolen while you have any Weapons.", card: (g, seat, suit) => suit === "weapon" && g.owned(seat, "weapon") > 0 } },
  // Catapult Overdrive
  F2202: {
    moving: {
      says: ["You may Catapult move with Rival starports you control.", "When you Catapult move into the Twisted Passage, you may continue your Catapult move, ignoring control and Blight."],
      borrows: (g, seat, s) => g.controls(s, seat),
      through: (g, seat, to) => (to === TWISTED ? "all" : undefined),
    },
  },
  // Spore Ships
  F1302: {
    moving: { says: "When you take a Catapult move, Blight no longer ends it.", through: () => "blight" },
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
          if (g.role("Blight Speaker") === seat) g.advance(seat, g.damaged[c.system][g.B] - before - 1, 2);
        },
      }),
    ],
  },
  // Blight Hunters
  F1305: { battle: { says: "When attacking in battle, you can damage and destroy Blight by dealing only 1 hit", blight: 1 } },
  // Blight Fury
  F1304: {
    tends: { says: "You can move and repair Blight you control.", pieces: "blight" },
    actions: [
      act({
        says: "Anger (Battle): Roll the number die.",
        as: "battle",
        kind: "anger",
        offers: (g, seat, out) => out.push({ kind: "anger" }),
        does: (g, seat) => g.stack.push({ t: "anger", seat, rolled: Math.floor(g.rng() * 6) }),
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
              const types = TYPE[s] ? [TYPE[s]!] : RESOURCES.filter((as) => g.stocked(as));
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
    present: { says: "Witness tokens are your Loyal pieces.", in: (g, seat, s) => g.witnesses.includes(s) },
    prelude: prelude({
      says: "You may flip a Witness you control at a Psionic planet to its Psionic resource side and take it. If you do, you may declare Empath without placing the zero marker.",
      kind: "flip",
      offers(g, seat, card, i, out) {
        for (const s of new Set(g.witnesses)) if (TYPE[s] === "psionic" && g.controls(s, seat)) out.push({ kind: "flip", system: s });
      },
      does(g, seat, c) {
        g.turn!.preludes++;
        g.witnesses.splice(g.witnesses.indexOf(c.system), 1);
        g.mint();
        g.stack.push({ t: "declare", seat, ambitions: ["empath"] });
      },
    }),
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
    tasks: {
      seed: {
        says: "For each Loyal agent you choose to return from the Court, change the roll by 1—“6” wraps to “1” and vice versa. In the rolled cluster, place 1 damaged Blight in a system with no Blight.",
        options(g, t) {
          const agents = g.court.reduce((x, c) => x + c.agents[t.seat], 0);
          const out: Choice[] = [];
          for (let s = 0; s < SYSTEMS; s++) {
            const d = Math.min((cluster(s) - t.rolled + 6) % 6, (t.rolled - cluster(s) + 6) % 6);
            const at = g.spot(s);
            if (at !== null && !g.fresh[at][g.B] && !g.damaged[at][g.B]) for (let k = d; k <= agents; k += 2) out.push({ kind: "seeded", system: s, ...(k > d && { agents: k }) });
          }
          if (g.visionary(t.seat) && !t.again) out.push({ kind: "reroll", hits: 0, blanks: 1 }, ...(out.length ? [] : [{ kind: "stop" } as const]));
          return out.length ? out : null;
        },
        apply: {
          reroll(g, t) {
            [t.rolled, t.again] = [Math.floor(g.rng() * 6), true];
          },
          seeded(g, { seat, rolled }, c) {
            g.stack.pop();
            const k = c.agents ?? Math.min((cluster(c.system) - rolled + 6) % 6, (rolled - cluster(c.system) + 6) % 6);
            if (k) g.stack.push({ t: "spores", seat, k, system: c.system });
            else g.infest(c.system, 1, true);
          },
        },
      },
    },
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
    // the Council's slot doesn't refill
    securing: { says: LIBRARIANS, card: (g, seat, i) => (g.court[i].card.kind !== "council" ? { t: "librarians", seat, i } : undefined) },
    tasks: {
      librarians: {
        says: LIBRARIANS,
        options: (g, t) => (g.court[t.i] && g.loreDeck.length ? [{ kind: "stop" }, { kind: "shelve" }] : null),
        apply: {
          shelve(g, t) {
            g.stack.pop();
            g.attachments.push({ under: g.court[t.i].card, card: g.loreDeck.pop()! });
            g.issued++;
          },
        },
      },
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
        does: (g, seat, c) => g.enfeoff(seat, c, "F1602"),
      }),
    ],
    tasks: {
      fief: {
        says: "The player holding this card must take the Claim Fief action.",
        options: (g, t) => (g.court.length && g.knows(t.seat, "F1602") ? g.fiefs(t.seat, true) : null),
        apply: {
          fief(g, t, c) {
            g.stack.pop();
            g.enfeoff(t.seat, c, "F1602");
          },
        },
      },
    },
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
      tasks: {
        unmonopoly: {
          says: "The player with initiative breaks ties.",
          options: (g, t) => t.tied.map((i): Choice => ({ kind: "gain", resource: RESOURCES[i] })),
          apply: {
            gain(g, t, c) {
              g.stack.pop();
              g.monopolies[RESOURCES.indexOf(c.resource)] = null;
            },
          },
        },
      },
    },
  },
  // Parade Fleets
  F202: {
    declared: {
      says: "When you declare an ambition, you may place 2 fresh ships at a Free city. Then, if you are a Regent, you may become an Outlaw.",
      does: (g, seat) => g.stack.push({ t: "defect", seat }, { t: "parade", seat }),
    },
    tasks: {
      parade: {
        says: "When you declare an ambition, you may place 2 fresh ships at a Free city.",
        options(g, t) {
          if (!g.players[t.seat].ships) return null;
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < g.fresh.length; s++) if (g.buildings[s].some((b) => b?.owner === g.F && b.kind === "city")) out.push({ kind: "parade", system: s });
          return out.length > 1 ? out : null;
        },
        apply: {
          parade(g, { seat }, c) {
            g.stack.pop();
            g.place(seat, c.system, Math.min(2, g.players[seat].ships));
          },
        },
      },
      defect: {
        says: "Then, if you are a Regent, you may become an Outlaw.",
        options: (g, t) => (g.regent[t.seat] ? [{ kind: "stop" }, { kind: "leave" }] : null),
        apply: {
          leave(g, t) {
            g.stack.pop();
            g.outlaw(t.seat);
          },
        },
      },
    },
  },
  // Commonwealth Ambition
  F214: {
    declared: {
      says: "The Founder of the Commonwealth can add the Commonwealth Ambition marker to an ambition they declare.",
      does: (g, seat, a) => g.founder === seat && !g.commonwealth && g.stack.push({ t: "commonwealth", seat, ambition: a }),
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
    tasks: {
      speakers: {
        says: "When you declare an ambition, you may end your turn immediately. If you do, take any Golems from Rivals, then roll the event die and resolve Crises if you roll it.",
        options(g, t) {
          // a declaration on another player's turn, as after a Bargain, leaves no turn to end
          if (g.turn?.seat !== t.seat && !g.stack.some((x) => x.t === "turn" && x.seat === t.seat)) return null;
          const theirs = g.golems.flatMap((x, k) => (x.seat !== null && x.seat !== t.seat ? [k] : []));
          const out: Choice[] = [{ kind: "stop" }];
          for (let m = (1 << theirs.length) - 1; m >= 0; m--) out.push({ kind: "hush", golems: theirs.filter((_, j) => m & (1 << j)) });
          return out;
        },
        apply: {
          // the turn ends: one not begun leaves the stack with its choice to seize, and one under way loses its pips and Prelude
          hush(g, { seat }, c) {
            g.stack.pop();
            const i = g.stack.findLastIndex((x) => x.t === "turn" && x.seat === seat);
            if (i >= 0) g.stack = g.stack.filter((x, k) => k !== i && !(k > i && x.t === "seize"));
            else if (g.turn?.seat === seat) {
              g.endPrelude();
              g.turn.pips = 0;
            }
            g.golems.forEach((x, k) => x.seat !== null && x.seat !== seat && (c.golems ?? [k]).includes(k) && g.receive(seat, k));
            g.stack.push({ t: "hushed", seat });
            g.cast(seat);
          },
        },
      },
    },
    kit: {
      declared: {
        says: "When you declare an ambition, you may roll the event die. If you roll Crises, resolve them. If you roll Edicts, steal an Awake Golem.",
        does: (g, seat) => g.stack.push({ t: "speakers", seat }),
      },
      tasks: {
        speak: {
          says: "If you roll Edicts, steal an Awake Golem.",
          options(g, t) {
            const out: Choice[] = [];
            g.golems.forEach((x, golem) => x.awake && x.seat !== null && x.seat !== t.seat && out.push({ kind: "snatch", golem }));
            return out.length ? out : null;
          },
          apply: {
            snatch(g, t, c) {
              g.stack.pop();
              g.receive(t.seat, c.golem);
              if (t.seat !== g.hearth()) g.stack.push({ t: "arrange", seat: t.seat });
            },
          },
        },
        speakers: {
          says: "When you declare an ambition, you may roll the event die. If you roll Crises, resolve them. If you roll Edicts, steal an Awake Golem.",
          options: () => [{ kind: "stop" }, { kind: "hush" }],
          apply: {
            // the turn goes on
            hush(g, { seat }) {
              g.stack.pop();
              g.stack.push({ t: "hushed", seat });
              g.cast(seat);
            },
          },
        },
      },
    },
  },
  // Partisan's lore
  F617: {
    declared: {
      says: "When you declare an ambition, you may clear 1 Outrage you have as long as you have more Guild cards of the Outrage type than each Rival.",
      does: (g, seat) => g.stack.push({ t: "hero", seat }),
    },
    tasks: {
      hero: {
        says: "When you declare an ambition, you may clear 1 Outrage you have as long as you have more Guild cards of the Outrage type than each Rival.",
        options(g, t) {
          const p = g.players[t.seat];
          const cards = (q: typeof p, r: Resource) => q.guild.filter((c) => c.suit === r).length;
          const out: Choice[] = [{ kind: "stop" }];
          for (const resource of p.outrage) if (g.players.every((q) => q === p || cards(p, resource) > cards(q, resource))) out.push({ kind: "calm", resource });
          return out.length > 1 ? out : null;
        },
        apply: {
          calm(g, { seat }, c) {
            g.stack.pop();
            g.calm(seat, c.resource);
            if (g.role("Partisan") === seat) g.advance(seat, g.players[seat].guild.length, 2);
          },
        },
      },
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
  // Hunter Squads
  F107: {
    rerolls: {
      says: "When attacking an Outlaw in battle, you may reroll assault dice up to your total Weapons resources and cards.",
      of: "assault",
      max: (g, seat) => (g.battle!.defender < g.n && !g.regent[g.battle!.defender] ? g.weapons(g.players[seat]) : 0),
    },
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
  F309: { prelude: cartel("weapon", "You may discard this to steal 1 Weapon.") },
  F310: { prelude: cartel("psionic", "You may discard this to steal 1 Psionic.") },
  F311: {
    prelude: cartel("relic", "You may discard this to steal 1 Relic."),
    tasks: {
      // the player with initiative says which comes first: this, or the Redeemer scrapping Relics
      precede: {
        says: RELICS,
        options: () => [
          { kind: "precede", cartel: true },
          { kind: "precede", cartel: false },
        ],
        apply: {
          precede(g, { redeemer }, c) {
            g.stack.pop();
            const holder = g.players.findIndex((p) => g.has(p.seat, "F311"));
            if (c.cartel) g.cartel(holder, "relic", "F311");
            else g.stack.push({ t: "cartel", seat: holder });
            if (g.owned(redeemer, "relic")) g.stack.push({ t: "relics", seat: redeemer });
          },
        },
      },
      cartel: { says: RELICS, auto: (g, t) => g.cartel(t.seat, "relic", "F311") },
    },
  },
  F405: liaison("tycoon", "You may attach this to a Court card with no agents to declare the Tycoon ambition.", "build", "material", "When you Copy to build, you may gain 1 Material."),
  F406: liaison("tycoon", "You may attach this to a Court card with no agents to declare the Tycoon ambition.", "move", "fuel", "When you Copy to move, you may gain 1 Fuel."),
  F407: liaison("warlord", "You may attach this to a Court card with no agents to declare the Warlord ambition.", "battle", "weapon", "When you Copy to battle, you may gain 1 Weapon."),
  F408: liaison("keeper", "You may attach this to a Court card with no agents to declare the Keeper ambition.", "secure", "relic", "When you Copy to secure, you may gain 1 Relic."),
  F409: liaison("empath", "You may attach this to a Court card with no agents to declare the Empath ambition.", "influence", "psionic", "When you Copy to influence, you may gain 1 Psionic."),
  // Imperial Protectors
  F108: { crises: { says: "Blight Crises do not happen in systems controlled by the Empire.", spared: (g, s) => g.fresh[s][g.E] > 0 } },
  // Edenguard Ambition
  F2004: { tile: { says: "When a player would declare Tycoon, they may declare Edenguard instead.", box: "edenguard" } },
  // Blightkin Ambition
  F2104: { tile: { says: "When a player would declare Empath, they may declare Blightkin instead.", box: "blightkin" } },
  // Empathy for All
  F1409: {
    harms: {
      says: "When a player harms anything at a planet that matches a resource they have, they Provoke Outrage of that planet type.",
      at(g, seat, s) {
        const r = TYPE[s];
        // Outraged already, it matters only for resources they can still discard
        if (r && (g.players[seat].outrage.includes(r) ? g.purse(seat, r) : g.owned(seat, r))) g.outrage(seat, r, null);
      },
    },
  },
  // Martial Law
  F720: {
    cannot: [
      {
        says: [
          "Regents except the Admiral follow these rules if they do not have Imperial Officers or Rogue Admirals:",
          "You cannot Command the Imperial Fleet.",
          "If you're the First Regent, you don't control Empire-controlled systems for ambitions, objectives, and events.",
          "When taking a Catapult move, Empire control of gates ends your move.",
        ],
        command: (g, seat) => g.regent[seat] && g.role("Admiral") !== seat && !g.players[seat].guild.some((c) => c.id === "F702" || ROGUES.includes(c.id)),
      },
    ],
  },
  // Repressed Faith
  F828: { cannot: [{ says: "If you play a Faithful action card, you cannot declare ambitions that have no Ideal this turn.", played: (g, faithful, ideal) => faithful && !ideal }] },
  // Dominant Faith
  F830: { cannot: [{ says: "When you play a non-Faithful card, you cannot declare an ambition with an Ideal this turn.", played: (g, faithful, ideal) => !faithful && ideal }] },
  // Imperial Officers
  F702: { leaves: { ...OUTLAWED, says: "Bury this if you are an Outlaw." }, ignores: { says: "You ignore the Empire's Presence and Movement Laws.", laws: ["presence", "movement"] } },
  // Rogue Admirals
  ...copies(["F706", "F707"], {
    leaves: OUTLAWED,
    ignores: { says: "You ignore the Empire's Presence, Movement, and Truce Laws.", laws: ["presence", "movement", "truce"] },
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
    kit: {
      leaves: null,
      prelude: null,
      crisis: [{ says: "Bury any Guild card you hold.", holder: (g, seat) => g.stack.push({ t: "rogue", seat }) }],
      tasks: {
        rogue: {
          says: "Bury any Guild card you hold.",
          options(g, t) {
            const out: Choice[] = [];
            g.players[t.seat].guild.forEach((c, card) => c.keys !== 0 && out.push({ kind: "drop", card }));
            return out.length ? out : null;
          },
          apply: {
            drop(g, { seat }, c) {
              g.stack.pop();
              g.inter(seat, g.players[seat].guild[c.card].id);
            },
          },
        },
      },
    },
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
    provoked: {
      says: "When you Provoke Outrage, keep this card, and you may place 2 fresh ships at a planet of the Outrage type once per turn.",
      stays: true,
      after(g, seat, r, card) {
        const printing = card.print ?? card.id;
        if (g.players[seat].ships && !g.fawned.includes(printing)) g.stack.push({ t: "sycophants", seat, resource: r, card: printing });
      },
    },
    tasks: {
      sycophants: {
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
    leaves: { says: "Scrap this if you're not the Peacekeeper.", if: (g, seat) => g.role("Peacekeeper") !== seat, goes: "scrap" },
    trophies: { says: "Return all Trophies you gain except Blight.", returns: (g, seat, owner) => owner !== g.B },
    cannot: [
      { says: "You cannot declare Warlord or gain Power from scoring it.", declare: (g, seat, a) => a === "warlord" },
      { says: "You cannot change Imperial Policy to War or enforce Imperial War Policy.", policy: (g, seat, policy) => policy === "war" },
    ],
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
        // Tax Riots turns Tyrant's Power negative, and second place's is the smaller loss
        const sign = g.sitting("scores")?.(a) ?? 1;
        const second = before[seat] + sign * g.markers.filter((m) => m.box === a).reduce((x, m) => x + m.second, 0);
        g.players[seat].power = sign < 0 ? second : Math.min(g.players[seat].power, second);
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
      { says: "You cannot declare Tycoon or gain Power from scoring it.", declare: (g, seat, a) => a === "tycoon", tile: true },
      { says: "You cannot tax Loyal cities on Material and Fuel planets that you do not control.", tax: (g, seat, s) => (TYPE[s] === "material" || TYPE[s] === "fuel") && !g.controls(s, seat) },
    ],
    scored: { says: "You cannot declare Tycoon or gain Power from scoring it.", does: (g, seat, a, place, before) => a === "tycoon" && (g.players[seat].power = before[seat]) },
  },
  // Blight Society
  F2102: {
    tends: { says: "You can repair and move Blight you control.", pieces: "blight" },
    harms: {
      says: "Once per action, if you damage or destroy Blight, scrap 1 Loyal agent from your supply.",
      blight(g, seat) {
        if (g.culled || !g.players[seat].agents) return;
        g.culled = true;
        g.players[seat].agents--;
        g.eaten[seat] = (g.eaten[seat] ?? 0) + 1;
      },
    },
    crises: {
      says: "In Blight Crises, you may spend 1 Psionic to prevent them in all systems with Loyal ships.",
      asks: (g, seat) => (g.coins(seat, "psionic").length ? { t: "society", seat } : undefined),
    },
    tasks: {
      society: {
        options: (g, t) => [{ kind: "stop" }, ...g.coins(t.seat, "psionic").map((slot): Choice => ({ kind: "society", slot }))],
        apply: {
          society(g, t, c) {
            g.stack.pop();
            g.expend(g.vacate(t.seat, c.slot));
            g.spared = t.seat;
          },
        },
      },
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
    tasks: {
      mend: {
        says: "Shuffle all Guild cards from the Court discard pile into the Court deck. Bury Guild Struggle.",
        auto(g, t) {
          g.shuffleIn(...g.dredge((c) => c.kind === "guild"));
          g.bury(t.card);
        },
      },
    },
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
    tasks: { withdraw: { says: ["each player in turn order must bury 1 Guild card.", "Each Rival must bury 1 Guild card."], ...WITHDRAW } },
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
    tasks: {
      withdraw: { says: "each player in turn order must discard 1 Guild card.", ...WITHDRAW },
      pilgrimage: {
        says: "Choose a suit of a Guild card you have. Clockwise from you, each Rival must discard all of their Guild cards of that suit. Shuffle Call to Pilgrimage into the Court deck.",
        options(g, t) {
          const suits = [...new Set(g.players[t.seat].guild.flatMap((c) => c.suit ?? []))].map((suit): Choice => ({ kind: "pilgrimage", suit }));
          return suits.length ? suits : [{ kind: "stop" }];
        },
        apply: {
          pilgrimage(g, { seat, card }, c) {
            g.stack.pop();
            g.shuffleIn(card);
            for (const q of g.players) if (q.seat !== seat) for (const x of q.guild.filter((x) => x.suit === c.suit && x.keys !== 0)) g.drop(q.seat, x.id);
          },
          stop(g, t) {
            g.stack.pop();
            g.shuffleIn(t.card);
          },
        },
      },
    },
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
    tasks: {
      // a ship at a time
      seek: {
        says: "If you control the Portal token, scrap any number of any ships in its system. Gain 2 Power per ship scrapped. Shuffle this card into the Court deck.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          const s = g.portal!;
          if (g.opened && g.controls(s, t.seat))
            for (let owner = 0; owner <= g.E; owner++) {
              if ((owner < g.n ? g.loose(s, owner) : g.fresh[s][owner]) > 0) out.push({ kind: "seek", owner, damaged: false });
              if (g.damaged[s][owner]) out.push({ kind: "seek", owner, damaged: true });
            }
          return out;
        },
        apply: {
          seek(g, t, c) {
            g.scuttle(g.portal!, c.owner, c.damaged);
            g.players[t.seat].power += 2;
          },
          stop(g, t) {
            g.stack.pop();
            g.shuffleIn(t.card);
          },
        },
      },
    },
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
    tasks: {
      worship: {
        says: "In turn order, each player with any Golems must return 1 Loyal city to their player board.",
        options(g, t) {
          const out: Choice[] = [];
          g.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.owner === t.seat && b.kind === "city" && out.push({ kind: "worship", system, slot })));
          // a city on the Flagship, but never an Upgrade from under its Armor
          const f = g.flagship[t.seat];
          f?.armor.forEach((x, slot) => x?.kind === "city" && out.push({ kind: "dismantle", slot, armor: true }));
          f?.upgrades.forEach((x, slot) => x?.kind === "city" && !f.armor[slot] && out.push({ kind: "dismantle", slot, armor: false }));
          return out.length ? out : null;
        },
        apply: {
          worship(g, t, c) {
            g.stack.pop();
            g.raze(c.system, c.slot);
            g.restore(t.seat, CITY);
          },
          dismantle(g, t, c) {
            g.stack.pop();
            const f = g.flagship[t.seat]!;
            (c.armor ? f.armor : f.upgrades)[c.slot] = null;
            g.restore(t.seat, CITY);
          },
        },
      },
      idol: {
        says: "Take any Golem and flip it to Awake.",
        options(g) {
          const out: Choice[] = [];
          g.golems.forEach((x, golem) => (x.seat !== null || x.system !== null) && out.push({ kind: "idol", golem }));
          return out.length ? out : null;
        },
        apply: {
          idol(g, t, c) {
            g.stack.pop();
            if (g.golems[c.golem].seat !== t.seat) g.receive(t.seat, c.golem);
            g.golems[c.golem].awake = true;
          },
        },
      },
    },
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
    tasks: { agents: { says: "You may take any Loyal agents from here and place them on other Court cards.", ...AGENTS } },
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
    tasks: {
      reprisal: {
        says: "You may resolve the Crisis in one cluster you choose, or you may hit all Imperial ships in a cluster you choose. Bury this card.",
        options(g, t) {
          // Ceasefires: hitting Imperial ships in a cluster at Peace needs a Weapon
          const truce = g.regent[t.seat] && !g.ignores(t.seat, "truce");
          const armed = (c: number) => !truce && (!g.navy(c) || g.mayHarm(t.seat, 4 * c, [g.E]));
          return [{ kind: "stop" }, ...[0, 1, 2, 3, 4, 5].flatMap((cluster): Choice[] => [false, true].flatMap((imperial) => (!imperial || armed(cluster) ? [{ kind: "reprisal", cluster, imperial }] : [])))];
        },
        apply: {
          reprisal(g, { seat, card }, c) {
            g.stack.pop();
            g.bury(card);
            if (!c.imperial) return g.reprisal(4 * c.cluster, 4 * c.cluster + 4);
            if (g.navy(c.cluster)) g.ceasefire(seat, 4 * c.cluster, [g.E]);
            for (let s = 4 * c.cluster; s < 4 * c.cluster + 4; s++) {
              const [fresh, damaged] = [g.fresh[s][g.E], g.damaged[s][g.E]];
              for (let k = 0; k < damaged; k++) g.hit(s, g.E, "damaged", seat);
              for (let k = 0; k < fresh; k++) g.hit(s, g.E, "fresh", seat);
            }
          },
          stop(g, t) {
            g.stack.pop();
            g.bury(t.card);
          },
        },
      },
    },
  },
  // Rumors Spread
  ...copies(["F1209", "F1210"], {
    crisis: [
      {
        says: "In the rolled cluster, flip all Rumor tokens face up and return all agents on them. If this flipped any Rumors, discard this card.",
        does(g, card) {
          const rolled = g.rumors.filter((r) => cluster(r.system) === g.rolled.cluster);
          const hidden = rolled.filter((r) => !r.up);
          for (const r of rolled) {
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
    cannot: [{ says: "To use actions on Guild cards, you must be in first or second place for a declared ambition.", guild: (g, seat) => !g.placing(seat) }],
    secured: [{ says: "Search the Court deck and discard pile to take any 1 Guild card. If you searched the deck, shuffle it.", does: (g, seat) => g.stack.push({ t: "search", seat }) }],
    tasks: {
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
    securing: { says: INSIDERS, guild: (g, seat) => ({ t: "insiders", seat }) },
    tasks: {
      insiders: {
        says: INSIDERS,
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
    // with no Conspiracy left to place
    cannot: [{ says: "Instead, you place a Conspiracy from your supply facedown in the declared ambition box.", declares: (g) => g.plots.length >= 8 }],
    tasks: {
      // the Guild card goes where the secured card was, in place of the `refill` that waits
      scheme: {
        says: "When you secure a card, you may refill the Court with a Guild card you have to place a Conspiracy facedown in an ambition box with no ambition marker.",
        options(g, t) {
          const p = g.players[t.seat];
          const out: Choice[] = [{ kind: "stop" }];
          for (const box of g.boxes(t.seat)) p.guild.forEach((c, card) => c.keys !== 0 && p.guild.findIndex((x) => x.id === c.id) === card && out.push({ kind: "scheme", card, box }));
          return out;
        },
        apply: {
          scheme(g, t, c) {
            g.stack.pop();
            const { i } = g.stack.pop() as Doing<"refill">;
            g.court.splice(i, 0, { card: g.players[t.seat].guild.splice(c.card, 1)[0], agents: Array<number>(g.n).fill(0) });
            g.stack.push({ t: "plot", seat: t.seat, box: c.box });
          },
          stop(g) {
            g.stack.pop();
            const { i } = g.stack.pop() as Doing<"refill">;
            g.refill(i);
          },
        },
      },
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
    tasks: {
      panic: {
        says: "In turn order, each player must return 1 Loyal agent from the Court for each Blight at a Loyal building or Flagship. Bury this card.",
        options(g, t) {
          const out = g.court.flatMap(({ agents }, card): Choice[] => (agents[t.seat] ? [{ kind: "recall", card }] : []));
          return out.length ? out : null;
        },
        apply: {
          recall(g, t, c) {
            g.court[c.card].agents[t.seat]--;
            g.restore(t.seat, AGENT);
            if (--t.k) return;
            g.stack.pop();
            g.panicked(t.card);
          },
        },
        auto: (g, t) => g.panicked(t.card),
      },
      looms: { says: "Destroy all damaged Blight in a cluster with Loyal pieces, taking them as Trophies.", ...LOOMS },
    },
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
    tasks: { defectors: DEFECTORS, inter: INTER },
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
    tasks: {
      sway: {
        says: "Influence once.",
        options(g, t) {
          const out = g.actions(t.seat, ["influence"]).filter((c) => c.kind === "influence");
          return out.length ? out : null;
        },
        apply: {
          influence(g, t, c) {
            g.stack.pop();
            g.players[t.seat].agents--;
            g.court[c.card].agents[t.seat]++;
          },
        },
      },
      enlist: {
        says: "You may become a Regent.",
        options: (g, t) => (g.regent[t.seat] ? null : [{ kind: "stop" }, { kind: "enlist" }]),
        apply: {
          enlist(g, t) {
            g.stack.pop();
            g.regent[t.seat] = true;
          },
        },
      },
    },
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
        // a seizer has the marker for the rest of the round (5.2.3.1)
        g.stack.push({ t: "storms", seat: g.order()[0], cause: card.id });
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
  // Imperial Quorum
  F113: {
    edict: {
      no: 2,
      skips: 3,
      says: ["Resolve the effects of Edict 03—Govern the Imperial Reach, or Govern with Authority in Act III—as follows, then skip Edict 03 itself.", "The First Regent collects the Demand."],
      does: (g) => (g.first === null ? [] : [...g.demands(g.first), { t: "tops", step: "action" }, { t: "tops", step: "policy" }]),
    },
    tasks: { tops: tops("On a tie, skip this.", () => {}) },
    kit: {
      tasks: {
        tops: tops("On a tie, the First Regent decides which tied player does this.", (g, t, among) => among.length && g.first !== null && g.stack.push({ t: "tiebreak", seat: g.first, step: t.step, among })),
        tiebreak: {
          says: "On a tie, the First Regent decides which tied player does this.",
          options: (g, t) => t.among.map((seat): Choice => ({ kind: "anoint", seat })),
          apply: {
            anoint(g, t, c) {
              g.stack.pop();
              g.stack.push({ t: "quorum", seat: c.seat, step: t.step });
            },
          },
        },
      },
    },
  },
  // Imperial Sponsor
  F123: {
    edict: {
      no: 5,
      says: ["The First Regent must place the Sponsored token on an undeclared ambition box.", "Then, they may add 1 resource they have to the Imperial Trust."],
      does: (g) =>
        g.first === null
          ? []
          : [
              { t: "sponsor", seat: g.first },
              { t: "endow", seat: g.first },
            ],
    },
    tasks: {
      sponsor: {
        says: "The First Regent must place the Sponsored token on an undeclared ambition box.",
        options(g) {
          const open = AMBITIONS.filter((a) => !g.markers.some((m) => m.box === a));
          return open.length ? open.map((ambition): Choice => ({ kind: "sponsor", ambition })) : null;
        },
        apply: {
          sponsor(g, t, c) {
            g.stack.pop();
            g.sponsored = c.ambition;
          },
        },
      },
      endow: {
        says: "Then, they may add 1 resource they have to the Imperial Trust.",
        options: (g, t) => [{ kind: "stop" }, ...g.tender(t.seat).map(({ r, slot }): Choice => ({ kind: "endow", resource: r, slot }))],
        apply: {
          endow(g, t, c) {
            g.stack.pop();
            g.fund(g.withdraw(t.seat, c.resource, c.slot));
          },
        },
      },
    },
  },
  // Call for Armistice
  F215: {
    edict: {
      no: 25,
      says: ["The Member of the Commonwealth with the least Power may untuck 1 Armistice card from here and attach it to a card in the Court.", "On a tie, skip this."],
      // while it has an Armistice, whatever the rules booklet holds
      if: (g) => g.armistices > 0,
      does(g) {
        const members = g.order().filter((s) => g.members[s]);
        const low = Math.min(...members.map((s) => g.players[s].power));
        const least = members.filter((s) => g.players[s].power === low);
        return least.length === 1 ? [{ t: "armistice", seat: least[0] }] : [];
      },
    },
    tasks: { armistice: { says: "The Member of the Commonwealth with the least Power may untuck 1 Armistice card from here and attach it to a card in the Court.", ...ARMISTICE } },
  },
  // Mass Call for Armistice: Call for Armistice does its first part
  F226: {
    edict: {
      no: 25,
      says: "Then, the Founder may do the same.",
      does: (g) => (g.armistices > 0 && g.members.some(Boolean) && g.role("Founder") >= 0 ? [{ t: "armistice", seat: g.role("Founder") }] : []),
    },
    tasks: { armistice: { says: "Then, the Founder may do the same.", ...ARMISTICE } },
  },
  // Gain Monopolies
  F318: {
    edict: { no: 20, says: "For each resource type, a player takes the Monopoly card of its type if they have more than half of the total resources of its type in play.", does: () => [{ t: "monopolies" }] },
    tasks: { monopolies: { says: "For each resource type, a player takes the Monopoly card of its type if they have more than half of the total resources of its type in play.", auto: (g) => g.monopolize() } },
  },
  // Advocate's Demand
  F413: {
    edict: {
      no: 45,
      says: "The Advocate may choose 1 Guild card held by a Rival, but its suit cannot match any Guild card held by the Advocate.",
      does: (g) => (g.role("Advocate") >= 0 ? [{ t: "summon", seat: g.role("Advocate") }] : []),
    },
    tasks: {
      // the `comply` task then asks the Rival
      summon: {
        says: "The Advocate may choose 1 Guild card held by a Rival, but its suit cannot match any Guild card held by the Advocate.",
        options(g, t) {
          const suits = g.players[t.seat].guild.map((x) => x.suit);
          const out: Choice[] = [{ kind: "stop" }];
          g.players.forEach((q, from) => from !== t.seat && q.guild.forEach((x, card) => x.suit && !suits.includes(x.suit) && out.push({ kind: "summon", from, card })));
          return out.length > 1 ? out : null;
        },
        apply: {
          summon(g, t, c) {
            g.stack.pop();
            g.stack.push({ t: "comply", seat: c.from, to: t.seat, card: g.players[c.from].guild[c.card] });
          },
        },
      },
    },
  },
  // Golems Sate Their Appetite
  F521: {
    edict: {
      no: 10,
      says: ["First, Consume Sentience.", "Then, Golems Awaken."],
      does(g) {
        const out = g.order().flatMap((seat): Task[] => {
          const n = g.golems.filter((x) => x.seat === seat && x.awake).length;
          return n ? [{ t: "sate", seat, n }] : [];
        });
        for (const x of g.golems) x.awake = true;
        return out;
      },
    },
    tasks: {
      sate: {
        says: [
          "In turn order, each player must scrap 1 Guild card for each Awake Golem they have, ignoring the limits of protected Guild cards.",
          "If they have no Guild cards, scrap the leftmost Guild card in the Court that has any agents, and scrap those agents.",
        ],
        options(g, t) {
          const cards = g.players[t.seat].guild;
          return cards.length ? cards.map((_, card): Choice => ({ kind: "sate", card })) : null;
        },
        apply: {
          sate(g, t, c) {
            const [card] = g.players[t.seat].guild.splice(c.card, 1);
            g.scrapped.push(card);
            g.gone(t.seat, card.id);
            if (--t.n <= 0 || !g.players[t.seat].guild.length) g.stack.pop();
          },
        },
        auto(g) {
          const i = g.court.findIndex((c) => c.card.kind === "guild" && c.agents.some(Boolean));
          if (i < 0) return;
          g.court[i].agents.forEach((k, owner) => (g.eaten[owner] = (g.eaten[owner] ?? 0) + k));
          g.court[i].agents.fill(0);
          g.scrapped.push(g.remove(i));
        },
      },
    },
  },
  // Guilds Decry Terror
  F619: {
    edict: {
      no: 75,
      says: ["If Diplomatic Fiasco is not in the Court, search the Court deck for it, attach it to the Imperial Council card, and flip the Imperial Council to its In Session side.", "Shuffle the Court deck."],
      does(g) {
        if (g.court.some((c) => c.card.id === "CC13")) return;
        const fiasco = g.courtDeck.findIndex((c) => c.id === "CC13");
        g.convene();
        if (fiasco >= 0) g.attachments.push({ under: g.court.find((c) => c.card.kind === "council")!.card, card: g.courtDeck.splice(fiasco, 1)[0] });
        g.shuffleIn();
      },
    },
  },
  // Use Imperial Foundries
  F703: {
    edict: {
      no: 55,
      says: "The player who has Imperial Officers resolves this.",
      does(g) {
        const seat = g.players.findIndex((p) => g.has(p.seat, "F702"));
        return seat < 0 ? [] : [{ t: "foundries", seat, used: [] }];
      },
    },
    tasks: {
      foundries: {
        says: "For each Loyal starport, you may replace 1 Loyal ship in its system with 1 Imperial ship.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          if (g.imperial)
            for (let s = 0; s < g.fresh.length; s++) {
              const ports = g.starports(s, t.seat);
              if (ports <= t.used.filter((x) => x === s).length) continue;
              if (g.loose(s, t.seat) > 0) out.push({ kind: "foundry", system: s, piece: "fresh" });
              if (g.damaged[s][t.seat]) out.push({ kind: "foundry", system: s, piece: "damaged" });
            }
          return out.length > 1 ? out : null;
        },
        apply: {
          foundry(g, t, c) {
            requisition(g, t.seat, c);
            t.used.push(c.system);
            g.placed(1, t.seat);
          },
        },
      },
    },
    // Requisition Ships
    kit: {
      edict: {
        no: 55,
        says: ["The player with Imperial Officers resolves this.", "If you're winning a declared ambition, you may replace a ship of each Regent at one of their starports with an Imperial ship."],
        does(g) {
          const seat = g.players.findIndex((p) => g.has(p.seat, "F702"));
          if (seat < 0 || !g.winning(seat)) return [];
          const regents = g.order().filter((s) => g.regent[s] && g.requisitions(s).length);
          if (g.imperial && g.imperial < regents.length) return [{ t: "short", seat: g.initiative, among: regents, picked: [] }];
          return [{ t: "ships", seat, regents }];
        },
      },
      tasks: {
        // too few Imperial ships: the player with initiative picks whose starports get one
        short: {
          options: (g, t) => t.among.map((seat): Choice => ({ kind: "anoint", seat })),
          apply: {
            anoint(g, t, c) {
              g.stack.pop();
              const [among, picked] = [t.among.filter((s) => s !== c.seat), [...t.picked, c.seat]];
              if (picked.length < g.imperial) g.stack.push({ ...t, among, picked });
              else g.stack.push({ t: "ships", seat: g.players.findIndex((p) => g.has(p.seat, "F702")), regents: picked });
            },
          },
        },
        // every Regent's ship or none
        ships: {
          says: "you may replace a ship of each Regent at one of their starports with an Imperial ship.",
          options(g, t) {
            const ships = t.regents.length ? g.requisitions(t.regents[0]) : [];
            return ships.length ? [...(t.begun ? [] : [{ kind: "stop" } as const]), ...ships] : null;
          },
          apply: {
            foundry(g, t, c) {
              requisition(g, t.regents[0], c);
              t.begun = true;
              t.regents = t.regents.slice(1).filter((o) => g.requisitions(o).length);
              if (!t.regents.length) g.stack.pop();
              g.placed(1, t.seat);
            },
            stop: (g) => g.stack.pop(),
          },
        },
      },
    },
  },
  // Set Doctrine
  F821: {
    edict: {
      no: 90,
      says: "The player who holds The Young Light or The Prophet may change the Doctrine to Zeal or Wisdom, flipping the Doctrine card tucked into the card play area on the map.",
      // until Set Lay Doctrine replaces it
      if: (g) => !!g.doctrine && !g.laws.includes("F827"),
      does(g) {
        const seat = g.players.findIndex((p) => g.has(p.seat, "F816") || g.has(p.seat, "F825"));
        return seat < 0 ? [] : [{ t: "doctrine", seat }];
      },
    },
    tasks: { doctrine: { says: "The player who holds The Young Light or The Prophet may change the Doctrine to Zeal or Wisdom, flipping the Doctrine card tucked into the card play area on the map.", ...DOCTRINE } },
  },
  // Set Lay Doctrine
  F827: {
    edict: {
      no: 90,
      says: [
        "Players reveal their Faithful action cards.",
        "The player who reveals the highest initiative number may change the Doctrine to Zeal or Wisdom, flipping the Doctrine card tucked into the card play area on the map.",
      ],
      if: (g) => !!g.doctrine && g.laws.includes("F827"),
      does(g) {
        const top = (seat: number) => Math.max(0, ...g.players[seat].hand.filter((c) => c.faithful).map((c) => c.number));
        const lay = g.players.reduce((best, p, seat) => (top(seat) > top(best) ? seat : best), 0);
        return top(lay) ? [{ t: "doctrine", seat: lay }] : [];
      },
    },
    tasks: { doctrine: { says: "The player who reveals the highest initiative number may change the Doctrine to Zeal or Wisdom, flipping the Doctrine card tucked into the card play area on the map.", ...DOCTRINE } },
  },
  // Rebuke of the Empaths
  F1412: {
    edict: {
      no: 60,
      step: true,
      says: "If Empath is declared, each player discards all resources matching their Outrage types, and each player with no Psionic Outrage gains 1 Psionic.",
      does(g) {
        if (!g.markers.some((m) => m.box === "empath")) return;
        for (const p of g.players) for (const r of new Set(p.outrage)) g.strip(p.seat, r);
        const to = g.order().filter((seat) => !g.players[seat].outrage.includes("psionic"));
        if (to.length > g.supply.psionic) return [{ t: "rebuke", seat: g.initiative, to }];
        for (const seat of to) g.gain(seat, "psionic");
      },
    },
    tasks: {
      // too few Psionic: the player with initiative picks who gains one
      rebuke: {
        says: "each player with no Psionic Outrage gains 1 Psionic.",
        options: (g, t) => (g.supply.psionic && t.to.length ? t.to.map((to): Choice => ({ kind: "rebuke", to })) : null),
        apply: {
          rebuke(g, t, c) {
            t.to = t.to.filter((seat) => seat !== c.to);
            g.gain(c.to, "psionic");
          },
        },
      },
    },
  },
  // Empire Balks at Peace
  F1509: {
    edict: {
      no: 34,
      says: "If the Imperial Policy is War and the Peacekeeper is an Outlaw, the First Regent may flip 1 Ceasefire token to War in a cluster where the Empire controls at least 2 systems.",
      does: (g) => (g.first !== null && g.govern[0] === "war" && g.role("Peacekeeper") >= 0 && !g.regent[g.role("Peacekeeper")] ? [{ t: "balk", seat: g.first }] : []),
    },
    tasks: {
      balk: {
        says: "the First Regent may flip 1 Ceasefire token to War in a cluster where the Empire controls at least 2 systems.",
        options(g) {
          const out: Choice[] = [{ kind: "stop" }];
          g.peace.forEach((at, c) => at && [0, 1, 2, 3].filter((k) => g.fresh[4 * c + k][g.E]).length >= 2 && out.push({ kind: "balk", cluster: c }));
          return out.length > 1 ? out : null;
        },
        apply: {
          balk(g, t, c) {
            g.stack.pop();
            g.peace[c.cluster] = false;
          },
        },
      },
    },
  },
  // Peace Dividends
  F1510: {
    edict: {
      no: 35,
      step: true,
      says: ["Players gain 2 Power for each system they control in clusters at Peace.", "The First Regent controls Empire- controlled systems but only gains Power for them if the Imperial Policy is Peace."],
      does: dividends,
    },
    kit: {
      edict: {
        no: 35,
        step: true,
        says: [
          "Players gain 2 Power for each system they control in clusters at Peace.",
          "The First Regent controls Empire-controlled systems but only gains Power for them if the Imperial Policy is Peace.",
          "Then, the Peacekeeper places 1 ship in the gate system of each cluster at Peace.",
        ],
        does(g) {
          dividends(g);
          const keeper = g.role("Peacekeeper");
          const gates = g.peace.flatMap((on, c) => (on ? (g.spot(4 * c) ?? []) : []));
          if (keeper < 0) return;
          if (gates.length > g.players[keeper].ships) return [{ t: "dividends", seat: keeper, gates }];
          for (const s of gates) g.place(keeper, s, 1);
        },
      },
      tasks: {
        // too few ships: the Peacekeeper picks the gates
        dividends: {
          says: "Then, the Peacekeeper places 1 ship in the gate system of each cluster at Peace.",
          options: (g, t) => (t.gates.length && g.players[t.seat].ships ? [...new Set(t.gates)].map((system): Choice => ({ kind: "parade", system })) : null),
          apply: {
            parade(g, t, c) {
              g.stack.pop();
              g.stack.push({ ...t, gates: t.gates.toSpliced(t.gates.indexOf(c.system), 1) });
              g.place(t.seat, c.system, 1);
            },
          },
        },
      },
    },
  },
  // Lords Gain Power
  F1619: {
    edict: {
      no: 80,
      says: "Resolve this for each Fief, starting with Cluster 1 and going clockwise:",
      does: (g) => g.seats.flatMap((x, c): Task[] => (x ? [{ t: "lords", cluster: c }] : [])),
    },
    tasks: {
      lords: {
        says: "The Fief's Lord gains 3 Power.",
        auto(g, t) {
          const lord = g.lord(t.cluster);
          if (lord === null) return;
          g.players[lord].power += 3;
          const x = g.courts.find((x) => x.fief === t.cluster);
          if (x && g.court.some((c) => c.card === x.card)) g.stack.push({ t: "fealty", seat: lord, card: x.card });
        },
      },
      fealty: {
        says: "Then, if the Fief's Court token is on a card in the Court, the Fief's Lord may influence or secure that card.",
        options(g, t) {
          const card = g.court.findIndex((c) => c.card === t.card);
          if (card < 0) return null;
          const out: Choice[] = [];
          if (g.court[card].agents[t.seat] && g.leads(t.seat, card)) out.push({ kind: "secure", card });
          if (g.players[t.seat].agents) out.push({ kind: "influence", card });
          return out.length ? [...out, { kind: "stop" }] : null;
        },
        apply: {
          influence(g, t, c) {
            g.stack.pop();
            g.annex(t.seat, c.card);
            g.players[t.seat].agents--;
            g.court[c.card].agents[t.seat]++;
          },
          secure(g, t, c) {
            g.stack.pop();
            g.secure(t.seat, c.card, "captives");
          },
        },
      },
    },
  },
  // Reach Rejects Overlord
  F1703: {
    edict: {
      no: 65,
      says: "The Overlord loses Power based on their number of Outrage:",
      does(g) {
        const overlord = g.players[g.role("Overlord")];
        if (overlord) overlord.power -= [0, 1, 3, 6, 8, 10][overlord.outrage.length];
      },
    },
  },
  // Captive Release
  F1805: {
    edict: {
      no: 85,
      says: "In turn order, each player with more Power than the Survivalist does this:",
      does(g) {
        const survivalist = g.role("Survivalist");
        if (survivalist < 0) return;
        return g
          .order()
          .filter((s) => g.players[s].power > g.players[survivalist].power)
          .map((seat): Task => ({ t: "release", seat }));
      },
    },
    tasks: {
      // the `ransom` task then asks the Survivalist
      release: {
        says: "If the Survivalist has any Captives that are Loyal to you, you may choose a Bunker that you control.",
        options(g, t) {
          if (!g.jailed(g.role("Survivalist")).some((x) => x.owner === t.seat)) return null;
          const out: Choice[] = [{ kind: "stop" }];
          for (const system of g.bunkers) if (g.holds(system, t.seat)) out.push({ kind: "release", system });
          return out.length > 1 ? out : null;
        },
        apply: {
          release(g, t, c) {
            g.stack.pop();
            g.stack.push({ t: "ransom", seat: g.role("Survivalist"), rival: t.seat, system: c.system });
          },
        },
      },
    },
  },
  // Rebuke of the Keepers
  F1903: {
    edict: {
      no: 70,
      says: [
        "If Keeper is declared and the Redeemer is not winning it, the Redeemer loses Power equal to Keeper's first place.",
        "If Keeper is not declared, the player with the most Relics may declare Keeper.",
        "The Redeemer can't declare it. On a tie, skip this.",
      ],
      does(g) {
        const redeemer = g.role("Redeemer");
        if (redeemer < 0) return;
        if (g.places("keeper")[redeemer] !== 1) g.players[redeemer].power -= g.markers.filter((m) => m.box === "keeper").reduce((x, m) => x + m.first, 0);
        if (g.markers.some((m) => m.box === "keeper")) return;
        const relics = g.players.map((_, seat) => g.owned(seat, "relic"));
        const top = Math.max(...relics);
        const most = relics.flatMap((k, s) => (k === top ? [s] : []));
        return top && most.length === 1 && most[0] !== redeemer ? [{ t: "declare", seat: most[0], ambitions: ["keeper"] }] : [];
      },
    },
  },
  // Vow of Fairness
  F2402: {
    raided: {
      says: ["Your Trophies and Captives can be stolen.", "Their raid cost is key each."],
      offers(g, seat, keys, guarded, out) {
        if (keys < 1) return;
        for (const { owner, k } of g.taken(seat)) out.push({ kind: "fairness", from: seat, what: "trophy", owner, k });
        for (const { owner, k } of g.jailed(seat)) out.push({ kind: "fairness", from: seat, what: "captive", owner, k });
        // Material and Fuel in Captives are Captives (F2002 FAQ), and still resources to Sworn Guardians (judge 210)
        for (const k of new Set([...g.thaws(seat), ...g.frozen(seat)])) if (captive(k) && !guarded) out.push({ kind: "fairness", from: seat, what: "resource", owner: seat, k });
      },
    },
  },
  // The Arbiter
  F2403: {
    scoring: {
      says: "At the start of scoring, you may give resources to Rivals up to their number of empty resource slots, and give them any of your Trophies and Captives.",
      starts: (g, seat) => ({ t: "arbiter", seat, room: g.players.map((q, o) => (o === seat ? 0 : g.empty(q))) }),
    },
    tasks: {
      arbiter: {
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          // only resources count against the Rival's empty slots
          g.players.forEach((_, to) => {
            if (to === t.seat) return;
            for (const { owner, k } of g.taken(t.seat)) out.push({ kind: "bestow", to, what: "trophy", owner, k });
            for (const { owner, k } of g.jailed(t.seat)) out.push({ kind: "bestow", to, what: "captive", owner, k });
            // Material and Fuel in Captives go as Captives (F2002 FAQ)
            for (const [k, r] of g.givable(t.seat)) if (captive(k) || t.room[to] || g.stows(to, r)) out.push({ kind: "bestow", to, what: "resource", owner: t.seat, k });
          });
          return out.length > 1 ? out : null;
        },
        apply: {
          bestow(g, t, c) {
            if (c.what !== "resource") return g.hand(t.seat, c.to, c.what, c.owner, c.k);
            const r = g.vacate(t.seat, c.k);
            if (captive(c.k)) return g.jail(c.to, r);
            if (!g.stows(c.to, r)) t.room = t.room.map((k, o) => (o === c.to ? k - 1 : k));
            return g.hold(c.to, r);
          },
        },
      },
    },
  },
  // Judge Sets Agenda
  F2405: {
    edict: {
      no: 15,
      says: ["The Judge may declare any ambition, placing any unplaced ambition marker.", "Then, return the Judge's Chosen card to the Judge."],
      does: (g) =>
        g.role("Judge") < 0
          ? []
          : [
              { t: "agenda", seat: g.role("Judge") },
              { t: "anoint", seat: g.role("Judge") },
            ],
    },
    tasks: {
      agenda: {
        says: ["The Judge may declare any ambition, placing any unplaced ambition marker.", "If they do, they lose Power for second place on the declared ambition marker."],
        options(g) {
          const out: Choice[] = [{ kind: "stop" }];
          g.markers.forEach((m, marker) => {
            if (!m.box) for (const ambition of AMBITIONS) out.push({ kind: "agenda", ambition, marker });
          });
          return out.length > 1 ? out : null;
        },
        apply: {
          agenda(g, t, c) {
            g.stack.pop();
            const declared = g.declared;
            g.players[t.seat].power -= g.markers[c.marker].second;
            g.declare(t.seat, c.ambition, c.marker);
            g.declared = declared;
          },
        },
      },
      anoint: {
        says: "The Judge must give it to any Rival.",
        options: (g, t) => g.players.flatMap((_, seat): Choice[] => (seat === t.seat ? [] : [{ kind: "anoint", seat }])),
        apply: {
          anoint(g, t, c) {
            g.stack.pop();
            g.chosen = c.seat;
          },
        },
      },
    },
  },
  // Sower of Division
  F625: {
    initiative: { says: SOWS, surpassed: (g, seat) => (g.players[seat].agents ? { t: "sow", seat } : undefined) },
    tasks: {
      sow: {
        says: SOWS,
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          g.players.forEach((q, rival) => rival !== t.seat && RESOURCES.forEach((resource) => !q.outrage.includes(resource) && out.push({ kind: "sow", rival, resource })));
          return out;
        },
        apply: {
          sow(g, t, c) {
            g.stack.pop();
            g.sow(t.seat, c.rival, c.resource);
          },
        },
      },
    },
  },
  // Breaking the Faith
  F831: {
    harms: {
      says: "When a Rival of the Believer destroys a Loyal city of the Believer, the destroying player may remove 1 Ideal token from an undeclared ambition.",
      city: (g, seat, owner) => seat !== owner && g.role("Believer") === owner && g.stack.push({ t: "apostasy", seat }),
    },
    tasks: {
      apostasy: {
        says: "the destroying player may remove 1 Ideal token from an undeclared ambition.",
        options(g) {
          const open = BOXES.filter((a) => g.ideal(a) && !g.markers.some((m) => m.box === a));
          return open.length ? [{ kind: "stop" }, ...open.map((ambition): Choice => ({ kind: "apostasy", ambition }))] : null;
        },
        apply: {
          apostasy(g, t, c) {
            g.stack.pop();
            g.ideals[BOXES.indexOf(c.ambition)] = null;
          },
        },
      },
    },
  },
  // Feudal Courts
  F1618: {
    influenced: {
      says: FEUDAL,
      asks(g, seat, i) {
        const { card, agents } = g.court[i];
        return card.kind !== "council" && !agents.some(Boolean) && g.tokens(seat).length ? { t: "court", seat, card } : undefined;
      },
    },
    tasks: {
      court: {
        says: FEUDAL,
        options: (g, t) => (g.court.some((x) => x.card === t.card) ? [{ kind: "stop" }, ...g.tokens(t.seat).map((fief): Choice => ({ kind: "court", fief }))] : null),
        apply: {
          court(g, t, c) {
            g.stack.pop();
            g.courts.push({ card: t.card, fief: c.fief });
          },
        },
      },
    },
  },
};
