import { ARSENAL, HOARD, LEAGUE, type Rule, VAULT, WELL } from "./rule.ts";

/** The Fate cards' rules, by id. */
export const FATE_RULES: Record<string, Rule> = {
  // Well of Empathy
  F1403: { store: { at: WELL, in: "well", of: "psionic", takes: ["psionic"] } },
  // Pirate Hoard
  F1202: { store: { at: HOARD, in: "hoard" } },
  // Merchant League
  F302: { store: { at: LEAGUE, in: "league", frozen: () => true } },
  // Arsenal Keepers
  F1503: { store: { at: ARSENAL, in: "arsenal", of: "weapon", frozen: () => true, takes: ["weapon"] } },
  // Green Vault: frozen for whoever knows it. What they froze stays with them, thawed, once the card leaves (F2002 FAQ)
  F2002: { store: { at: VAULT, in: "vault", held: (g, seat) => g.keeper === seat, frozen: (g, seat) => g.knows(seat, "F2002"), takes: ["material", "fuel"] } },
};
