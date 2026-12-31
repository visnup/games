// The Court cards of the base game and the campaign, as the campaign plays them.
import { AMBITIONS } from "../cards.ts";
import { cluster, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { BASE_RULES, WARDENS } from "./base.ts";
import { AGENTS, LOOMS } from "./fates.ts";
import type { Campaign } from "../campaign.ts";
import type { Govern } from "../fates.ts";
import { AGENT, type Choice, SHIP, type Task } from "../game.ts";
import { BURY, type Crisis, DISCARD, type Rule, type Tasks } from "./rule.ts";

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

const BLIGHT_LOOMS: Rule = {
  crisis: [MENDS, looms("Place 1 damaged Blight at each planet of the rolled symbol with no Blight."), BURY],
  secured: [{ says: "You may destroy all damaged Blight in a cluster with Loyal pieces.", does: (g, seat) => g.stack.push({ t: "looms", seat }) }, BURY],
  tasks: { looms: { says: "You may destroy all damaged Blight in a cluster with Loyal pieces.", ...LOOMS } },
};

/** The seat named replaces one of its Loyal cities with a Free city. */
const ANTHEM: Tasks["anthem"] = {
  options(g, t) {
    const out: Choice[] = [];
    g.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.owner === t.seat && b.kind === "city" && out.push({ kind: "liberate", system, slot })));
    return out.length ? out : null;
  },
  apply: {
    liberate(g, t, c) {
      g.stack.pop();
      g.convert(c.system, c.slot, g.F);
      g.freed(t.seat);
    },
  },
};

/** The cities `t.seat` controls and may make Free: any but a Free one. */
const frees: NonNullable<Tasks["song"]>["options"] = (g, t) => {
  const out: Choice[] = [{ kind: "stop" }];
  for (let s = 0; s < g.fresh.length; s++) if (g.controls(s, t.seat)) g.buildings[s].forEach((b, slot) => b?.kind === "city" && b.owner < g.n && out.push({ kind: "liberate", system: s, slot }));
  return out.length > 1 ? out : null;
};
/** Free States Revolt's When Secured, on either card that has it. */
export const REVOLT: Tasks["song"] = {
  says: "You may replace any city you control with a Free city to gain any number of matching resources.",
  options: frees,
  apply: {
    liberate(g, { seat }, c) {
      g.stack.pop();
      g.convert(c.system, c.slot, g.F);
      g.freed(seat);
      for (const r of TYPE[c.system] ? [TYPE[c.system]!] : g.gateTypes(c.system)) g.stack.push({ t: "revolt", seat, r, left: g.supply[r] });
    },
  },
};
/** Free States Revolt's gains, one at a time, of each type the freed city's planet has. */
export const MATCHING: Tasks["revolt"] = {
  says: "gain any number of matching resources.",
  options: (g, t) => (g.supply[t.r] && t.left ? [{ kind: "stop" }, { kind: "gain", resource: t.r }] : null),
  apply: {
    gain(g, t, c) {
      t.left--;
      g.gain(t.seat, c.resource);
    },
  },
};
/** Guild Envoys: the Guild cards with no agents that `gone` picks are buried, and the Court refills. */
const envoys = (g: Campaign, gone: (idle: number[]) => number[]) => {
  for (const i of gone(g.court.flatMap((c, i) => (c.card.kind === "guild" && !c.agents.some(Boolean) ? [i] : [])))) {
    g.bury(g.court.splice(i, 1)[0].card);
    g.refill(i);
  }
  while (g.court.length < (g.n === 2 ? 4 : 5) && g.courtDeck.length) g.refill(g.court.length);
};
/** A Govern the Imperial Reach card. The one on top resolves. */
const govern = (policy: Govern, word: string): Rule => ({
  edict: {
    no: 3,
    says: `The First Regent must either enforce this Policy or change to a new Policy ${word}.`,
    if: (g) => g.first !== null && g.govern[0] === policy,
    does(g) {
      // Campaign Kit One's Steward: resolving Govern as First Regent advances by the Chapter
      if (g.kit && g.era === 1 && g.role("Steward") === g.first!) g.advance(g.first!, g.chapter);
      return [{ t: "govern", seat: g.first! }];
    },
  },
});

