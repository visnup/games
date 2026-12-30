import { AMBITIONS } from "../cards.ts";
import type { Game } from "../game.ts";
import { DISCARD, RIOTS, type Rule, STRIKES } from "./rule.ts";

/** Lost Vaults' Court cards, by id. */
export const VAULTS_RULES: Record<string, Rule<Game>> = {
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
};
