// The base game's Court cards. A campaign plays them the same way.
import { AMBITIONS, type Suit } from "../cards.ts";
import { COURT } from "../court.ts";
import { AGENT, type Choice, CITY, type Game, RAID, without } from "../game.ts";
import { isGate, type Resource, RESOURCES, TYPE } from "../map.ts";
import { DISCARD, play, type Prelude, type Rule, type Tasks } from "./rule.ts";

/** Prison Wardens' Captives, one at a time: Pressgang returns one for a resource, and Execute moves one to the Trophies. */
export const WARDENS: NonNullable<Tasks<Game>["captives"]> = {
  says: ["Return any number of your Captives to gain any 1 resource for each.", "Move any number of your Captives to your Trophies."],
  options(g, t) {
    const p = g.players[t.seat];
    const out: Choice[] = [{ kind: "stop" }];
    p.captives.forEach((k, owner) => {
      if (!k) return;
      out.push({ kind: "captive", owner, resource: null });
      if (t.as === "pressgang") for (const resource of RESOURCES) if (g.supply[resource]) out.push({ kind: "captive", owner, resource });
    });
    if (t.as === "pressgang")
      for (const crate of new Set(g.trove?.crates?.[t.seat]))
        for (const resource of [null, ...RESOURCES]) if (!resource || g.supply[resource] || resource === crate) out.push({ kind: "captive", owner: t.seat, resource, crate });
    return out.length > 1 ? out : null;
  },
  apply: {
    captive(g, { seat, as }, c) {
      if (c.crate) {
        g.uncrate(seat, c.crate);
        g.expend(c.crate);
        if (c.resource) g.gain(seat, c.resource);
        return;
      }
      if (as === "pressgang") {
        g.release(seat, c.owner);
        if (c.resource) g.gain(seat, c.resource);
      } else {
        g.parole(seat, c.owner, AGENT);
        g.mount(seat, c.owner, AGENT);
      }
    },
  },
};

/** A Rival `seat` could steal from. */
const marks = (g: Game, seat: number, r?: Resource) => g.players.some((q) => q.seat !== seat && !g.guarded(q.seat) && (r ? g.stealable(q.seat, r) : RESOURCES.some((x) => g.stealable(q.seat, x))));
/** An Interest's Prelude, which gains `r`. */
const interest = (r: Resource, says: string): Prelude<Game> => ({
  says,
  offers(g, seat, { id }, i, out) {
    for (let count = 1; count <= g.capacity(seat, r); count++) out.push({ kind: "prelude", card: id, count });
  },
  does(g, seat, c) {
    g.drop(seat, c.card);
    g.interest(seat, r, c.count!);
  },
});
/** A Cartel's Prelude, which steals an `r`. */
export const cartel = (r: Resource, says: string): Prelude<Game> => ({
  says,
  offers: (g, seat, { id }, i, out) => marks(g, seat, r) && g.robs(seat, i, r) && out.push({ kind: "prelude", card: id }),
  does(g, seat, c) {
    g.drop(seat, c.card);
    g.stack.push({ t: "rob", seat, what: r, n: 1, optional: false });
  },
});
const UNIONS: Record<string, Suit> = { BC04: "administration", BC05: "construction", BC10: "mobilization", BC11: "aggression" };
/** A Union, which waits beside a played card of its suit. */
const union = (says: string): Rule<Game> => ({
  prelude: {
    says,
    offers: (g, seat, { id }, i, out) =>
      g.played.forEach((x, target) => x.up && !x.card.event && x.card.suit === UNIONS[id] && !g.unions.some((u) => u.target === target && UNIONS[u.card.id]) && out.push({ kind: "prelude", card: id, target })),
    does(g, seat, c) {
      const { guild } = g.players[seat];
      g.unions.push({
        seat,
        card: guild.splice(
          guild.findIndex((x) => x.id === c.card),
          1,
        )[0],
        target: c.target!,
      });
    },
  },
});
/** Nine Weapon cards' Prelude. */
export const MUSTER: Prelude<Game> = {
  says: "You may discard this to place 3 ships in a system you control.",
  offers(g, seat, { id }, i, out) {
    if (g.players[seat].ships) for (let s = 0; s < g.buildings.length; s++) if (g.controls(s, seat)) out.push({ kind: "prelude", card: id, system: s });
  },
  does(g, seat, c) {
    g.drop(seat, c.card);
    g.place(seat, c.system!, 3);
  },
};

