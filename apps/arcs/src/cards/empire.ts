import type { Rule } from "./rule.ts";

/** The Empire's Laws, by rule number. Every Regent follows them. */
export const EMPIRE_RULES: Record<string, Rule> = {
  // Presence Law
  "14.1.2": {
    cannot: [
      {
        says: "In systems with Loyal pieces, they control the system if it is Empire-controlled and can take actions with Imperial ships there",
        law: "presence",
        command: (g, seat, s) => s !== undefined && !g.present(s, seat),
      },
    ],
  },
  // Movement Law
  "14.2.1": {
    cannot: [
      {
        says: "Regents can only move 1 Imperial ship for each Loyal ship they are moving along with them at the same time to the same system.",
        law: "movement",
        convoy: (loyal) => loyal,
      },
    ],
  },
  // Truce Law
  "14.3.1": {
    cannot: [
      {
        says: ["Regents cannot harm Imperial ships except for hits they take as attacking ships in battle", "they cannot harm or tax Rival Regents in systems with Imperial ships."],
        law: "truce",
        harm: (g, seat, owner, s) => g.regent[seat] && (owner === g.E || (g.regent[owner] && g.truced(s))),
      },
      { says: "they cannot harm or tax Rival Regents in systems with Imperial ships.", law: "truce", levy: (g, seat, owner, s) => g.regent[seat] && g.regent[owner] && g.truced(s) },
    ],
  },
};
