import { AMBITIONS } from "../cards.ts";
import type { Court } from "../court.ts";
import { type Choice, type Game, pull } from "../game.ts";
import { type Resource, SYSTEMS, TYPE } from "../map.ts";
import { cartel, MUSTER } from "./base.ts";
import { DISCARD, play, type Power, type Prelude, RIOTS, type Rule, STRIKES, type Tasks } from "./rule.ts";

/** War Propaganda's Weapon card, and Violent Rhetoric's, which searches the Court deck by choice. */
export const PROPAGANDA: Tasks<Game>["propaganda"] = {
  options(g, t) {
    const steals = g.options({ t: "rob", seat: t.seat, what: "guild", n: 1, optional: false })?.filter((c) => c.kind === "take" && g.players[c.from].guild[c.card].suit === "weapon") ?? [];
    const pile = (cards: Court[]) => cards.filter((c) => c.suit === "weapon").map((c): Choice => ({ kind: "fetch", card: c.id }));
    const out = [...steals, ...pile(g.courtDiscard)];
    const all = t.search ? [...out, ...pile(g.courtDeck)] : out.length ? out : pile(g.courtDeck);
    return all.length ? all : null;
  },
  apply: {
    take(g, t, c) {
      g.stack.pop();
      g.pinch(t.seat, c.from, c.card);
    },
    fetch(g, t, c) {
      g.stack.pop();
      const from = g.courtDiscard.some((x) => x.id === c.card) ? g.courtDiscard : g.courtDeck;
      const [card] = pull(from, (x) => x.id === c.card);
      g.players[t.seat].guild.push(card);
      g.exempt(card.id);
      g.log?.(`${t.seat} takes ${card.id}`);
      if (from === g.courtDeck) g.shuffleIn();
    },
  },
};

/** Lost Vaults' Court cards, by id. */
/** An Auditor's Prelude, which steals an `r` or a card of its suit. */
const audit = (r: Resource, says: string): Prelude<Game> => ({
  says,
  offers: (g, seat, { id }, i, out) => g.options({ t: "rob", seat, what: r, n: 1, optional: false, cards: true }) && out.push({ kind: "prelude", card: id }),
  does(g, seat, c) {
    g.drop(seat, c.card);
    g.stack.push({ t: "rob", seat, what: r, n: 1, optional: false, cards: true });
  },
});

/** A Smuggler's two actions, for the resource `r`. */
const SLIPS = { says: "When this card is stolen, shuffle it into the Court deck.", goes: "shuffle" } as const;
const smuggler = (id: string, r: Resource, gain: string, recruit: string): Rule<Game> => ({
  stolen: SLIPS,
  actions: [
    play({ says: gain, as: "move", kind: "use", gains: r, offers: (g, seat, out, pip) => g.stocked(r, pip) && out.push({ kind: "use", card: id }) }),
    play({
      says: recruit,
      as: "influence",
      kind: "use",
      offers(g, seat, out) {
        if (g.players[seat].ships) for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && !g.blocked[s] && g.planet(s) === r) out.push({ kind: "use", card: id, system: s });
      },
    }),
  ],
});
/** Shipwrights, once its ships are placed: the repairs, then the builds. */
function mustered(g: Game, seat: number) {
  const ports = g.berths(seat);
  for (const s of ports) g.mend(s, seat);
  const yards = ports.flatMap((s) => Array<number>(g.idle(seat, s, [])).fill(s));
  const { ships } = g.players[seat];
  if (ships && ships < yards.length) g.stack.push({ t: "landing", seat, systems: yards, built: true });
  else for (const s of yards) g.launch(seat, s);
}
/** Taxing all Loyal cities, for the cards that say so. Tax Riots asks first. */
export const LEVY: Tasks<Game>["riots"] = {
  options(g, t) {
    if (t.left) {
      // each tax takes an agent while Tax Riots is in the Court, so a player short of them picks the cities
      if (!t.left.length || !g.taxable(t.seat)) return null;
      const short = g.sitting("tax") === "agent" && g.players[t.seat].agents < t.left.length;
      return t.left.slice(0, short ? undefined : 1).flatMap(([system, slot]): Choice[] => {
        const types = TYPE[system] ? [] : g.gateTypes(system);
        return types.length ? types.map((as): Choice => ({ kind: "tax", system, slot, as })) : [{ kind: "tax", system, slot }];
      });
    }
    return g.dues(t.seat).length ? [{ kind: "stop" }, { kind: "use", card: "KC28" }] : null;
  },
  apply: {
    use: (g, t) => (t.left = g.dues(t.seat)),
    tax(g, t, c) {
      t.left = t.left!.filter(([s, i]) => s !== c.system || i !== c.slot);
      g.act(t.seat, c, false);
    },
  },
};
/** Whisper, on the two cards that have it. */
export const whisper = (id: string) =>
  play({
    says: "Whisper (Secure): Choose a Rival who has any of your agents in their Captives. Capture an agent from their supply.",
    as: "secure",
    kind: "use",
    offers(g, seat, out) {
      for (const q of g.players) if (q.seat !== seat && q.captives[seat] && q.agents) out.push({ kind: "use", card: id, target: q.seat });
    },
  });

