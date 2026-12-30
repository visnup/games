// The lore cards. A campaign plays them the same way.
import { DICE, face, type Game, SHIP } from "../game.ts";
import { name } from "../map.ts";
import { play, type Rule } from "./rule.ts";

export const LORE_RULES: Record<string, Rule<Game>> = {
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
  },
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
};