export const COURT_RULES: Record<string, Rule> = {
  // Guild Envoys Depart
  AID02: {
    edict: { no: 0, says: "Bury all Guild cards in the Court with no agents on them, then refill the Court.", if: (g) => g.n === 2, does: () => [{ t: "envoys" }] },
    tasks: { envoys: { says: "Bury all Guild cards in the Court with no agents on them, then refill the Court.", auto: (g) => envoys(g, (idle) => idle) } },
    // Guild Envoys Convene
    kit: {
      edict: {
        no: 0,
        says: "In turn order, each player who holds more Guild cards than agents in their supply must discard one.",
        if: () => true,
        does: (g) => [{ t: "envoys" }, ...g.order().map((seat): Task => ({ t: "fiasco", seat, once: true }))],
      },
      tasks: {
        envoys: {
          says: ["Bury Guild cards in the Court with no agents based on the roll.", "Bury leftmost.", "Bury rightmost.", "Bury all."],
          auto: (g) => envoys(g, (idle) => (g.rolled.symbol === 2 ? idle : g.rolled.symbol === 3 ? idle.slice(0, 1) : idle.slice(-1))),
        },
      },
    },
  },
  AID03: { ...govern("war", "Card"), kit: govern("war", "card") },
  AID04: { ...govern("peace", "Card"), kit: govern("peace", "card") },
  AID05: { ...govern("escalation", "Card"), kit: govern("escalation", "card") },
  // Prison Wardens: a Captive ship counts too
  BC12: {
    ...BASE_RULES.BC12,
    tasks: {
      captives: {
        says: WARDENS.says,
        options(g, t) {
          const out = WARDENS.options!(g, t) ?? [{ kind: "stop" }];
          g.hosts[t.seat]?.forEach((k, owner) => {
            if (!k) return;
            for (const resource of t.as === "execute" ? [null] : [null, ...RESOURCES.filter((r) => g.supply[r])]) out.push({ kind: "captive", owner, resource, ship: true });
          });
          return out.length > 1 ? out : null;
        },
        apply: {
          captive(g, t, c) {
            if (!c.ship) return WARDENS.apply!.captive!(g, t, c);
            g.parole(t.seat, c.owner, SHIP);
            if (t.as === "execute") return g.mount(t.seat, c.owner, SHIP);
            g.restore(c.owner, SHIP);
            if (c.resource) g.gain(t.seat, c.resource);
          },
        },
      },
    },
  },
  // Mass Uprising
  BC26: {
    ...BASE_RULES.BC26,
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
  },
  // Outrage Spreads
  BC28: {
    ...BASE_RULES.BC28,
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
  },
  // Call to Action
  BC31: {
    ...BASE_RULES.BC31,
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
    tasks: { agents: { says: "You may move any Loyal agents from here to other Court cards (even the Council).", ...AGENTS } },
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
    tasks: {
      // Campaign Kit One's Envoys Depart asks each player `once`
      fiasco: {
        says: "In turn order, each player with more Guild cards than agents in their supply must discard Guild cards until their Guild cards equal their agents.",
        options(g, t) {
          const p = g.players[t.seat];
          if (p.guild.length <= p.agents) return null;
          const out: Choice[] = [];
          p.guild.forEach((c, card) => c.keys !== 0 && c.spy === undefined && out.push({ kind: "drop", card }));
          return out.length ? out : null;
        },
        apply: {
          drop(g, t, c) {
            if (t.once) g.stack.pop();
            g.drop(t.seat, g.players[t.seat].guild[c.card].id);
          },
        },
      },
    },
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
      tasks: {
        forfeit: {
          says: "In turn order, each player must return 1 Favor.",
          options: (g, t) => g.favors[t.seat].flatMap((k, seat): Choice[] => (k ? [{ kind: "anoint", seat }] : [])),
          apply: {
            anoint(g, t, c) {
              g.stack.pop();
              g.favors[t.seat][c.seat]--;
              g.restore(c.seat, AGENT);
            },
          },
        },
        // a Rival of `rivals` at a time
        poach: {
          says: "Take 1 agent of each Rival as a Favor from their supply or a card in the Court.",
          options(g, t) {
            const r = t.rivals[0];
            const out: Choice[] = g.players[r].agents ? [{ kind: "anoint", seat: r }] : [];
            g.court.forEach((c, card) => c.agents[r] && out.push({ kind: "place", card }));
            return out.length ? out : null;
          },
          apply: {
            anoint(g, t, c) {
              t.rivals.shift();
              if (!t.rivals.length) g.stack.pop();
              g.players[c.seat].agents--;
              g.favors[t.seat][c.seat]++;
            },
            place(g, t, c) {
              const r = t.rivals.shift()!;
              if (!t.rivals.length) g.stack.pop();
              g.court[c.card].agents[r]--;
              g.favors[t.seat][r]++;
            },
          },
          // a Rival with no agent to take
          auto(g, t) {
            t.rivals.shift();
            if (t.rivals.length) g.stack.push(t);
          },
        },
      },
    },
  },
  // Song of Freedom
  CC14: {
    crisis: [{ says: "The player with the most Power must replace a Loyal city with a Free city.", does: (g) => g.stack.push({ t: "anthem", seat: g.ahead()[0] }) }],
    secured: [
      { says: "You may replace any Loyal or Rival city you control with a Free city. If you do, you may seize the initiative.", does: (g, seat) => g.stack.push({ t: "song", seat }) },
      { says: "Shuffle this card into the Court deck.", goes: "shuffle" },
    ],
    tasks: {
      anthem: { says: "The player with the most Power must replace a Loyal city with a Free city.", ...ANTHEM },
      song: {
        says: "You may replace any Loyal or Rival city you control with a Free city. If you do, you may seize the initiative.",
        options: frees,
        apply: {
          liberate(g, t, c) {
            g.stack.pop();
            g.convert(c.system, c.slot, g.F);
            g.freed(t.seat);
            g.stack.push({ t: "initiative", seat: t.seat, cause: t.cause });
          },
        },
      },
    },
    // Free States Revolt
    kit: {
      tasks: { anthem: { says: "The First Regent must replace a Loyal city with a Free city.", ...ANTHEM }, song: REVOLT, revolt: MATCHING },
      crisis: [{ says: "The First Regent must replace a Loyal city with a Free city.", does: (g) => g.first !== null && g.stack.push({ t: "anthem", seat: g.first }) }],
      secured: [{ says: "You may replace any city you control with a Free city to gain any number of matching resources.", does: (g, seat) => g.stack.push({ t: "song", seat }) }, BURY],
    },
  },
  // Blight Looms
  CC15: {
    ...BLIGHT_LOOMS,
    kit: {
      crisis: [MENDS, looms("Place 1 damaged Blight at each planet of the rolled symbol with none."), BURY],
      secured: [{ says: "Choose a system. Place 1 fresh ship there for each Blight in its cluster.", does: (g, seat) => g.stack.push({ t: "looms", seat, ships: true }) }, BURY],
      tasks: { looms: { says: "Choose a system. Place 1 fresh ship there for each Blight in its cluster.", ...LOOMS } },
    },
  },
  // the Blight Speaker's Blight Looms, which the Kit doesn't replace
  F1311: BLIGHT_LOOMS,
};
