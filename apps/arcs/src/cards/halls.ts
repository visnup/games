import { name, RESOURCES, SYSTEMS, TYPE } from "../map.ts";
import { label, MACHINES } from "../cards.ts";
import type { Campaign } from "../campaign.ts";
import { type Choice, pull, same, twin } from "../game.ts";
import { MATCHING, REVOLT } from "./court.ts";
import { LEVY, PROPAGANDA, whisper } from "./vaults.ts";
import { act, BURY, copies, type Doing, type Power, prelude, RIOTS, type Rule, STRIKES, SYMPATHY, type Tasks, TWISTED, TYPED } from "./rule.ts";

const BURIED = "Bury this if you declare Tyrant.";
const DANCE = "When you pass the initiative, you may give the initiative marker to any Rival with at least one action card.";
const JAM = "When you pass the initiative, you may place this near the card play area:";
const FINDER: Power = {
  says: ["When you declare an ambition, you may draw and secure the bottommost Guild card of the Court deck.", "If it's the same suit as a Guild card you already have, bury Finder."],
  on: "declare",
  offers: (g, t, id, out) => g.courtDeck.some((c) => c.kind === "guild") && out.push({ kind: "use", card: id }),
  does(g, { seat }, c) {
    const [drawn] = g.courtDeck.splice(
      g.courtDeck.findLastIndex((x) => x.kind === "guild"),
      1,
    );
    if (g.players[seat].guild.some((x) => x.suit === drawn.suit)) g.inter(seat, c.card);
    g.enlist(seat, drawn);
  },
};
const TUCK = { says: "Tuck this card.", goes: "tuck" } as const;
/** A Herald Guild card from under the Herald's Edict to one of the players it names. */
const ENTRUST: Tasks["entrust"] = {
  options: (g, t) => (t.to.length && g.duty!.length ? g.duty!.flatMap(({ id }) => t.to.map((to): Choice => ({ kind: "entrust", card: id, to }))) : null),
  apply: {
    entrust(g, t, c) {
      g.stack.pop();
      g.log?.(`${t.seat} gives ${c.card} to ${c.to}`);
      g.players[c.to].guild.push(...pull(g.duty!, (x) => x.id === c.card));
    },
  },
};
/** A Herald Edict, which gives to the seats `to` lists, in turn order. */
const herald = (says: string, to: (g: Campaign, seat: number, order: number[]) => number[]): Rule => ({
  edict: {
    no: 95,
    says,
    does(g) {
      const seat = g.role("Herald");
      return seat < 0 ? [] : [{ t: "entrust", seat, to: to(g, seat, g.order()) }];
    },
  },
  tasks: { entrust: { says, ...ENTRUST } },
});
/** The first seat of `order` with the most Power, or with the least. */
const extreme = (g: Campaign, order: number[], most: boolean) => {
  const power = order.map((s) => g.players[s].power);
  return [order[power.indexOf((most ? Math.max : Math.min)(...power))]];
};

/** The Halls cards' rules, by id. */
/** Council Sympathizer's Psionic. */
const SYMPATHIZER: NonNullable<Rule["store"]> = { says: "You may spend Psionic on this card.", at: SYMPATHY, in: "sympathy", of: "psionic", lapses: true, counts: TYPED };
type Heed = Doing<"heed">;
/** What the Monarch's and the Warrior's "When taken" reach: the pieces left for it, each place it goes, the choice of one, and what that does. */
const HEEDS: Record<Heed["card"], { left(g: Campaign, seat: number): number; each(g: Campaign, t: Heed): number[]; choice(at: number): Choice; does(g: Campaign, t: Heed, at: number): void }> = {
  HE10: {
    left: (g, seat) => g.players[seat].agents,
    each: (g, t) => g.court.flatMap(({ card }, i) => (!t.done.includes(i) && (card.kind === "council" ? g.session && !g.jammed : !g.courts.length || g.peer(t.seat, card)) ? [i] : [])),
    choice: (card) => ({ kind: "influence", card }),
    does(g, t, at) {
      g.annex(t.seat, at);
      g.players[t.seat].agents--;
      g.court[at].agents[t.seat]++;
    },
  },
  HE11: {
    // a system for each Loyal starport yet to build
    each(g, t) {
      const built = [...(g.turn?.built ?? []), ...(g.turn ? [] : t.done)];
      return g.fresh.flatMap((_, s) => (g.blocked[s] ? [] : Array<number>(Math.max(0, g.starports(s, t.seat) - built.filter((x) => x === s).length)).fill(s)));
    },
    left: (g, seat) => g.players[seat].ships,
    choice: (system) => ({ kind: "build", system, piece: "ship" }),
    does(g, t, at) {
      g.turn?.built.push(at);
      g.log?.(`${t.seat} builds a ship at ${name(at)}`);
      g.place(t.seat, at, 1, (g.hostile(at, t.seat) && !g.shipwright(t.seat)) || g.sitting("build") === "damaged");
    },
  },
};
const heeded = (g: Campaign, t: Heed, at: number) => {
  t.done = [...t.done, at];
  HEEDS[t.card].does(g, t, at);
};
const HEED: Tasks["heed"] = {
  options(g, t) {
    const at = HEEDS[t.card].each(g, t);
    const left = HEEDS[t.card].left(g, t.seat);
    if (!at.length || !left) return null;
    const first: Choice[] = t.done.length ? [] : [{ kind: "stop" }];
    // "not fewer": all of them, or as many as the pieces reach
    if (!t.done.length && left >= at.length) return [...first, { kind: "heed", card: t.card }];
    return [...first, ...[...new Set(at)].map(HEEDS[t.card].choice)];
  },
  apply: {
    heed(g, t, c) {
      g.stack.pop();
      g.log?.(`${t.seat} uses ${c.card}`);
      for (const at of HEEDS[t.card].each(g, t)) heeded(g, t, at);
    },
    influence: (g, t, c) => heeded(g, t, c.card),
    build: (g, t, c) => heeded(g, t, c.system),
  },
};

