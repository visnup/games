// The leaders. A campaign plays them the same way.
import { shuffle } from "kit/rng.ts";
import { WEAPON_CARTEL } from "../artifacts.ts";
import { AMBITIONS, type Ambition, deck } from "../cards.ts";
import { copyOrPivot, type Game, RAID } from "../game.ts";
import { LORE } from "../leaders.ts";
import { name, type Resource, RESOURCES, SLOTS, TYPE } from "../map.ts";
import { play, type Rule } from "./rule.ts";

/** Just, Violent, and Academic, for the ambition `a`. */
const just = (a: Ambition, name: string): Rule<Game>["scoring"] => ({ says: `When you're scoring ${name}, gain no Power for second place, and gain Power for second place if you get first place.`, second: a });

/** Attuned, Insatiable, and Firebrand, for the resource `r`. */
const along = (name: string, r: Resource): Rule<Game>["taxed"] => ({ says: `When you Copy or Pivot in order to tax, you gain 1 ${name} along with the taxed resource.`, along: r });
/** Pretentious, Rigid, and Pompous. */
const tithe = (mode: "surpass" | "copy" | "pivot", name: string): Rule<Game>["played"] => ({ says: `When you ${name}, you must discard a resource.`, mode, does: (g, seat) => g.stack.push({ t: "tithe", seat }) });
/** Resilient's repairs, for the starports its player controls now. */
const resilient = (g: Game, t: { of: number; system: number }) => {
  const k = Math.min(g.docks(t.of), g.damaged[t.system][t.of]);
  g.damaged[t.system][t.of] -= k;
  g.fresh[t.system][t.of] += k;
  if (k) g.log?.(`${t.of} repairs ${k > 1 ? `${k} ships` : "ship"} at ${name(t.system)}`);
};
const RUTHLESS = "Once per turn, when you tax any city or build a ship at a starport, you may hit the building to take that action again with it.";
const TACTICAL = "When you Copy or Pivot to battle, you may move before or after you battle.";
const GENEROUS = "To declare an ambition, you must give 1 Guild card to your Rival with the least Power.";

