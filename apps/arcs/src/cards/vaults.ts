import { RIOTS, type Rule, STRIKES } from "./rule.ts";

/** Lost Vaults' Court cards, by id. The base game carries out their When Revealed and When Secured. */
export const VAULTS_RULES: Record<string, Rule> = {
  // War Propaganda
  KC26: { court: { says: "Players may declare Warlord with any card number.", declare: ["warlord"] } },
  // Peace Talks
  KC27: { court: { says: "Players may declare Empath with any card number.", declare: ["empath"] } },
  // Tax Riots
  KC28: { court: RIOTS },
  // Starport Strikes
  KC29: { court: STRIKES },
  // Sweeping Protests
  KC30: { court: { says: "When a player declares an ambition, they place the lowest Available marker.", marker: "lowest" } },
  // Keepers' Jubilee
  KC31: { court: { says: "Players may declare Keeper with any card number.", declare: ["keeper"] } },
};