/** A Speculator's power, for the resource `r`. */
const MENDS = "After attacking in battle, you may discard this card to repair all Loyal damaged ships in the battle system.";
const PURSUES = "After attacking in battle, you may move fresh ships once from the battle system.";
const TYCOON = { says: "Discard this if you declare Tycoon.", declare: "tycoon" } as const;
const EMPATH = { says: "Discard this if you declare Empath.", declare: "empath" } as const;
const speculates = (r: Resource, says: string): Power<Game> => ({
  says,
  on: "seize",
  offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
  does(g, { seat }, { card }) {
    g.drop(seat, card);
    const held = g.supply[r];
    g.cartel(seat, r, card);
    g.players[seat].power += g.supply[r] - held;
  },
});
/** An Auditor's power, for the resource `r`. */
const audits = (r: Resource, says: string): Power<Game> => ({
  says,
  on: "declare",
  offers: (g, t, id, out) => g.supply[r] && out.push({ kind: "use", card: id }),
  does: (g, t) => g.gain(t.seat, r),
});
/** Admin Union's and Lattice Spies' power, which uses every pip of the card `of` a Pivot or a Copy. */
const surges = (copy: boolean, says: string): Power<Game> => ({
  says,
  on: "play",
  offers: (g, t, id, out) => (g.stack.findLast((x) => x.t === "turn")?.mode === "copy") === copy && out.push({ kind: "use", card: id }),
  does(g, { seat }, { card }) {
    g.drop(seat, card);
    const turn = g.stack.findLast((x) => x.t === "turn")!;
    turn.pips = copy ? g.lead!.pips : turn.card.mandate ? turn.pips : turn.card.pips;
    return g.seizes(seat);
  },
});