export const LEADER_RULES: Record<string, Rule<Game>> = {
  // Lightbringer
  LEAD23: {
    chosen: {
      says: [
        "Scrap 6 random cards from the action deck facedown and add the 6 Faithful action cards to it.",
        "Take the Last Testament.",
        "Place a Doctrine marker on a random side on each ambition box.",
        "Flip the Doctrine card to a side you choose.",
      ],
      does(g, seat) {
        const trove = g.trove!;
        const out = shuffle(deck(g.n), g.rng).slice(0, 6);
        trove.creed = { side: "zeal", ideals: AMBITIONS.map(() => (g.rng() < 0.5 ? "zeal" : "wisdom")), out };
        trove.artifacts.push({ id: "KA12", seat, resources: [], tucked: [], secret: null, shown: false, adding: false, used: false, scored: [] });
        // the stack comes from the action deck, which now has the Faithful cards
        trove.stack = shuffle(g.cards(), g.rng).slice(0, trove.stack.length);
        g.stack.push({ t: "creed", seat });
      },
    },
    scored: {
      says: "When you win an ambition, steal the Last Testament.",
      does(g, seat, a, place) {
        const testament = g.artifact("KA12");
        if (testament && place[seat] === 1 && testament.seat !== seat) g.pilfer(seat, testament);
      },
    },
    tasks: {
      creed: {
        options: () => [{ kind: "creed", side: "zeal" }, { kind: "creed", side: "wisdom" }], // prettier-ignore
        apply: {
          creed(g, t, c) {
            g.stack.pop();
            g.trove!.creed!.side = c.side;
            g.log?.(`${t.seat} sets the Doctrine to ${c.side}`);
          },
        },
      },
    },
  },
  // Firebrand
  LEAD24: {
    chosen: {
      says: "When chosen, place one of your Seizing cards near the card play area and stack the other four near you facedown.",
      does(g, seat) {
        g.trove!.seizing = { shown: null, stack: [...RESOURCES] };
        g.stack.push({ t: "stoke", seat });
      },
    },
    cleanup: {
      says: "In cleanup, scrap the Seizing card in the card play area and choose one from your stack to replace it.",
      does(g, seat) {
        const seizing = g.trove!.seizing!;
        seizing.shown = null;
        if (seizing.stack.length) g.stack.push({ t: "stoke", seat });
      },
    },
    tasks: {
      stoke: {
        options: (g) => g.trove!.seizing!.stack.map((resource) => ({ kind: "stoke", resource })),
        apply: {
          stoke(g, t, c) {
            g.stack.pop();
            g.trove!.seizing = { shown: c.resource, stack: g.trove!.seizing!.stack.filter((r) => r !== c.resource) };
            g.log?.(`${t.seat} plays the ${c.resource} Seizing card`);
          },
        },
      },
    },
  },
  // Edenlord
  // Imperator
  LEAD17: { building: { says: "After you build a city, tax all of your Loyal cities.", after: (g, seat, c) => c.piece === "city" && g.stack.push({ t: "riots", seat, left: g.dues(seat) }) } },
  LEAD25: {
    cannot: [{ says: "You cannot provoke Outrage by destroying Material or Fuel cities.", outrage: (g, seat, r) => r === "material" || r === "fuel" }],
    chosen: { says: "When chosen, add the Edenguard marker to the Tyrant ambition box.", does: (g) => (g.trove!.crates = g.players.map(() => [])) },
  },
  // Profiteer
  LEAD26: {
    chosen: {
      says: "When chosen, shuffle the Weapons Cartel card into the top four cards of the Court deck, and place the War Profiteering marker in the Warlord ambition box.",
      does(g) {
        g.trove!.profit = true;
        g.courtDeck.unshift(...shuffle([WEAPON_CARTEL, ...g.courtDeck.splice(0, 4)], g.rng));
      },
    },
    powers: [
      {
        says: "When you seize the initiative, you may discard a Guild card you hold to gain 3 resources of its suit.",
        on: "seize",
        offers: (g, t, id, out) => g.players[t.seat].guild.forEach((_, target) => out.push({ kind: "use", card: id, target })),
        does(g, { seat }, c) {
          const { id, suit } = g.players[seat].guild[c.target!];
          g.drop(seat, id);
          g.log?.(`${seat} discards ${id}`);
          for (let i = 0; i < 3; i++) g.gain(seat, suit!);
        },
      },
    ],
  },
  // Elder
  LEAD01: {
    scoring: just("tyrant", "Tyrant"),
    fought: {
      says: "After defending in battle, you may influence if the attacker took any Trophies.",
      after: (g, seat, c, attacker) => (seat === attacker ? undefined : { t: "beloved", seat, trophies: g.trophied(g.players[attacker]) }),
    },
  },
  // Fuel-Drinker
  LEAD03: {
    taxed: along("Fuel", "fuel"),
    scoring: {
      says: "After scoring, you must discard all of your Fuel if the Tycoon ambition was scored.",
      after(g, seat, a) {
        const k = a === "tycoon" && g.strip(seat, "fuel");
        if (k) g.log?.(`${seat} discards ${k} fuel to LEAD03`);
      },
    },
  },
  // Warrior
  LEAD06: {
    pairs: { says: TACTICAL, may: "move", to: "battle" },
    fought: { says: TACTICAL, drills: (g, seat, s, attacks) => attacks && g.tactical() },
    scoring: just("empath", "Empath"),
  },
  // Mystic
  LEAD02: { setup: { says: "In setup, place agents on your Material and Fuel Outrage slots on your player board.", does: (g, seat) => g.cover(seat, "material", "fuel") }, taxed: along("Psionic", "psionic") },
  // Agitator
  LEAD15: {
    taxed: along("Weapon", "weapon"),
    battle: {
      says: "If a Rival attacks you in battle and is intercepted, they do not take hits from fresh defending ships. Instead, they take 1 hit per Weapon icon you have from cards and resources, then you discard 1 Weapon resource you have.",
      intercepts: { hits: (g, seat) => g.weapons(g.players[seat]), then: (g, seat) => ({ t: "disarm", seat }) },
    },
    tasks: {
      disarm: {
        options(g, t) {
          const { slots } = g.players[t.seat];
          const cost = (slot: number) => slots[slot] && RAID[slot];
          const out = slots.flatMap((r, slot) => (r === "weapon" && slots.findIndex((x, i) => x === r && cost(i) === cost(slot)) === slot ? [slot] : []));
          for (const slot of g.stores(t.seat)) if (g.loot(t.seat, slot) === "weapon") out.push(slot);
          return out.length ? out.map((slot) => ({ kind: "discard", resource: "weapon", slot })) : null;
        },
      },
    },
  },
  // Visionary, Bureaucrat, and Diplomat
  LEAD18: {
    pivots: { says: "When you Pivot, if your card number is greater than the lead card's, you may use all of the action pips on your played card.", all: (g, card) => card.number > g.leadNumber },
    played: tithe("copy", "Copy"),
  },
  LEAD21: {
    played: tithe("pivot", "Pivot"),
    acted: {
      says: "When you Copy, you may take a second action that is the same as the first.",
      again(g, seat, c, turn) {
        if (turn.mode !== "copy" || turn.doubled) return;
        turn.doubled = true;
        return { t: "extra", seat, allowed: g.allowed(turn), like: c, cause: "LEAD21" };
      },
    },
  },
  LEAD22: {
    played: tithe("surpass", "Surpass"),
    seizing: {
      says: "When you Copy or Pivot, you may also reveal a card from your hand that you could have played to Surpass to seize the initiative.",
      offers(g, seat, out) {
        const under = g.stack.at(-2);
        if (under?.t !== "turn" || under.mode === "surpass" || g.truce) return;
        for (const card of g.sided(g.players[seat].hand)) if (g.surpasses(card)) out.push({ kind: "seize", card, reveal: true });
      },
    },
  },
  // Scavenger
  LEAD19: {
    fought: {
      says: "After attacking in battle, gain 1 Material or Fuel if you dealt or took any hits.",
      ended: (g, seat, b) => (b.struck ? { t: "gain", seat, of: ["material", "fuel"] } : undefined),
    },
    cannot: [{ says: "You cannot repair by spending Construction pips.", pip: (g, turn, c) => c.kind === "repair" && g.builds(turn) }],
  },
  // Archivist
  LEAD09: {
    setup: {
      says: "After setup, gain 2 extra lore cards—draw 5 lore, keep 2, and scrap the other 3",
      after(g, seat) {
        // the lore deck is what wasn't laid out
        const out = new Set([...g.lore, ...g.players.flatMap((p) => p.lore)]);
        const cards = shuffle(
          LORE.filter((l) => !out.has(l.id)),
          g.rng,
        )
          .slice(0, 5)
          .map((l) => l.id);
        // the hands are dealt first (rule 3.1.2.5)
        g.stack.splice(
          g.stack.findIndex((x) => x.t === "chapter"),
          0,
          { t: "learned", seat, cards, keep: 2 },
        );
      },
    },
    scoring: just("tycoon", "Tycoon"),
  },
  // Noble
  LEAD12: {
    declared: {
      says: "When you declare an ambition that's not declared, draw and secure the top card of the Court deck.",
      placed: true,
      does(g, seat, a) {
        if (!g.courtDeck.length || g.markers.filter((m) => m.box === a).length !== 1) return;
        // after Farseers' window (card FAQ)
        if (g.instead(-1).length || g.has(seat, "BC17")) g.stack.push({ t: "connected", seat });
        else g.connect(seat);
      },
    },
    scoring: { says: "When scoring, you only gain Power if you get first place", first: true },
    acted: {
      says: "When you Copy or Pivot to influence, you may influence twice.",
      again: (g, seat, c, turn) => ((c.kind === "influence" || c.kind === "shift") && copyOrPivot(turn.mode) ? { t: "extra", seat, allowed: ["influence"], bare: true, cause: "LEAD12" } : undefined),
    },
  },
  // Upstart
  LEAD04: {
    declared: { says: "When you declare an ambition, you may gain any resource.", placed: true, does: (g, seat) => g.stack.push({ t: "gain", seat }) },
    cannot: [{ says: "You cannot tax cities that you do not control.", tax: (g, seat, s) => !g.controls(s, seat), any: true }],
  },
  // Feastbringer
  LEAD07: {
    pairs: { says: "When you Copy or Pivot in order to secure a card, you may influence before or after you secure.", may: "influence", to: "secure" },
    cannot: [{ says: GENEROUS, declares: (g, seat) => !g.players[seat].guild.length }],
    declared: { says: GENEROUS, placed: true, does: (g, seat) => g.stack.push({ t: "give", seat }) },
  },
  // Demagogue
  LEAD08: {
    cannot: [{ says: "You cannot secure Guild cards with only 1 Loyal agent on them.", secure: (g, seat, i) => g.court[i].agents[seat] === 1 && g.court[i].card.kind === "guild" }],
    declared: { says: "When you declare an ambition, you may influence any number of cards in the Court once.", placed: true, does: (g, seat) => g.stack.push({ t: "bold", seat, done: [] }) },
  },
  // Oracle
  LEAD20: {
    powers: [
      {
        says: "When you declare an ambition, you may choose a player and declare an action card suit or number.",
        on: "declare",
        offers: (g, t, id, out) => out.push(...g.inquiries(t.seat)),
        picked(g, t, c) {
          g.stack.push({ t: "inquire", seat: t.seat });
          g.settled(g.stack.at(-1)!, c);
        },
      },
    ],
  },
  // Rebel
  LEAD05: {
    battle: { says: "In battle, you collect 2 extra dice.", more: () => 2, always: true },
    moving: { says: "You cannot move more than 2 ships at a time.", most: 2 },
  },
  // Overseer
  LEAD10: {
    setup: {
      says: "In setup, scrap 2 Loyal ships and 3 Loyal agents.",
      does(g, seat) {
        g.players[seat].ships -= 2;
        g.players[seat].agents -= 3;
      },
    },
    building: {
      says: RUTHLESS,
      idle: (g) => !g.turn?.ruthless,
      after: (g, seat, c) => c.piece === "ship" && !c.summon && !c.flagship && g.turn && !g.turn.ruthless && g.stack.push({ t: "ruthless", seat, c }),
    },
    taxed: {
      says: RUTHLESS,
      after: (g, seat, c) => g.turn && !g.turn.ruthless && c.slot >= 0 && g.stack.push({ t: "ruthless", seat, c }),
    },
  },
  // Shaper
  LEAD14: {
    taxed: {
      says: "After you tax a city, you may place 1 resource you have over the planet's resource icon.",
      after(g, seat, c) {
        if (!TYPE[c.system] || g.mythic?.[c.system]) return;
        const i = g.stack.findLastIndex((x) => x.t === "arrange" && x.seat === seat);
        g.stack.splice(i < 0 ? g.stack.length : i, 0, { t: "mythic", seat, system: c.system });
      },
    },
    moving: { says: "You cannot Catapult move from starports, but you can Catapult move from gates.", catapult: "gates" },
  },
  // Corsair
  LEAD11: {
    battle: { says: "When attacking in battle, you cannot collect more assault dice than skirmish dice.", wary: true },
    rerolls: {
      says: "When attacking in battle, you may reroll raid dice up to the number of different resources you have.",
      of: "raid",
      max: (g, seat) => g.varied(seat),
    },
  },
  // Quartermaster
  LEAD16: {
    setup: { says: "In setup, place an agent on your Material Outrage slot.", does: (g, seat) => g.cover(seat, "material") },
    fought: {
      says: "After any battle with you, repair 1 Loyal ship in the battle system per starport on the map you control.",
      after: (g, seat, c, attacker) => ({ t: "resilient", seat: attacker, of: seat, system: c.system }),
      drills: (g, seat, s) => g.damaged[s][seat] > 0 && g.docks(seat) > 0,
    },
    tasks: {
      resilient: {
        options: (g, t) => (!t.late && g.damaged[t.system][t.of] > 0 && g.lingers() ? [{ kind: "use", card: "LEAD16" }, { kind: "stop" }] : null),
        apply: {
          use(g, t) {
            g.stack.pop();
            resilient(g, t);
          },
          stop(g, t) {
            g.stack.pop();
            g.defer({ ...t, late: true });
          },
        },
        auto: resilient,
      },
    },
  },
  // Anarchist
  LEAD13: {
    setup: { says: "In setup, scrap your 2 leftmost cities from your player board.", does: (g, seat) => (g.players[seat].cities -= 2) },
    cannot: [{ says: "You cannot tax Loyal cities.", tax: () => true }],
    actions: [
      play({
        says: "In systems with Loyal ships, you may tax Rival cities ignoring control, and you may tax empty building slots like Loyal cities.",
        as: "tax",
        kind: "tax",
        offers(g, seat, out) {
          g.buildings.forEach((bs, s) => {
            if (!g.ships(s, seat)) return;
            bs.forEach((b, slot) => {
              if (b?.kind !== "city" || b.owner === seat || g.ownerless(b.owner) || g.controls(s, seat) || g.tapped(seat, s, slot)) return;
              g.assess(s, slot, out);
            });
            for (let slot = 0; slot < Math.min(bs.length, SLOTS[s]); slot++) if (!bs[slot] && !g.tapped(seat, s, slot)) out.push({ kind: "tax", system: s, slot });
          });
        },
      }),
    ],
  },
};
