// The lore cards. A campaign plays them the same way.
import { AMBITIONS } from "../cards.ts";
import { AGENT, CRATES, DICE, face, type Game, RAID, SHIP, standard, STARPORT } from "../game.ts";
import { isGate, name, type Resource, SLOTS, TYPE } from "../map.ts";
import type { Choice } from "../game.ts";
import { play, type Rule } from "./rule.ts";

/** Gate Ports and Gate Stations: a `piece` on each gate that has none. */
const gates = (g: Game, seat: number, piece: "city" | "starport", out: Choice[]) => {
  if (!g.players[seat][piece === "city" ? "cities" : "starports"]) return;
  g.buildings.forEach((bs, s) => !g.blocked[s] && isGate(s) && g.founds(s, seat) && !bs.some((b) => b?.kind === piece) && out.push({ kind: "build", system: s, piece }));
};

const clears = (name: string, ...outrage: Resource[]) => ({ says: `You may discard this to clear your ${name} Outrage.`, outrage });

export const LORE_RULES: Record<string, Rule<Game>> = {
  // Tool-Priests
  L01: {
    actions: [
      play({
        says: "Summon (Build): Once per turn, build 1 ship at any city you control.",
        as: "build",
        kind: "build",
        offers(g, seat, out) {
          if (g.turn!.summoned || !g.players[seat].ships) return;
          for (let s = 0; s < g.buildings.length; s++) if (!g.blocked[s] && g.urban(s) && g.controls(s, seat)) out.push({ kind: "build", system: s, piece: "ship", summon: true });
        },
      }),
    ],
  },
  // Galactic Rifles
  L02: {
    actions: [
      play({
        says: "Fire Rifles (Battle): Like in a battle, choose a system and collect skirmish dice for fresh Loyal ships there, choose a defender in an adjacent system, roll the collected dice, and deal 1 hit to the defender per hit rolled.",
        as: "battle",
        kind: "rifles",
        offers(g, seat, out) {
          // a campaign's Twisted Passage is past the map: no rifles fire into it or out of it
          for (let s = 0; s < g.systems; s++) if (g.fresh[s][seat]) for (const target of g.adj[s]) if (target < g.systems) for (const defender of g.targets(seat, target)) g.fires(seat, s, target, defender, out);
        },
        does(g, seat, c) {
          const dice = c.dice ?? Math.min(6, g.shots(seat, c.system));
          let hits = 0;
          for (let i = dice; i > 0; i--) hits += DICE.skirmish[g.die("skirmish")].hit;
          g.log?.(`${seat} fires rifles from ${name(c.system)} at ${c.defender} in ${name(c.target)}: ${hits} hit${hits === 1 ? "" : "s"}`);
          g.battle = { attacker: seat, defender: c.defender, system: c.target, roll: face(""), razed: [], fresh: true, assaults: 0, assault: null };
          g.battle.roll.hit = hits;
          g.stack.push({ t: "fought" }, { t: "outrage" }, { t: "volley" });
          if (dice && g.visionary(seat)) g.stack.push({ t: "reroll", seat, max: dice, hits, blanks: dice - hits });
        },
      }),
    ],
  },
  // Mirror Plating
  L04: {
    battle: {
      says: "When you defend in battle, add 1 intercept to the attacker’s roll if they rolled any number of assault dice.",
      rolled(g, seat, b) {
        if (seat === b.defender && b.assaults) b.roll.intercept++;
      },
    },
  },
  // Signal Breaker
  L06: {
    battle: {
      says: "When attacking in battle, if all attacking ships are fresh at the start of the battle, you ignore 1 intercept you roll.",
      rolled(g, seat, b) {
        if (seat === b.attacker && b.fresh && b.roll.intercept) b.roll.intercept--;
      },
    },
  },
  // Hidden Harbors
  L05: {
    building: { says: "You always build ships fresh.", ships: "fresh" },
    battle: { says: "When defending in battle, the attacker cannot collect raid dice if you have a fresh defending starport.", harbors: (g, seat, s) => g.port(seat, s) },
  },
  // Ancient Holdings
  L13: { slot: { says: "This card has one resource slot with a raid cost of 4 keys." } },
  // Railgun Arrays
  L12: {
    battle: {
      says: "When defending in battle, before the attacker collects dice, they must take 1 hit if any Loyal defending ships are fresh.",
      braces(g, seat, c) {
        if (!g.fresh[c.system][seat]) return;
        g.log?.(`${seat} uses L12`);
        return { t: "hits", on: "attacker", n: 1 };
      },
    },
  },
  // Predictive Sensors
  L15: {
    battle: {
      says: "When defending in battle, before the attacker collects dice, you may move any number of fresh Loyal ships from systems adjacent to the battle system into it.",
      braces: (g, seat, { system }) => (g.adj[system].some((x) => g.fresh[x][seat]) ? { t: "sensors", seat, system, done: [] } : undefined),
    },
  },
  // Repair Drones
  L07: {
    fought: {
      says: "After you battle as the attacker, repair 1 Loyal attacking ship.",
      after: (g, seat, c, attacker) => (seat === attacker && !c.cadre ? { t: "drones" } : undefined),
      drills: (g, seat, s, attacks) => attacks && g.damaged[s][seat] > 0,
    },
  },
  // Sprinter Drives
  L03: { moving: { says: "When you move fresh Loyal ships, you may move any of them one more time.", again: true } },
  // Gate Ports
  L08: {
    moving: {
      says: "When Rival ships take a move into a gate you control with a fresh Loyal starport, capture 1 agent of that Rival.",
      entered(g, seat, by, c) {
        if (isGate(c.to) && g.port(seat, c.to)) for (const o of g.sails(by, c)) if (o !== seat) g.capture(seat, o);
      },
    },
    actions: [play({ says: "You may build starports on gates, max 1 per gate.", as: "build", kind: "build", offers: (g, seat, out) => gates(g, seat, "starport", out) })],
  },
  // Cloud Cities
  L09: {
    actions: [
      play({
        says: ["You may build cities on planets outside their building slots, max 1 per planet.", "This costs 1 resource of the planet type."],
        as: "build",
        kind: "build",
        offers(g, seat, out) {
          const p = g.players[seat];
          if (!p.cities) return;
          g.buildings.forEach((bs, s) => {
            if (g.blocked[s] || !SLOTS[s] || bs.length !== SLOTS[s] || !g.founds(s, seat)) return;
            const r = g.planet(s)!;
            // the slots that cost a raid different keys, since losing a resource doesn't rearrange the rest
            const loyal = g.loyal(seat, r);
            const slots = p.slots
              .flatMap((x, i) => (x && (x === r || loyal) && !p.slots.some((y, j) => j < i && y === x && RAID[j] === RAID[i]) ? [i] : []))
              .concat(g.stores(seat).filter((slot) => loyal || g.loot(seat, slot) === r));
            for (const slot of slots) out.push({ kind: "build", system: s, piece: "city", cloud: true, ...((slots.length > 1 || slot >= CRATES || p.slots[slot] !== r) && { slot }) });
          });
        },
      }),
    ],
  },
  // Living Structures
  L10: {
    actions: [
      play({
        says: "Nurture (Build): Tax a Loyal city.",
        as: "build",
        kind: "nurture",
        offers(g, seat, out) {
          if (!g.taxable(seat)) return;
          for (const [s, slot] of g.dues(seat)) {
            if (g.blocked[s]) continue;
            if (TYPE[s] || !g.gateTypes(s).length) out.push({ kind: "nurture", system: s, slot });
            else for (const as of g.gateTypes(s)) out.push({ kind: "nurture", system: s, slot, as });
          }
        },
        does(g, seat, c, pip) {
          const p = g.players[seat];
          const turn = g.turn!;
          if (g.vaults && !g.buildings[c.system][c.slot]?.damaged && !turn.pillaged && g.has(seat, "KC15")) g.when(seat, "tax", { system: c.system, slot: c.slot });
          g.toll(seat);
          turn.taxed.push(`${c.system}.${c.slot}`);
          g.log?.(`${seat} nurtures ${name(c.system)}`);
          // a gate city without Gate Stations' types gains nothing
          const r = c.as ?? g.planet(c.system);
          if (r) g.gain(seat, r);
          g.attuned(seat, pip);
          if (p.leader) g.taxed(seat, c);
        },
      }),
      play({
        says: "Prune (Repair): Replace a Loyal starport in a slot with a Loyal city or vice versa.",
        as: "repair",
        kind: "prune",
        offers(g, seat, out) {
          const p = g.players[seat];
          g.buildings.forEach((bs, s) => {
            for (let slot = 0; slot < SLOTS[s]; slot++) if (bs[slot]?.owner === seat && (bs[slot]!.kind === "city" ? p.starports : p.cities)) out.push({ kind: "prune", system: s, slot });
          });
        },
        does(g, seat, c) {
          const b = g.buildings[c.system][c.slot]!;
          const city = b.kind === "starport";
          g.replaced(c.system, c.slot);
          g.restore(seat, STARPORT, city ? 1 : -1);
          b.kind = city ? "city" : "starport";
          g.log?.(`${seat} prunes ${name(c.system)} into a ${b.kind}`);
          g.rehome(seat, city ? -1 : 1);
        },
      }),
    ],
  },
  // Gate Stations
  L11: { actions: [play({ says: "You may build cities on gates, max 1 per gate.", as: "build", kind: "build", offers: (g, seat, out) => gates(g, seat, "city", out) })] },
  // Seeker Torpedoes
  L14: {
    rerolls: {
      says: "When attacking in battle, after rolling dice, you may reroll up to 1 assault die for each fresh Loyal attacking ship.",
      of: "assault",
      max: (g, seat) => g.fresh[g.battle!.system][seat],
    },
  },
  // Force Beams
  L16: {
    actions: [
      play({
        says: "Guide (Move): Move any number of any ships (even if not Loyal) from a system with a fresh Loyal starport to an adjacent system, or vice versa, ignoring move modifiers in play areas.",
        as: "move",
        kind: "guide",
        offers(g, seat, out) {
          const crewed = (s: number) => {
            for (let o = 0; o < g.navies(); o++) if (g.ships(s, o) && g.guidable(seat, o, g.ships(s, seat))) return true;
            return false;
          };
          // the Twisted Passage: into it, not out of it (card FAQ)
          for (let s = 0; s < g.buildings.length; s++) {
            if (!g.port(seat, s)) continue;
            for (const x of g.adj[s]) {
              if (crewed(s) && s < g.systems) out.push({ kind: "guide", from: s, to: x });
              if (x < g.systems && crewed(x) && !g.port(seat, x)) out.push({ kind: "guide", from: x, to: s });
            }
          }
        },
        does: (g, seat, c) => g.stack.push({ t: "guide", seat, from: c.from, to: c.to, owner: 0 }),
      }),
    ],
    tasks: {
      // one owner's ships at a time
      guide: {
        says: "Move any number of any ships (even if not Loyal) from a system with a fresh Loyal starport to an adjacent system, or vice versa, ignoring move modifiers in play areas.",
        options(g, t) {
          const out: Choice[] = [];
          for (let o = t.owner; o < g.navies() && !out.length; o++) {
            const [f, d] = [g.fresh[t.from][o], g.damaged[t.from][o]];
            const guide = { kind: "guide", from: t.from, to: t.to, owner: o } as const;
            const loose = g.loose(t.from, o);
            const most = g.guidable(t.seat, o, t.loyal ?? 0);
            if (f + d && most) for (let fresh = 0; fresh <= Math.min(loose, most); fresh++) for (let damaged = 0; damaged <= Math.min(d, most - fresh); damaged++) out.push({ ...guide, fresh, damaged });
            if (f > loose) for (let fresh = 1; fresh <= f; fresh++) for (let damaged = 0; damaged <= d; damaged++) out.push({ ...guide, fresh, damaged, flagship: true });
          }
          if (!out.length) return null;
          const then = g.paired();
          return then ? out.filter((c) => g.leaves(t.seat, c, then)) : out;
        },
        apply: {
          guide(g, t, c) {
            const o = c.owner!;
            t.owner = o + 1;
            if (o === t.seat) t.loyal = c.fresh! + c.damaged!;
            g.fresh[c.from][o] -= c.fresh!;
            g.damaged[c.from][o] -= c.damaged!;
            g.fresh[c.to][o] += c.fresh!;
            g.damaged[c.to][o] += c.damaged!;
          },
        },
      },
    },
  },
  // Raider Exosuits
  L17: { battle: { says: "When attacking in battle, if there are no defending buildings, you may collect up to 1 raid die.", raid: 1 } },
  // Survival Overrides
  L18: {
    actions: [
      play({
        says: "Martyr (Move): Destroy 1 fresh Loyal ship on the map to destroy 1 ship that is not Loyal in its system, taking it as a Trophy. (Your Loyal ship does not become a Trophy.)",
        as: "move",
        kind: "martyr",
        offers(g, seat, out) {
          for (let s = 0; s < g.fresh.length; s++) {
            if (!g.loose(s, seat)) continue;
            out.push({ kind: "martyr", system: s });
            for (let o = 0; o < g.navies(); o++) {
              if (o === seat) continue;
              if (g.loose(s, o)) out.push({ kind: "martyr", system: s, owner: o });
              if (g.damaged[s][o]) out.push({ kind: "martyr", system: s, owner: o, damaged: true });
            }
          }
        },
        does(g, seat, c) {
          g.fresh[c.system][seat]--;
          if (!g.sink(c.system, seat)) g.perish(seat, 1);
          if (c.owner === undefined) return;
          (c.damaged ? g.damaged : g.fresh)[c.system][c.owner]--;
          if (!g.sink(c.system, c.owner)) g.trophy(seat, c.owner, SHIP);
        },
      }),
    ],
  },
  // Empath's Vision
  L19: {
    clears: clears("Psionic", "psionic"),
    rerolls: {
      says: "While Empath is declared, if you roll any dice (even outside battle), you may reroll any number of them once.",
      of: "any",
      max: (g) => (g.live("empath") ? Infinity : 0),
      outside: true,
    },
  },
  // Empath's Bond
  L20: {
    bonds: { says: "While Empath is declared, you may tax any cities, and build ships and Catapult move with any starports, like they are Loyal.", if: (g) => g.live("empath") },
  },
  // Keeper's Trust
  L21: {
    clears: clears("Relic", "relic"),
    guards: {
      says: "While Keeper is declared, Rivals cannot steal resources from you that are the same as resources they have already.",
      resource: (g, seat, thief, r) => g.live("keeper") && g.owned(thief, r) > 0,
    },
  },
  // Keeper's Solidarity
  L22: {
    guards: {
      says: "While Keeper is declared, Rivals cannot steal Guild cards from you while you have any resources of the same type.",
      card: (g, seat, suit) => g.live("keeper") && g.owned(seat, suit) > 0,
    },
  },
  // Warlord's Cruelty
  L23: {
    clears: clears("Weapon", "weapon"),
    taxes: { says: "While Warlord is declared, you may tax cities that you already taxed this turn.", again: (g) => g.live("warlord") },
  },
  // Warlord's Terror
  L24: {
    prelude: {
      says: "While Warlord is declared, you may spend Trophies in your Prelude, returning them, to influence once for each.",
      offers(g, seat, { id }, i, out) {
        if (g.live("warlord") && g.actions(seat, ["influence"], true).some(standard)) for (const { owner: target, k: slot } of g.taken(seat)) out.push({ kind: "prelude", card: id, target, slot });
      },
      does(g, seat, c) {
        g.relinquish(seat, c.target!, c.slot!);
        g.stack.push({ t: "free", seat, allowed: ["influence"], bare: true });
      },
    },
  },
  // Tyrant's Ego
  L25: {
    clears: clears("Weapon", "weapon"),
    prelude: {
      says: "While Tyrant is declared, you may spend Captives in your Prelude, returning them, to secure once for each.",
      offers(g, seat, { id }, i, out) {
        if (g.live("tyrant") && g.actions(seat, ["secure"], true).some(standard)) for (const { owner: target, k } of g.jailed(seat)) out.push({ kind: "prelude", card: id, target, ...(k === SHIP && { slot: SHIP }) });
      },
      does(g, seat, c) {
        g.parole(seat, c.target!, c.slot ?? AGENT);
        g.restore(c.target!, c.slot ?? AGENT);
        g.stack.push({ t: "free", seat, allowed: ["secure"], bare: true });
      },
    },
  },
  // Tyrant's Authority
  L26: {
    actions: [
      play({
        says: "Annex (Build): While Tyrant is declared, replace any city or starport you control with a Loyal city or starport, respectively.",
        as: "build",
        kind: "annex",
        offers(g, seat, out) {
          const p = g.players[seat];
          if (!g.live("tyrant")) return;
          g.buildings.forEach((bs, s) => !g.blocked[s] && g.controls(s, seat) && bs.forEach((b, slot) => b && (b.kind === "city" ? p.cities : p.starports) && out.push({ kind: "annex", system: s, slot })));
        },
        does(g, seat, c) {
          const b = g.buildings[c.system][c.slot]!;
          g.log?.(`${seat} annexes ${b.owner}'s ${b.kind} at ${name(c.system)}`);
          g.convert(c.system, c.slot, seat);
        },
      }),
    ],
  },
  // Tycoon's Ambition
  L27: {
    prelude: {
      says: "While Tycoon is declared, before taking any other actions, you may discard all of your Material and Fuel to declare exactly 1 undeclared ambition.",
      offers(g, seat, { id }, i, out) {
        if (g.live("tycoon") && !g.turn!.preludes && g.placeable(seat) && g.canDeclare(seat))
          for (const ambition of AMBITIONS) if (!g.live(ambition) && !g.barred(seat, ambition)) out.push({ kind: "prelude", card: id, ambition });
      },
      does(g, seat, c) {
        for (const r of ["material", "fuel"] as const) g.strip(seat, r);
        g.declare(seat, c.ambition!);
      },
    },
  },
  // Tycoon's Charm
  L28: {
    clears: clears("Material and Fuel", "material", "fuel"),
    prelude: {
      says: "While Tycoon is declared, you may discard any number of Material and Fuel to gain 1 resource for each.",
      offers: (g, seat, { id }, i, out) => g.live("tycoon") && g.purse(seat, "material") + g.purse(seat, "fuel") && g.turn!.charmed !== g.means(seat) && out.push({ kind: "prelude", card: id }),
      does(g, seat) {
        g.turn!.charmed = g.means(seat);
        g.stack.push({ t: "charm", seat, n: g.purse(seat, "material") + g.purse(seat, "fuel") });
      },
    },
  },
};