export const HALLS_RULES: Record<string, Rule> = {
  // Freedom Fighters
  RA03: {
    actions: [
      act({
        says: "Arm (Repair): Repair a Cadre.",
        as: "repair",
        kind: "repair",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++) if ((g.cadre(s)?.worn ?? 0) >= 2) out.push({ kind: "repair", system: s, piece: "cadre" });
        },
      }),
    ],
  },
  // Solidarity
  RA04: {
    won: {
      says: "When you declare or win an ambition, you may attach Free Cities Revolt to the Imperial Council and flip it to In Session.",
      does: (g, seat) => g.stack.some((x) => x.t === "solidarity") || g.stack.push({ t: "solidarity", seat }),
    },
    tasks: {
      solidarity: {
        says: "When you declare or win an ambition, you may attach Free Cities Revolt to the Imperial Council and flip it to In Session.",
        options: (g) => (g.tuckedAway("RA05") ? [{ kind: "stop" }, { kind: "rise" }] : null),
        apply: {
          rise(g) {
            g.stack.pop();
            g.convene();
            g.rise("RA05");
          },
        },
      },
    },
    kit: {
      declared: {
        says: "When you declare or win an ambition, you may attach Free Cities Revolt to the Imperial Council and flip it to In Session.",
        does: (g, seat) => g.stack.push({ t: "solidarity", seat }),
      },
      actions: [
        act({
          says: "Rally (Influence): Place a damaged Cadre at its matching planet. If it's on the map already, you may remove it first.",
          as: "influence",
          kind: "rally",
          offers(g, seat, out) {
            if (!g.cadres.length) return;
            for (let s = 0; s < SYSTEMS; s++) {
              const c = TYPE[s] && g.cadres[RESOURCES.indexOf(TYPE[s]!)];
              if (c && c.by === null && !(c.at === s && c.worn >= 2)) out.push({ kind: "rally", system: s });
            }
          },
          does(g, seat, c) {
            const cadre = g.cadres[RESOURCES.indexOf(TYPE[c.system]!)];
            [cadre.at, cadre.worn] = [c.system, 2];
            g.log?.(`${seat} places a damaged Cadre at ${name(c.system)}`);
          },
        }),
      ],
    },
  },
  // Clashes
  BO03: {
    kit: {
      actions: [
        act({
          says: "Clash (Battle): Choose a card in the Court with Loyal agents. You roll 1 skirmish die plus one per Loyal agent there, and Rivals roll 1 skirmish die per agent of theirs there. For each hit, take a Rival agent as a Trophy, and vice versa.",
          as: "battle",
          kind: "clash",
          offers: (g, seat, out) => g.court.forEach(({ agents }, card) => agents[seat] && agents.some((k, o) => k && o !== seat) && out.push({ kind: "clash", card })),
          does: (g, seat, c) => g.clash(seat, c.card),
        }),
      ],
    },
  },
  // Machine Laws
  MA02: { must: { says: ["If you can Surpass, you must.", "If you have the initiative, you must declare an ambition if you are able."], surpass: true, declare: true } },
  // Machine Age
  MA03: {
    kit: {
      actions: [
        act({
          says: "Expand the Machine Mind (Build): Tuck a action card from your hand, except an event, into this card, keeping its suit and number visible, then spend a number of different resources, Captives, and Trophies equal to the number of cards tucked here. Draw a Machine action card of your choice.",
          as: "build",
          kind: "expand",
          offers(g, seat, out) {
            if (g.mind && g.forged.length < MACHINES.length && g.items(seat).length > g.mind.length) for (const card of g.players[seat].hand) if (!card.event) out.push({ kind: "expand", card });
          },
          does(g, seat, c) {
            const p = g.players[seat];
            p.hand = p.hand.filter((x) => !same(x, c.card));
            g.mind!.push(c.card);
            g.log?.(`${seat} expands the Machine Mind with ${label(c.card)}`);
            g.stack.push({ t: "forge", seat }, { t: "fee", seat, left: g.mind!.length, from: 0 });
          },
        }),
      ],
    },
    tasks: {
      // an item at a time, each of a kind not yet spent
      fee: {
        says: ["then spend a number of different resources, Captives, and Trophies equal to the number of cards tucked here.", "Any Captives or Trophies spent are returned to their owners."],
        options(g, t) {
          const items = g.items(t.seat);
          return items.slice(t.from, items.length - t.left + 1).flat();
        },
        apply: {
          fee(g, t, c) {
            g.stack.pop();
            const at = g.items(t.seat).findIndex((group) => group.some((x) => x.what === c.what && x.owner === c.owner && x.k === c.k));
            const left = g.items(t.seat).length;
            if (c.what === "resource") {
              const r = g.vacate(t.seat, c.k);
              // spent in the Prelude, the resource waits for it to end
              if (g.turn!.prelude) g.turn!.spent.push(r);
              else g.expend(r);
            } else if (c.what === "captive") {
              g.parole(t.seat, c.owner, c.k);
              g.restore(c.owner, c.k);
            } else g.relinquish(t.seat, c.owner, c.k);
            const gone = g.items(t.seat).length < left;
            if (t.left > 1) g.stack.push({ ...t, left: t.left - 1, from: gone ? at : at + 1 });
          },
        },
      },
      forge: {
        says: "Draw a Machine action card of your choice.",
        options: (g) => MACHINES.filter((c) => !g.forged.some((x) => same(x, c))).map((card): Choice => ({ kind: "forge", card })),
        apply: {
          forge(g, { seat }, c) {
            g.stack.pop();
            g.log?.(`${seat} draws ${c.card.event ? "the Machine's Event" : label(c.card)}`);
            g.forged.push(c.card);
            g.seen.push(c.card);
            g.players[seat].hand.push(c.card);
            g.advance(g.role("Machine"), 3, 3);
          },
        },
      },
    },
  },
  // Reach Congress
  RA21: {
    kit: {
      declared: {
        says: "When you declare an ambition you're winning, you may place resources you hold onto that ambition box.",
        does: (g, seat, a) => g.pledges.length && a !== "edenguard" && a !== "blightkin" && g.places(a)[seat] === 1 && g.stack.push({ t: "pledge", seat, a }),
      },
    },
    tasks: {
      // a resource at a time
      pledge: {
        says: "When you declare an ambition you're winning, you may place resources you hold onto that ambition box.",
        options(g, t) {
          const out = g.tender(t.seat).flatMap(({ r, slot }): Choice[] => (g.holders(r).includes(t.a) ? [{ kind: "pledge", slot }] : []));
          return out.length ? [{ kind: "stop" }, ...out] : null;
        },
        apply: { pledge: (g, t, c) => g.pledge(t.a, g.vacate(t.seat, c.slot)) },
      },
    },
  },
  // Tax Riots
  RA07: {
    crisis: [{ says: "Damage each city at a Cadre, except Solidarity's holder.", does: (g, card) => g.unrest(card, "city") }],
    secured: [
      BURY,
      {
        says: "Tax all Loyal cities.",
        does(g, seat) {
          const left = g.dues(seat);
          if (left.length) g.stack.push({ t: "riots", seat, left });
        },
      },
    ],
    tasks: { riots: { says: "Tax all Loyal cities.", ...LEVY } },
    court: RIOTS,
  },
  // Starport Strikes
  RA08: {
    crisis: [{ says: "Damage each starport at a Cadre, except Solidarity's holder.", does: (g, card) => g.unrest(card, "starport") }],
    secured: [
      BURY,
      {
        says: ["Repair all Loyal ships at Loyal starports.", "Damage all fresh Rival ships at their own starports."],
        does(g, seat) {
          for (let s = 0; s < g.fresh.length; s++)
            for (let o = 0; o < g.n; o++) {
              if (!g.starports(s, o)) continue;
              if (o === seat) g.mend(s, o);
              // the Twisted Passage: only a Crisis harms Rivals there
              else g.maim(s, o, s === TWISTED ? 0 : g.loose(s, o));
            }
        },
      },
    ],
    court: STRIKES,
  },
  // Council Sympathizer
  RA12: {
    store: SYMPATHIZER,
    enforced: {
      says: ["After War or Escalation Policy is enforced, gain 1 Psionic onto this card.", "After Peace Policy is enforced, return 1 Psionic from here to the supply."],
      does(g, seat, policy) {
        if (policy === "peace") return g.sympathy && g.restock(g.vacate(seat, SYMPATHY));
        if (!g.supply.psionic) return;
        g.supply.psionic--;
        g.put(SYMPATHIZER, seat, "psionic");
      },
    },
  },
  // Free States Revolt
  RA05: {
    crisis: [
      TUCK,
      {
        says: "The player with Solidarity chooses a Regent city to replace with a Free city, or damages each Imperial ship at a Free piece.",
        does: (g) => g.comrade() >= 0 && g.stack.push({ t: "freeing", seat: g.comrade() }),
      },
    ],
    secured: [{ says: "You may replace any city you control with a Free city to gain any number of matching resources.", does: (g, seat) => g.stack.push({ t: "song", seat }) }, TUCK],
    kit: { tasks: { song: REVOLT, revolt: MATCHING } },
    tasks: {
      freeing: {
        says: "The player with Solidarity chooses a Regent city to replace with a Free city, or damages each Imperial ship at a Free piece.",
        options(g) {
          const out: Choice[] = [];
          for (let s = 0; s < g.fresh.length; s++) g.buildings[s].forEach((b, slot) => b?.kind === "city" && g.regent[b.owner] && out.push({ kind: "liberate", system: s, slot }));
          return [...out, { kind: "mutiny" }];
        },
        apply: {
          liberate(g, t, c) {
            g.stack.pop();
            g.convert(c.system, c.slot, g.F);
            g.freed(null);
          },
          mutiny(g) {
            g.stack.pop();
            for (let s = 0; s < g.fresh.length; s++) {
              if (!g.freestate(s)) continue;
              g.imperial += g.damaged[s][g.E];
              [g.fresh[s][g.E], g.damaged[s][g.E]] = [0, g.fresh[s][g.E]];
            }
          },
        },
      },
    },
  },
  // Guild Revanchism
  RA14: {
    provoked: {
      says: "If a Regent provokes Outrage by destroying Free cities on a planet with a Cadre, they do not discard matching Guild cards.",
      keeps: (g, seat) => g.regent[seat] && g.battle?.attacker === seat && g.battle.defender === g.F && !!g.battle.beside?.[g.battle.razed.length],
    },
  },
  // Growing Discontent
  RA13: {
    tasks: {
      // `stir` asks in cleanup, for each empty supply
      unrest: {
        says: "In cleanup, for each empty resource supply, the Radical may replace a city on a matching planet with a Free city.",
        options(g, t) {
          if (t.seat < 0 || g.supply[t.r]) return null;
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] === t.r) g.buildings[s].forEach((b, slot) => b?.kind === "city" && b.owner < g.n && out.push({ kind: "liberate", system: s, slot }));
          return out.length > 1 ? out : null;
        },
        apply: {
          liberate(g, t, c) {
            g.stack.pop();
            g.convert(c.system, c.slot, g.F);
            g.freed(t.seat);
          },
        },
      },
      // from the supply, or from here
      source: {
        says: "Players can only gain these resources by taxing or raiding Free cities.",
        options: () => [
          { kind: "tap", discontent: false },
          { kind: "tap", discontent: true },
        ],
        apply: {
          tap(g, { seat, r, stolen }, c) {
            g.stack.pop();
            if (c.discontent) return g.siphon(seat, r, stolen);
            if (!stolen) return g.procure(seat, r);
            g.supply[r]--;
            g.stolen(seat, r);
          },
        },
      },
      discontent: {
        says: "Then return all resources from here to the supply.",
        auto(g) {
          for (const r of g.discontent?.splice(0) ?? []) g.restock(r);
        },
      },
    },
  },
  // Call the Congress
  RA19: {
    edict: {
      no: 95,
      says: "The Radical may untuck the Freestate Congress card from here and attach it to the Imperial Council.",
      does: (g) => (g.role("Radical") >= 0 ? [{ t: "congress", seat: g.role("Radical") }] : []),
    },
    tasks: {
      congress: {
        says: "The Radical may untuck the Freestate Congress card from here and attach it to the Imperial Council.",
        options: (g) => (g.tuckedAway("RA20") && g.court.some((c) => c.card.kind === "council") ? [{ kind: "stop" }, { kind: "rise" }] : null),
        apply: {
          rise(g) {
            g.stack.pop();
            g.rise("RA20");
          },
        },
      },
    },
  },
  // Institute Policy Regime
  CO10: {
    edict: {
      no: 6,
      says: ["Tuck the Policy Regime card back here.", "The player with Council Seat resolves this:"],
      does(g) {
        g.regime = null;
        const seat = g.councilor();
        return seat < 0 ? [] : [{ t: "regime", seat }];
      },
    },
    tasks: {
      regime: {
        says: "The player with Council Seat resolves this:",
        options: (g) => [{ kind: "stop" }, { kind: "regime", policy: g.govern[0] }],
        apply: {
          regime(g, t, c) {
            g.stack.pop();
            g.regime = c.policy;
          },
        },
      },
    },
  },
  // Freestate Congress
  RA20: {
    crisis: [
      TUCK,
      {
        says: "For each Free city with a Cadre, the Radical places a matching resource from Growing Discontent on an ambition box.",
        does: (g) => g.stack.push({ t: "canvass", seat: g.role("Radical"), left: g.congress(), mine: false }),
      },
    ],
    secured: [
      {
        says: "You resolve the Crisis (not the Radical) and may gain any of these resources instead of placing them.",
        does: (g, seat) => g.stack.push({ t: "canvass", seat, left: g.congress(), mine: true }),
      },
      TUCK,
    ],
    tasks: {
      // one resource of `left` at a time
      canvass: {
        says: [
          "For each Free city with a Cadre, the Radical places a matching resource from Growing Discontent on an ambition box.",
          "You resolve the Crisis (not the Radical) and may gain any of these resources instead of placing them.",
        ],
        options(g, t) {
          const [resource] = t.left;
          if (!resource || t.seat < 0) return null;
          return [...(t.mine ? [null] : []), ...g.holders(resource)].map((box): Choice => ({ kind: "canvass", resource, box }));
        },
        apply: {
          canvass(g, t, c) {
            t.left = t.left.slice(1);
            if (!t.left.length) g.stack.pop();
            if (!c.box) return g.siphon(t.seat, c.resource);
            g.discontent!.splice(g.discontent!.indexOf(c.resource), 1);
            g.pledge(c.box, c.resource);
          },
        },
      },
    },
  },
  // Secret War
  ...copies(["SP05", "SP06"], {
    crisis: [
      {
        says: "Instead of stealing cards, all Spies are exposed.",
        does(g) {
          for (const seat of g.order()) g.expose(seat);
        },
      },
      BURY,
    ],
    secured: [{ says: "You seize the initiative.", does: (g, seat) => g.seizes(seat) }, BURY],
    court: { says: "Players may infiltrate without spending a resource.", infiltrate: "free" },
  }),
  // An Invitation
  SO06: {
    secured: [
      {
        says: [
          "Declare an action card you don't have that isn't tucked in the Grand Ball.",
          "If a Rival holds it, they must give it to you and draw the bottom action card from the discard pile.",
          "Otherwise, you draw the bottom action card from the discard pile.",
        ],
        does(g, seat, card) {
          // it says nothing of where it goes, so it stays with its player and does nothing
          g.send(card, "scrap");
          g.stack.push({ t: "beckon", seat });
        },
      },
    ],
    tasks: {
      beckon: {
        says: [
          "Declare an action card you don't have that isn't tucked in the Grand Ball.",
          "If a Rival holds it, they must give it to you and draw the bottom action card from the discard pile.",
          "Otherwise, you draw the bottom action card from the discard pile.",
        ],
        options(g, t) {
          const out = [...g.players[t.seat].hand, ...(g.ball ?? [])];
          const event = out.some((c) => c.event) ? [] : [g.cards().find((c) => c.event)!];
          return [...g.cards().filter((c) => !c.event && !out.some((x) => twin(x, c))), ...event].map((card): Choice => ({ kind: "beckon", card }));
        },
        apply: {
          beckon(g, { seat }, c) {
            g.stack.pop();
            g.log?.(`${seat} names ${c.card.event ? "an Event" : label(c.card)}`);
            const holder = g.order().find((s) => s !== seat && g.players[s].hand.some((x) => (c.card.event ? x.event : twin(x, c.card))));
            if (holder !== undefined) {
              const { hand } = g.players[holder];
              const [card] = pull(hand, (x) => (c.card.event ? x.event : twin(x, c.card)));
              g.players[seat].hand.push(card);
              g.glimpsed.push({ by: -1, of: seat, cards: [card] });
              g.log?.(`${holder} gives it to ${seat}`);
            }
            g.players[holder ?? seat].hand.push(...g.facedown(1).splice(0, 1));
          },
        },
      },
    },
  },
  // Dance Caller
  SO02: {
    initiative: { says: DANCE, passes: (g, seat) => ({ t: "dance", seat }) },
    tasks: {
      dance: {
        says: DANCE,
        options: (g, t) => [{ kind: "stop" }, ...g.players.flatMap((p): Choice[] => (p.seat !== t.seat && p.hand.length ? [{ kind: "dance", to: p.seat }] : []))],
        apply: {
          dance(g, t, c) {
            g.log?.(`${t.seat} passes the initiative to ${c.to}`);
            g.stack.pop();
            g.initiative = c.to;
            // "When they play a card, place the zero marker on it."
            if (g.stack.at(-1)!.t === "lead") g.zeroed = c.to;
            g.handed(t.seat);
          },
          stop(g, t) {
            g.stack.pop();
            g.handed(t.seat);
          },
        },
      },
    },
  },
  // The Grand Ball
  SO03: {
    tasks: {
      // a Summit's deal asks
      waltz: {
        says: "As a Summit action, with your consent, a player may swap a card tucked here with a card from their hand.",
        options(g, t) {
          const out = g.waltzes(t.seat);
          return out.length ? [{ kind: "stop" }, ...out] : null;
        },
        apply: {
          waltz(g, t, c) {
            g.stack.pop();
            g.waltz(t.seat, c);
          },
        },
      },
    },
  },
  // Nectar Dealer
  SO07: {
    plays: {
      says: "When you play a Mobilization or Administration card, you may swap 1 Fuel for any resource, or any resource for 1 Fuel.",
      suits: ["mobilization", "administration"],
      does: (g, seat) => g.stack.push({ t: "barter", seat }),
    },
    tasks: {
      barter: {
        options(g, t) {
          const out: Choice[] = [];
          for (let from = 0; from < g.n; from++)
            if (from !== t.seat)
              for (const { r: give, slot } of g.usable(t.seat))
                for (const { r: take, slot: at } of g.usable(from))
                  if (give !== take && (give === "fuel" || take === "fuel")) out.push({ kind: "barter", give, take, from, ...(slot !== undefined && { slot }), ...(at !== undefined && { at }) });
          return out.length ? [{ kind: "stop" }, ...out] : null;
        },
        apply: {
          barter(g, { seat }, c) {
            g.stack.pop();
            const [give, take] = [g.withdraw(seat, c.give, c.slot), g.withdraw(c.from, c.take, c.at)];
            g.hold(c.from, give);
            g.hold(seat, take);
            g.log?.(`${seat} swaps ${c.give} for ${c.take} with ${c.from}`);
          },
        },
      },
    },
  },
  // Dance Partners
  SO12: {
    tasks: {
      // the Socialite picks, then their Current Partner: `k` is where the first pick is in its hand
      present: {
        says: "you and your Current Partner each must choose and pass 1 action card to the other facedown at the same time.",
        options: (g, t) => g.players[t.seat].hand.map((card): Choice => ({ kind: "present", card })),
        apply: {
          present(g, { seat, to, k }, c) {
            g.stack.pop();
            const mine = g.players[seat].hand;
            const i = mine.findIndex((x) => same(x, c.card));
            if (k === undefined) return void g.stack.push({ t: "present", seat: to, to: seat, k: i });
            const theirs = g.players[to].hand;
            const [a] = mine.splice(i, 1);
            const [b] = theirs.splice(k, 1);
            mine.push(b);
            theirs.push(a);
            g.glimpsed.push({ by: to, of: seat, cards: [b] }, { by: seat, of: to, cards: [a] });
            g.log?.(`${to} and ${seat} pass each other a card`);
          },
        },
      },
    },
  },
  // The Mighty Do What they Will
  BO10: {
    counts: {
      says: "The Tyrant ambition now also counts Weapon icons.",
      adds: (g, seat, a) => (a === "tyrant" && g.halls ? g.weapons(g.players[seat]) : 0),
      icon: (g, a, suit) => a === "tyrant" && suit === "weapon" && g.halls,
    },
  },
  // Council Seat, High Council Seat, and Prime Council Seat
  CO02: {
    deals: {
      says: "Shape Policy (Summit): With a Rival First Regent's consent, flip this card and change or keep the Imperial Policy.",
      taker: true,
      offers(g, from, to, out) {
        if (!g.agreed && g.first === from) for (const policy of g.permits(to)) out.push({ a: "shape", policy });
      },
    },
  },
  CO08: {
    deals: {
      says: "Shape Policy (Summit): Flip this card and change or keep the Imperial Policy, with the First Regent's consent, or any Rival Regent's consent if you called the Summit.",
      taker: true,
      offers(g, from, to, out) {
        if (!g.agreed && (g.first === from || (g.regent[from] && g.stack.findLast((x) => x.t === "talks")?.caller === to))) for (const policy of g.permits(to)) out.push({ a: "shape", policy });
      },
      // the First Regent may be its player
      alone(g, seat, t, out) {
        if (!g.agreed && g.first === seat) for (const policy of g.permits(seat)) out.push({ kind: "shape", policy });
      },
    },
  },
  CO19: {
    deals: {
      says: "Shape Policy (Summit): With a Rival Regent's consent, flip this card and change or keep the Imperial Policy.",
      taker: true,
      offers(g, from, to, out) {
        if (!g.agreed && g.regent[from]) for (const policy of g.permits(to)) out.push({ a: "shape", policy });
      },
    },
  },
  // Council Privilege
  CO09: {
    deals: {
      says: [
        "Forgive (Summit): Flip a Regent Probate title to Imperial Regent, with their consent.",
        "Honor (Summit): Replace an Imperial Regent title with Senior Regent, with their consent, unless they became an Imperial Regent this Summit.",
      ],
      taker: true,
      offers(g, from, to, out) {
        if (!g.regent[from]) return;
        if (g.probate[from]) out.push({ a: "pardon" });
        else if (!g.senior[from] && !g.stack.findLast((x) => x.t === "talks")?.pardoned?.includes(from)) out.push({ a: "honor" });
      },
      // the title may be its player's
      alone(g, seat, t, out) {
        if (!g.regent[seat]) return;
        if (g.probate[seat]) out.push({ kind: "pardon" });
        else if (!g.senior[seat] && !t.pardoned?.includes(seat)) out.push({ kind: "honor" });
      },
    },
  },
  // Council Inquisitor
  CO03: {
    deals: {
      says: "Administer (Summit): Once per Summit, steal a resource from the Imperial Trust, ignoring frozen, with a Rival Regent's consent.",
      taker: true,
      offers(g, from, to, out) {
        if (g.regent[from] && !g.stack.findLast((x) => x.t === "talks")?.audited && g.first !== null && g.first !== to && !g.guarded(g.first))
          for (const resource of new Set(g.trust)) if (!g.entrusted(to, g.first, resource)) out.push({ a: "audit", resource });
      },
    },
    crisis: [{ says: "Take 1 Favor from a Regent's supply.", holder: (g, seat) => g.stack.push({ t: "tribute", seat }) }],
    tasks: {
      tribute: {
        says: "Take 1 Favor from a Regent's supply.",
        options(g, t) {
          const out = g.players.flatMap((q, from): Choice[] => (from !== t.seat && g.regent[from] && q.agents ? [{ kind: "tribute", from }] : []));
          return out.length ? out : null;
        },
        apply: {
          tribute(g, t, c) {
            g.stack.pop();
            g.favor(c.from, t.seat);
          },
        },
      },
    },
  },
  // Comms Jamming
  SP02: {
    initiative: { says: JAM, passed: (g, seat) => (!g.jammed && g.stack.some((t) => t.t === "lead") ? { t: "jam", seat } : undefined) },
    tasks: {
      jam: {
        says: JAM,
        options: () => [{ kind: "stop" }, { kind: "jam" }],
        apply: {
          jam(g, t) {
            g.log?.(`${t.seat} plays SP02`);
            g.stack.pop();
            g.jammed = true;
          },
        },
      },
    },
  },
  // Finder
  SP08: { powers: [FINDER] },
  // Whisperers
  SP07: {
    // with Finder too, their player picks the order (RULINGS.md): the burial waits while Finder's power is on offer
    shuns: { says: BURIED, declare: "tyrant", goes: "bury", waits: (g, seat) => (g.has(seat, "SP08") ? { t: "whisper", seat } : undefined) },
    actions: [whisper("SP07")],
    powers: [
      {
        says: BURIED,
        on: "declare",
        offers: (g, t, id, out) => g.stack.some((x) => x.t === "whisper") && !t.done.includes("SP08") && FINDER.offers(g, t, "SP08", []) && out.push({ kind: "use", card: id }),
        does(g, t) {
          g.stack = g.stack.filter((x) => x.t !== "whisper");
          g.inters(t.seat, "SP07");
        },
      },
    ],
    tasks: { whisper: { says: BURIED, auto: (g, t) => g.inters(t.seat, "SP07") } },
  },
  // Spies
  SP03: {
    prelude: prelude({
      says: "Once in Prelude, you may infiltrate: spend a resource to place a Spy on a matching Guild card held by a Rival with no Spy.",
      kind: "infiltrate",
      offers: (g, seat, card, i, out) => void (!g.infiltrated && g.infiltrable(seat, out)),
      does(g, seat, c) {
        const turn = g.turn!;
        g.infiltrated = true;
        turn.preludes++;
        if (c.slot !== undefined) turn.spent.push(g.vacate(seat, c.slot));
        g.infiltrate(seat, c.from, c.card);
      },
    }),
    kit: {
      crisis: [
        {
          says: "Players steal Guild cards (unless Protected) with spies, returning them.",
          // Secret War exposes them instead
          holder: (g, seat) => g.spies && !g.court.some(({ card }) => card.id === "SP05" || card.id === "SP06") && g.stack.push({ t: "heist", seat }),
        },
      ],
    },
    tasks: {
      heist: {
        says: "Players steal Guild cards (unless Protected) with spies, returning them.",
        // stealing Sworn Guardians first bares the holder's other cards
        options(g) {
          const from = g.players.findIndex(({ guild }) => guild.some((c) => c.id === "BC22" && c.spy !== undefined) && guild.some((c) => c.id !== "BC22" && c.spy !== undefined && c.keys));
          return from < 0 ? null : [true, false].map((first): Choice => ({ kind: "heist", from, first }));
        },
        apply: {
          heist(g, t, c) {
            const { guild } = g.players[c.from];
            const i = guild.findIndex((x) => x.id === "BC22");
            if (c.first) return g.pinch(guild[i].spy!, c.from, i);
            g.stack.pop();
            g.heist();
          },
        },
        auto: (g) => g.heist(),
      },
    },
  },
  // Violent Rhetoric
  BO05: {
    crisis: [{ says: "The player with initiative must declare Warlord or Tyrant.", does: (g) => g.stack.push({ t: "declare", seat: g.initiative, ambitions: ["warlord", "tyrant"], must: true }) }],
    secured: [
      { says: "Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck.", does: (g, seat) => g.stack.push({ t: "propaganda", seat, search: true }) },
      { says: "Shuffle this into the Court deck.", goes: "shuffle" },
    ],
    tasks: { propaganda: { says: "Steal a Weapon card, take one from the discard pile, or search and take one from the Court deck.", ...PROPAGANDA } },
    court: { says: "Players may declare Warlord or Tyrant with any card number.", declare: ["warlord", "tyrant"] },
  },
  // The Builder, the Explorer, the Priest, and the Ancestor
  HE08: { taken: { says: "When taken, gain 1 Material.", does: (g, seat) => g.gain(seat, "material") } },
  HE09: { taken: { says: "When taken, gain 1 Fuel.", does: (g, seat) => g.gain(seat, "fuel") } },
  HE12: { taken: { says: "When taken, gain 1 Relic.", does: (g, seat) => g.gain(seat, "relic") } },
  HE13: { taken: { says: "When taken, gain 1 Psionic.", does: (g, seat) => g.gain(seat, "psionic") } },
  // The Monarch
  HE10: {
    taken: { says: "When taken, you may influence each card in the Court (not fewer).", does: (g, seat) => g.stack.push({ t: "heed", seat, card: "HE10", done: [] }) },
    tasks: { heed: HEED },
  },
  // The Warrior
  HE11: {
    taken: { says: "When taken, you may build a ship at each Loyal starport (not fewer).", does: (g, seat) => g.stack.push({ t: "heed", seat, card: "HE11", done: [] }) },
    tasks: { heed: HEED },
  },
  // The Herald's Edicts
  HE02: herald("The Herald must untuck a Herald Guild card and give it to a Rival Regent.", (g, seat, order) => order.filter((s) => s !== seat && g.regent[s])),
  HE03: herald("The Herald must untuck a Herald Guild card and give it to the player with the least Power.", (g, seat, order) => extreme(g, order, false)),
  HE04: herald("The Herald must untuck a Herald Guild card and give it to the player with the most Power.", (g, seat, order) => extreme(g, order, true)),
  HE05: herald("The Herald must untuck a Herald Guild card and give it to any Rival.", (g, seat, order) => order.filter((s) => s !== seat)),
  HE06: herald("The Herald must untuck a Herald Guild card and give it to themself.", (g, seat) => [seat]),
};