export const VAULTS_RULES: Record<string, Rule<Game>> = {
  // Material Speculator and Fuel Speculator
  KC02: {
    shuns: TYCOON,
    powers: [speculates("material", "When you seize the initiative, you may discard this to discard all Material held by Rivals and gain 1 Power for each discarded.")],
  },
  KC07: {
    shuns: TYCOON,
    powers: [speculates("fuel", "When you seize the initiative, you may discard this to discard all Fuel held by Rivals and gain 1 Power for each discarded.")],
  },
  // Repair Crews
  // Labor Boss
  KC03: {
    seizing: {
      says: ["When you play a Construction card to Surpass, you seize the initiative.", "When you play a Construction card to Pivot, you seize the initiative if you spend none of the card's action pips."],
      suit: "construction",
    },
  },
  // AutoClerk
  KC05: { pips: { says: "You may spend action pips of Construction cards to tax.", construction: "tax" } },
  KC04: {
    fought: { says: MENDS, drills: (g, seat, s, attacks) => attacks && g.damaged[s][seat] > 0 },
    powers: [
      {
        says: MENDS,
        on: "battle",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, t, c) {
          g.drop(t.seat, c.card);
          g.mend(t.system!, t.seat);
        },
      },
    ],
  },
  // Shipwrights
  KC09: {
    powers: [
      {
        says: "When you pass the initiative, you may discard this to place any Loyal ships on the map at Loyal starports, repair all Loyal ships at Loyal starport, then build a ship at each Loyal starport.",
        on: "pass",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, t, c) {
          g.drop(t.seat, c.card);
          g.stack.push({ t: "muster", seat: t.seat, placed: [] });
        },
      },
    ],
    tasks: {
      muster: {
        says: "place any Loyal ships on the map at Loyal starports, repair all Loyal ships at Loyal starport, then build a ship at each Loyal starport.",
        options(g, t) {
          const ports = g.berths(t.seat);
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < g.fresh.length && ports.length; s++) {
            const [, pf, pd] = t.placed.find(([x]) => x === s) ?? [s, 0, 0];
            const [f, d] = [g.loose(s, t.seat) - pf, g.damaged[s][t.seat] - pd];
            for (const to of ports)
              if (to !== s) for (let fresh = 0; fresh <= f; fresh++) for (let damaged = 0; damaged <= d; damaged++) if (fresh + damaged) out.push({ kind: "use", card: "KC09", system: s, to, fresh, damaged });
          }
          return out.length > 1 ? out : null;
        },
        apply: {
          use(g, t, c) {
            g.fresh[c.system!][t.seat] -= c.fresh!;
            g.damaged[c.system!][t.seat] -= c.damaged!;
            g.fresh[c.to!][t.seat] += c.fresh!;
            g.damaged[c.to!][t.seat] += c.damaged!;
            const [, f, d] = t.placed.find(([x]) => x === c.to) ?? [c.to!, 0, 0];
            t.placed = [...t.placed.filter(([x]) => x !== c.to), [c.to!, f + c.fresh!, d + c.damaged!]];
          },
          stop(g, t) {
            g.stack.pop();
            mustered(g, t.seat);
          },
        },
        auto: (g, t) => mustered(g, t.seat),
      },
    },
  },
  // Elite Pilots
  KC10: {
    fought: { says: PURSUES, drills: (g, seat, s, attacks) => attacks && g.fresh[s][seat] > 0 },
    powers: [
      {
        says: PURSUES,
        on: "battle",
        offers(g, t, id, out) {
          const moves: Choice[] = [];
          g.moves(t.seat, t.system!, g.fresh[t.system!][t.seat], 0, moves);
          out.push(...moves.filter((c) => c.kind !== "move" || (!c.imperial?.[1] && !c.judged?.[1])));
        },
        // Sprinter Drives
        moved: (g, t, c) => g.hop(t.seat, c, g.catapults(t.seat, c.from), 0, g.drives(t.seat, { fresh: 1 })),
      },
    ],
  },
  // Seeker
  KC21: {
    powers: [
      {
        says: ["When you declare an ambition, you may draw and secure the bottommost Guild card of the Court deck.", "If it's the same suit as a Guild card you already have, discard Seeker."],
        on: "declare",
        offers(g, t, id, out) {
          if (!g.courtDeck.some((c) => c.kind === "guild")) return;
          out.push({ kind: "use", card: id });
          for (const instead of [...(g.politics === "pragmatic" ? [-1] : []), ...g.instead(-1)]) out.push({ kind: "use", card: id, instead });
        },
        does(g, { seat }, c) {
          const p = g.players[seat];
          if (c.instead !== undefined) {
            const { suit } = c.instead < 0 ? g.courtDeck[0] : g.court[c.instead].card;
            const match = suit && p.guild.some((x) => x.suit === suit);
            g.secure(seat, c.instead, "captives");
            if (match) g.drop(seat, c.card);
            return;
          }
          const [drawn] = g.courtDeck.splice(
            g.courtDeck.findLastIndex((x) => x.kind === "guild"),
            1,
          );
          const match = p.guild.some((x) => x.suit === drawn.suit);
          p.guild.push(drawn);
          // rule 8.1.2: no Prelude action on a card secured in the same Prelude
          if (g.turn?.prelude && g.turn.seat === seat) g.turn.secured.push(drawn.id);
          g.log?.(`${seat} secures ${drawn.id}`);
          if (match) g.drop(seat, c.card);
        },
      },
    ],
  },
  // Annexers
  KC18: {
    provoked: { says: "Discard this if you provoke Outrage of any suit.", discards: true },
    powers: [
      {
        says: "When you seize the initiative, you may replace a Rival city with a Loyal city.",
        on: "seize",
        offers(g, { seat }, id, out) {
          if (g.players[seat].cities) g.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.kind === "city" && b.owner !== seat && !g.ownerless(b.owner) && out.push({ kind: "use", card: id, system, slot })));
        },
        does: (g, t, c) => g.convert(c.system!, c.slot!, t.seat),
      },
    ],
  },
  // Early Auditors
  KC20: {
    powers: [
      {
        says: "When you seize the initiative, you may score and clean up a declared ambition, then discard this card.",
        on: "seize",
        offers(g, t, id, out) {
          for (const ambition of AMBITIONS) if (g.live(ambition)) out.push({ kind: "use", card: id, ambition });
        },
        does: (g, t, c) => g.stack.push({ t: "clean", a: c.ambition!, spent: t.seat }, { t: "tally", a: c.ambition! }),
      },
    ],
    tasks: {
      clean: {
        says: "you may score and clean up a declared ambition, then discard this card.",
        auto(g, t) {
          g.log?.(`${t.a} is cleaned up`);
          g.tallied([t.a]);
          g.amnesty(t.a);
          for (const m of g.markers) if (m.box === t.a) m.box = null;
          if (t.spent !== undefined && g.has(t.spent, "KC20")) g.drop(t.spent, "KC20");
        },
      },
    },
  },
  // Parade-Masters
  KC22: {
    shuns: EMPATH,
    scoring: {
      says: ["When scoring an ambition you're winning, you may discard this to also score second place.", "The player currently in second places gains no Power."],
      wins: (g, seat, a) => ({ t: "scoring", seat, a }),
    },
    tasks: {
      scoring: {
        options: () => [{ kind: "stop" }, { kind: "use", card: "KC22" }],
        apply: {
          stop(g, t) {
            g.stack.pop();
            g.score(t.a);
          },
          use(g, t) {
            g.stack.pop();
            g.score(t.a, t.seat, "KC22");
          },
        },
      },
    },
  },
  // Truce Brokers
  KC23: {
    powers: [
      {
        says: "When you declare an ambition as lead player, you may place this by your action card.",
        on: "declare",
        offers: (g, t, id, out) => t.lead && out.push({ kind: "use", card: id }),
        does(g, t, c) {
          [g.truce] = pull(g.players[t.seat].guild, (x) => x.id === c.card);
        },
      },
    ],
  },
  // Hoarders
  KC24: {
    shuns: EMPATH,
    powers: [
      {
        says: "When you pass the initiative, you may discard this to gain any number of resources, then declare any ambition.",
        on: "pass",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, { seat }, c) {
          g.drop(seat, c.card);
          g.stack.push({ t: "declare", seat, ambitions: AMBITIONS, must: true }, { t: "hoard", seat });
        },
      },
    ],
  },
  // Material Smuggler and Fuel Smuggler
  KC01: smuggler("KC01", "material", "Smuggle (Move): Gain 1 Material.", "Recruit (Influence): Place a damaged ship at any Material planet."),
  KC06: smuggler("KC06", "fuel", "Siphon (Move): Gain 1 Fuel.", "Recruit (Influence): Place a damaged ship at any Fuel planet."),
  // Dust Dealer
  KC08: {
    prelude: {
      says: "You may discard this to gain Material and Fuel in any mixture up to your empty resource slots.",
      offers(g, seat, { id }, i, out) {
        const room = g.empty(g.players[seat]);
        for (let count = 0; count <= Math.min(room, g.supply.material); count++)
          for (let fuel = 0; count + fuel <= room && fuel <= g.supply.fuel; fuel++) if (count + fuel) out.push({ kind: "prelude", card: id, count, fuel });
      },
      does(g, seat, c) {
        g.drop(seat, c.card);
        for (let i = 0; i < c.count!; i++) g.gain(seat, "material");
        for (let i = 0; i < c.fuel!; i++) g.gain(seat, "fuel");
      },
    },
  },
  // Underworld Goons, Court Sergeant, Mercenary Outfit, Data Eater and Pillager Gang
  KC11: {
    stolen: SLIPS,
    prelude: MUSTER,
    actions: [
      play({
        says: "Hijack (Battle): Gain or steal 1 Weapon.",
        as: "battle",
        kind: "use",
        offers(g, seat, out, pip) {
          if (g.stocked("weapon", pip)) out.push({ kind: "use", card: "KC11" });
          for (const c of g.options({ t: "rob", seat, what: "weapon", n: 1, optional: false }) ?? []) if (c.kind === "steal") out.push({ kind: "use", card: "KC11", target: c.from, slot: c.slot });
        },
      }),
    ],
  },
  KC12: {
    prelude: MUSTER,
    powers: [
      {
        says: "When you seize the initiative, you may return all Rival agents from a card in the Court.",
        on: "seize",
        offers: (g, { seat }, id, out) => g.court.forEach(({ agents }, target) => agents.some((k, o) => k && o !== seat) && out.push({ kind: "use", card: id, target })),
        does: (g, t, c) => g.disperse(g.court[c.target!].agents, (o) => o !== t.seat),
      },
    ],
  },
  KC13: { prelude: MUSTER, powers: [surges(false, "When you Pivot, you may discard this to seize the initiative and use all action pips on your played card (instead of one).")] },
  KC14: { prelude: MUSTER, powers: [surges(true, "When you Copy, you may discard this to seize the initiative and use all action pips on the lead card (instead of one).")] },
  KC15: {
    prelude: MUSTER,
    powers: [
      {
        says: "Once per turn, when you tax a fresh city, you may damage it to tax it again.",
        on: "tax",
        offers(g, t, id, out) {
          const b = g.buildings[t.system!][t.slot!];
          if (b && !b.damaged && !g.turn?.pillaged && (b.owner !== t.seat || g.taxable(t.seat))) out.push({ kind: "use", card: id });
        },
        does(g, t) {
          g.turn!.pillaged = true;
          g.buildings[t.system!][t.slot!]!.damaged = true;
          const types = TYPE[t.system!] ? [] : g.gateTypes(t.system!);
          g.stack.push({ t: "again", seat: t.seat, system: t.system!, slot: t.slot!, types, ...(t.loyal && { loyal: true }) });
        },
      },
    ],
  },
  // Whisperers
  KC16: { shuns: { says: "Discard this if you declare Tyrant.", declare: "tyrant" }, actions: [whisper("KC16")] },
  // Bliss Monger
  KC19: {
    shuns: { says: "Discard this if you declare Warlord.", declare: "warlord" },
    provoked: {
      says: "When you would provoke Outrage, you may discard this to not provoke Outrage.",
      asks: (g, seat, resource, victim) => ({ t: "spare", seat, resource, victim }),
    },
    tasks: {
      spare: {
        // an earlier Outrage may have used it
        options: (g, t) => (g.has(t.seat, "KC19") ? [{ kind: "stop" }, { kind: "use", card: "KC19" }] : [{ kind: "stop" }]),
        apply: {
          stop(g, t) {
            g.stack.pop();
            g.outrage(t.seat, t.resource, t.victim, true);
          },
          use(g, t) {
            g.stack.pop();
            g.drop(t.seat, "KC19");
            if (t.victim !== null) g.plunder(t.seat, t.victim);
          },
        },
      },
    },
  },
  // Psionic Auditor and Relic Auditor
  KC17: { prelude: audit("psionic", "You may discard this to steal a Psionic or Psionic card."), powers: [audits("psionic", "When you declare an ambition, you may gain 1 Psionic.")] },
  KC25: { prelude: audit("relic", "You may discard this to steal a Relic or Relic card."), powers: [audits("relic", "When you declare an ambition, you may gain 1 Relic.")] },
  // War Propaganda
  KC26: {
    court: { says: "Players may declare Warlord with any card number.", declare: ["warlord"] },
    secured: [
      {
        says: ["Steal a Weapon card or take one from the Court discard pile.", "If there are none, search and take one from the Court deck, then shuffle it."],
        does: (g, seat) => g.stack.push({ t: "propaganda", seat }),
      },
      DISCARD,
    ],
    tasks: { propaganda: { says: ["Steal a Weapon card or take one from the Court discard pile.", "If there are none, search and take one from the Court deck, then shuffle it."], ...PROPAGANDA } },
  },
  // Peace Talks
  KC27: {
    court: { says: "Players may declare Empath with any card number.", declare: ["empath"] },
    secured: [
      {
        says: ["Return all Trophies (even ones from Ransacking this card).", "Gain 1 Power for each Trophy you return from your board."],
        does(g, seat) {
          const p = g.players[seat];
          p.power += p.trophies.reduce((x, t) => x + t[0] + t[1] + t[2] + t[3], 0);
          g.amnesty("warlord");
        },
      },
      DISCARD,
    ],
  },
  // Tax Riots
  KC28: {
    revealed: { says: "Damage all cities. (Don't take Trophies or provoke Outrage.)", does: (g, id) => g.crumble(id, "city") },
    court: RIOTS,
    secured: [{ says: "You may tax all Loyal cities (ignore above power).", does: (g, seat) => g.stack.push({ t: "riots", seat, left: null }) }, DISCARD],
    tasks: { riots: { says: "You may tax all Loyal cities (ignore above power).", ...LEVY } },
  },
  // Starport Strikes
  KC29: {
    revealed: { says: "Damage all starports. (Destroyed ones don't become Trophies.)", does: (g, id) => g.crumble(id, "starport") },
    court: STRIKES,
    secured: [{ says: "You may build 1 ship with each Loyal starport. (Ignore above power.)", does: (g, seat) => g.stack.push({ t: "strikes", seat, done: [] }) }, DISCARD],
    tasks: {
      strikes: {
        says: "You may build 1 ship with each Loyal starport. (Ignore above power.)",
        options(g, t) {
          if (!g.players[t.seat].ships) return null;
          const out: Choice[] = [{ kind: "stop" }];
          for (const s of new Set(g.berths(t.seat))) if (g.idle(t.seat, s, [...(g.turn?.built ?? []), ...(g.turn ? [] : t.done)]) > 0) out.push({ kind: "build", system: s, piece: "ship" });
          return out.length > 1 ? out : null;
        },
        apply: {
          build(g, t, c) {
            t.done = [...t.done, c.system];
            g.act(t.seat, c, false);
          },
        },
      },
    },
  },
  // Sweeping Protests
  KC30: {
    revealed: {
      says: "Return the declared ambition marker of highest Power to Available.",
      does(g) {
        const m = g.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
        if (m) m.box = null;
      },
    },
    court: { says: "When a player declares an ambition, they place the lowest Available marker.", marker: "lowest" },
    secured: [{ says: "You may declare any ambition. (Ignore above power.)", does: (g, seat) => g.placeable(seat) && g.stack.push({ t: "declare", seat, ambitions: AMBITIONS }) }, DISCARD],
  },
  // Keepers' Jubilee
  KC31: {
    court: { says: "Players may declare Keeper with any card number.", declare: ["keeper"] },
    secured: [
      {
        says: ["Return all Captives (even ones taken from this card).", "Gain 1 Power for each Captive you return from your board."],
        does(g, seat) {
          g.players[seat].power += g.count("tyrant", seat);
          g.amnesty("tyrant");
        },
      },
      DISCARD,
    ],
  },
  // Weapon Cartel
  KC32: { supply: { says: "You keep the Weapon supply on here.", of: "weapon" }, prelude: cartel("weapon", "You may discard this to steal 1 Weapon.") },
};