/** A Loyal Guild card. */
const loyal = (as: Resource, name: string, its = "its"): Rule<Game> => ({
  provoked: { says: "If you Provoke Outrage, keep this card.", stays: true },
  spends: { says: [`You may spend any resources as ${name}.`, `You ignore Outrage when spending ${name} for ${its} Prelude action.`], as },
});

export const BASE_RULES: Record<string, Rule<Game>> = {
  // Loyal Engineers, Pilots, Empaths, and Keepers
  BC01: loyal("material", "Material"),
  BC07: loyal("fuel", "Fuel"),
  BC19: loyal("psionic", "Psionic"),
  BC21: loyal("relic", "Relics", "their"),
  // Galactic Bards
  BC25: {
    overture: { says: "When you Surpass or Pivot, before taking any actions, you may declare the ambition on your played card if an ambition has not been declared yet this round.", modes: ["surpass", "pivot"] },
  },
  // Sworn Guardians
  BC22: {
    guards: { says: "Rivals cannot steal your resources and other Guild cards.", all: true },
    stolen: { says: "If this card is stolen, bury it.", goes: "bury" },
  },
  // Mining Interest
  BC02: {
    actions: [
      play({
        says: "Manufacture (Build): Gain 1 Material.",
        as: "build",
        kind: "manufacture",
        offers: (g, seat, out, pip) => g.stocked("material", pip) && out.push({ kind: "manufacture" }),
        does: (g, seat) => g.gain(seat, "material"),
      }),
    ],
    prelude: interest("material", "You may discard this to gain Material up to your number of empty resource slots. If the Material supply empties, steal the Material instead."),
  },
  // Material Cartel
  BC03: { supply: { says: "You keep the Material supply on here.", of: "material" }, prelude: cartel("material", "You may discard this to steal 1 Material.") },
  // Admin Union and Construction Union
  BC04: union("You may place this card next to a face-up played Administration card."),
  BC05: union("You may place this card next to a face-up played Construction card."),
  // Fuel Cartel
  BC06: { supply: { says: "You keep the Fuel supply on here.", of: "fuel" }, prelude: cartel("fuel", "You may discard this to steal 1 Fuel.") },
  // Gatekeepers
  BC08: {
    battle: { says: "When you battle in a gate, you may collect 2 more dice.", more: (g, seat, s) => (isGate(s) ? 2 : 0) },
    prelude: {
      says: "You may discard this to place 1 ship in each gate (unless out of play).",
      offers: (g, seat, { id }, i, out) => g.players[seat].ships && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        const gates: number[] = [];
        for (let s = 0; s < g.buildings.length; s += 4) gates.push(...[g.spot(s) ?? []].flat());
        g.land(seat, gates);
      },
    },
  },
  // Shipping Interest
  BC09: {
    actions: [
      play({
        says: "Synthesize (Build): Gain 1 Fuel.",
        as: "build",
        kind: "synthesize",
        offers: (g, seat, out, pip) => g.stocked("fuel", pip) && out.push({ kind: "synthesize" }),
        does: (g, seat) => g.gain(seat, "fuel"),
      }),
    ],
    prelude: interest("fuel", "You may discard this to gain Fuel up to your number of empty resource slots. If the Fuel supply empties, steal the Fuel instead."),
  },
  // Spacing Union and Arms Union
  BC10: union("You may place this card next to a face-up played Mobilization card."),
  BC11: union("You may place this card next to a face-up played Aggression card."),
  // Prison Wardens
  BC12: {
    actions: [
      play({
        says: "Pressgang (Build): Return any number of your Captives to gain any 1 resource for each.",
        as: "build",
        kind: "pressgang",
        offers: (g, seat, out) => (g.jails(seat) || g.trove?.crates?.[seat].length) && out.push({ kind: "pressgang" }),
        does: (g, seat) => g.stack.push({ t: "captives", seat, as: "pressgang" }),
      }),
      play({
        says: "Execute (Influence): Move any number of your Captives to your Trophies.",
        as: "influence",
        kind: "execute",
        offers: (g, seat, out) => g.jails(seat) && out.push({ kind: "execute" }),
        does: (g, seat) => g.stack.push({ t: "captives", seat, as: "execute" }),
      }),
    ],
    tasks: { captives: WARDENS },
    prelude: MUSTER,
  },
  // Skirmishers
  BC13: {
    rerolls: {
      says: "After you roll in battle, you may reroll a number of skirmish dice up to your total Weapon icons from resources and cards.",
      of: "skirmish",
      max: (g, seat) => (g.battle!.cadre ? 0 : g.weapons(g.players[seat])),
    },
    prelude: MUSTER,
  },
  // Court Enforcers
  BC14: {
    actions: [
      play({
        says: "Abduct (Battle): Capture all Rival agents from a card in the Court that has fewer Rival agents than your total Weapon icons from resources and cards.",
        as: "battle",
        kind: "abduct",
        offers(g, seat, out) {
          const weapons = g.weapons(g.players[seat]);
          g.court.forEach(({ agents }, card) => {
            const rivals = agents.reduce((x, k, o) => x + (o === seat ? 0 : k), 0);
            if (rivals && rivals < weapons) out.push({ kind: "abduct", card });
          });
        },
        does(g, seat, c) {
          const { agents } = g.court[c.card];
          agents.forEach((k, o) => {
            if (o === seat || g.shielded(seat, c.card, o)) return;
            agents[o] = 0;
            if (k) g.log?.(`${seat} captures ${k > 1 ? `${k} agents` : "an agent"} of ${o}`);
            g.imprison(seat, o, k);
          });
        },
      }),
    ],
    prelude: MUSTER,
  },
  // Loyal Marines
  BC15: { ...loyal("weapon", "Weapons", "their"), prelude: MUSTER },
  // Lattice Spies
  BC16: {
    prelude: {
      says: "Before any other actions, you may discard this to seize the initiative.",
      offers: (g, seat, { id }, i, out) => !g.turn!.preludes && g.canSeize(seat) && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.seizes(seat);
      },
    },
  },
  // Secret Order
  BC18: { zero: { says: "When you declare Keeper or Empath, do not place the zero marker.", spares: ["keeper", "empath"] } },
  // Farseers
  BC17: {
    declared: {
      says: "When you declare an ambition, look at a Rival’s hand. You may swap 1 card with them.",
      placed: true,
      does: (g, seat) => g.stack.push({ t: "farseers", seat }),
      // ahead of Ambitious's gain, Bold's influence, and Connected's draw. Generous's gift comes first: Farseers may be the gift
      early: (g, seat) => ["gain", "bold", "connected"].includes(g.stack.at(-1)!.t) && g.stack.push({ t: "farseers", seat, early: true }),
    },
    tasks: {
      farseers: {
        says: "When you declare an ambition, look at a Rival’s hand. You may swap 1 card with them.",
        options(g, t) {
          const p = g.players[t.seat];
          const { of } = t;
          // the Feastbringer gave it away to declare
          if (!g.has(p.seat, "BC17")) return null;
          if (of !== undefined) return [{ kind: "stop" }, ...g.distinct(p.hand).flatMap((give) => g.distinct(g.players[of].hand).map((take): Choice => ({ kind: "swap", seat: of, give, take })))];
          const rivals = g.players.filter((q) => q.seat !== t.seat && q.hand.length);
          return rivals.length ? [...(t.early ? [{ kind: "stop" } as const] : []), ...rivals.map((q): Choice => ({ kind: "look", of: q.seat }))] : null;
        },
        apply: {
          look(g, t, c) {
            g.stack.pop();
            if (t.early)
              g.stack.splice(
                g.stack.findLastIndex((x) => x.t === "farseers"),
                1,
              );
            g.stack.push({ t: "farseers", seat: t.seat, of: c.of });
          },
          swap(g, t, c) {
            g.stack.pop();
            const [p, o] = [g.players[t.seat], g.players[c.seat]];
            p.hand = [...without(p.hand, c.give), c.take];
            o.hand = [...without(o.hand, c.take), c.give];
          },
        },
      },
    },
    prelude: {
      says: "You may discard this and any number of cards from your hand. Draw the same number of cards (including Farseers) from the bottom of the action discard pile.",
      offers: (g, seat, { id }, i, out) => g.discard.length + g.faceup.length && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.stack.push({ t: "toss", seat, k: 1, tossed: 0 });
      },
    },
  },
  // Silver-Tongues
  BC20: {
    prelude: {
      says: "You may discard this to steal a Guild card or resource.",
      offers: (g, seat, { id }, i, out) => (g.players.some((q) => q.seat !== seat && q.guild.length) || marks(g, seat)) && g.robs(seat, i, "any") && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.stack.push({ t: "rob", seat, what: "any", n: 1, optional: false });
      },
    },
  },
  // Elder Broker
  BC23: {
    actions: [
      play({
        says: "Trade (Tax): Choose a Rival city you control. Swap 1 resource with that Rival—take a resource of that city type from them, and give them a resource they don't have.",
        as: "tax",
        kind: "trade",
        offers(g, seat, out) {
          g.buildings.forEach((bs, s) => {
            if (!g.controls(s, seat)) return;
            bs.forEach((b, slot) => {
              if (b?.kind !== "city" || b.owner === seat || !g.players[b.owner]) return;
              for (const as of TYPE[s] ? [g.planet(s)!] : g.gateTypes(s))
                for (const { r, slot: from } of g.usable(b.owner))
                  if (r === as)
                    for (const { r: give, slot: pay } of g.usable(seat))
                      if (!g.owned(b.owner, give)) out.push({ kind: "trade", system: s, slot, give, ...(TYPE[s] ? {} : { as }), ...(from !== undefined && { from }), ...(pay !== undefined && { pay }) });
            });
          });
        },
        does(g, seat, c) {
          const o = g.buildings[c.system][c.slot]!.owner;
          const r = c.as ?? g.planet(c.system)!;
          g.log?.(`${seat} trades ${c.give} for ${o}'s ${r}`);
          g.withdraw(o, r, c.from);
          g.withdraw(seat, c.give, c.pay);
          g.hold(seat, r);
          g.hold(o, c.give);
        },
      }),
    ],
    prelude: {
      says: "You may discard this to gain 1 Material, 1 Fuel, and 1 Weapon.",
      offers: (g, seat, { id }, i, out) => (g.supply.material || g.supply.fuel || g.supply.weapon) && out.push({ kind: "prelude", card: id }),
      does(g, seat, c) {
        g.drop(seat, c.card);
        g.award(seat, ["material", "fuel", "weapon"]);
      },
    },
  },
  // Relic Fence
  BC24: {
    prelude: {
      says: "Once per turn, you may discard 1 resource to gain 1 Relic.",
      offers(g, seat, { id }, i, out) {
        const p = g.players[seat];
        if (p.guild.findIndex((c) => c.id === id) !== i || g.turn!.fenced >= p.guild.filter((c) => c.id === id).length) return;
        for (const { r, slot = p.slots.indexOf(r) } of g.usable(seat)) out.push({ kind: "prelude", card: id, slot });
        // with no Relic to gain, the player can't rearrange, so which copy goes matters (FAQ on 9.2.1)
        if (!g.supply.relic)
          p.slots.forEach((r, slot) => r && r !== "relic" && p.slots.indexOf(r) < slot && !p.slots.some((x, j) => j < slot && x === r && RAID[j] === RAID[slot]) && out.push({ kind: "prelude", card: id, slot }));
      },
      does(g, seat, c) {
        g.expend(g.vacate(seat, c.slot!));
        g.turn!.fenced++;
        g.gain(seat, "relic");
      },
    },
  },
  // Mass Uprising
  BC26: {
    secured: [{ says: "Choose a cluster on the map. You place 1 ship in each system of that cluster.", does: (g, seat) => g.stack.push({ t: "uprising", seat }) }, DISCARD],
    tasks: {
      uprising: {
        says: "Choose a cluster on the map. You place 1 ship in each system of that cluster.",
        options: (g) => [0, 1, 2, 3, 4, 5].filter((c) => g.spot(c * 4) !== null).map((cluster) => ({ kind: "cluster", cluster })),
        apply: {
          cluster(g, t, c) {
            g.stack.pop();
            const systems = [0, 1, 2, 3].flatMap((k) => g.spot(c.cluster * 4 + k) ?? []);
            g.because(t.cause, () => g.land(t.seat, systems));
          },
        },
      },
    },
  },
  // Populist Demands
  BC27: { secured: [{ says: "You may declare any ambition. (An ambition marker must be Available.)", does: (g, seat) => g.placeable(seat) && g.stack.push({ t: "declare", seat, ambitions: AMBITIONS }) }, DISCARD] },
  // Outrage Spreads
  BC28: {
    secured: [{ says: "You may choose an Outrage type. Each player (even you) must Provoke Outrage of that type.", does: (g, seat) => g.stack.push({ t: "spreads", seat }) }, DISCARD],
    tasks: {
      spreads: {
        says: "You may choose an Outrage type. Each player (even you) must Provoke Outrage of that type.",
        options: () => [{ kind: "stop" }, ...RESOURCES.map((resource): Choice => ({ kind: "outrage", resource }))],
        apply: {
          outrage(g, t, c) {
            g.stack.pop();
            // a simplification: 22.1.2 lets the player taking the turn pick the order, which changes only when Sycophants triggers (RULINGS.md)
            for (const seat of g.order()) g.outrage(seat, c.resource, null);
          },
        },
      },
    },
  },
  // Song of Freedom
  BC29: {
    secured: [
      { says: "You may return any one city you control to its player board. If you do, you may seize the initiative.", does: (g, seat) => g.stack.push({ t: "song", seat }) },
      { says: "Shuffle this card into the Court deck.", goes: "shuffle" },
    ],
    tasks: {
      song: {
        says: "You may return any one city you control to its player board. If you do, you may seize the initiative.",
        options(g, t) {
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < g.systems; s++) if (g.controller(s) === t.seat) g.buildings[s].forEach((b, slot) => b?.kind === "city" && !g.ownerless(b.owner) && out.push({ kind: "liberate", system: s, slot }));
          return out.length > 1 ? out : null;
        },
        apply: {
          liberate(g, t, c) {
            g.stack.pop();
            const b = g.buildings[c.system][c.slot]!;
            g.raze(c.system, c.slot);
            g.restore(b.owner, CITY);
            g.stack.push({ t: "initiative", seat: t.seat, cause: t.cause });
          },
        },
      },
    },
  },
  // Guild Struggle
  BC30: {
    secured: [{ says: "You may steal 1 Guild card from a Rival.", does: (g, seat) => g.stack.push({ t: "struggle" }, { t: "rob", seat, what: "guild", n: 1, optional: true }) }],
    tasks: {
      // after the steal
      struggle: {
        says: ["Shuffle all Guild cards from the Court discard pile into the Court deck.", "Discard Guild Struggle."],
        auto(g) {
          g.shuffleIn(...g.dredge((c) => c.kind === "guild"));
          g.ditch(COURT.find((c) => c.id === "BC30")!);
        },
      },
    },
  },
  // Call to Action
  BC31: {
    secured: [
      { says: "Draw 1 action card from the bottom of the action discard pile.", does: (g, seat) => g.players[seat].hand.push(...g.facedown(1).splice(0, 1)) },
      { says: "Discard Call to Action.", goes: "discard" },
    ],
  },
};
