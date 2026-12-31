// The base game's Court cards. A campaign plays them the same way.
import { AMBITIONS } from "../cards.ts";
import { COURT } from "../court.ts";
import { AGENT, type Choice, CITY, type Game } from "../game.ts";
import { RESOURCES, TYPE } from "../map.ts";
import { DISCARD, play, type Rule, type Tasks } from "./rule.ts";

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

export const BASE_RULES: Record<string, Rule<Game>> = {
  // Mining Interest
  BC02: {
    actions: [
      play({
        says: "Manufacture (Build): Gain 1 Material.",
        as: "build",
        kind: "manufacture",
        offers: (g, seat, out) => g.stocked("material") && out.push({ kind: "manufacture" }),
        does: (g, seat) => g.gain(seat, "material"),
      }),
    ],
  },
  // Shipping Interest
  BC09: {
    actions: [
      play({ says: "Synthesize (Build): Gain 1 Fuel.", as: "build", kind: "synthesize", offers: (g, seat, out) => g.stocked("fuel") && out.push({ kind: "synthesize" }), does: (g, seat) => g.gain(seat, "fuel") }),
    ],
  },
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
