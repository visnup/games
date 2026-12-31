import { AMBITIONS } from "../cards.ts";
import type { Court } from "../court.ts";
import { type Choice, type Game, pull } from "../game.ts";
import { type Resource, SYSTEMS, TYPE } from "../map.ts";
import { cartel, MUSTER } from "./base.ts";
import { DISCARD, play, type Prelude, RIOTS, type Rule, STRIKES, type Tasks } from "./rule.ts";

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
const smuggler = (id: string, r: Resource, gain: string, recruit: string): Rule<Game> => ({
  actions: [
    play({ says: gain, as: "move", kind: "use", offers: (g, seat, out) => g.supply[r] && out.push({ kind: "use", card: id }) }),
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

export const VAULTS_RULES: Record<string, Rule<Game>> = {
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
    prelude: MUSTER,
    actions: [
      play({
        says: "Hijack (Battle): Gain or steal 1 Weapon.",
        as: "battle",
        kind: "use",
        offers(g, seat, out) {
          if (g.supply.weapon) out.push({ kind: "use", card: "KC11" });
          for (const c of g.options({ t: "rob", seat, what: "weapon", n: 1, optional: false }) ?? []) if (c.kind === "steal") out.push({ kind: "use", card: "KC11", target: c.from, slot: c.slot });
        },
      }),
    ],
  },
  KC12: { prelude: MUSTER },
  KC13: { prelude: MUSTER },
  KC14: { prelude: MUSTER },
  KC15: { prelude: MUSTER },
  // Whisperers
  KC16: { actions: [whisper("KC16")] },
  // Psionic Auditor and Relic Auditor
  KC17: { prelude: audit("psionic", "You may discard this to steal a Psionic or Psionic card.") },
  KC25: { prelude: audit("relic", "You may discard this to steal a Relic or Relic card.") },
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
  KC32: { prelude: cartel("weapon", "You may discard this to steal 1 Weapon.") },
};
