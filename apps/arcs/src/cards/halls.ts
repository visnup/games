import { type Rule, SYMPATHY } from "./rule.ts";

/** The Halls cards' rules, by id. */
export const HALLS_RULES: Record<string, Rule> = {
  // Council Sympathizer
  RA12: { store: { at: SYMPATHY, in: "sympathy", of: "psionic" } },
};
