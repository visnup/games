import type { Game } from "../game.ts";
import { BASE_RULES } from "./base.ts";
import { COURT_RULES } from "./court.ts";
import { FATE_RULES } from "./fates.ts";
import { HALLS_RULES } from "./halls.ts";
import type { Rule } from "./rule.ts";
import { VAULTS_RULES } from "./vaults.ts";

/** The records the base game plays. */
export const BASE: Record<string, Rule<Game>> = { ...BASE_RULES, ...VAULTS_RULES };
/** Every record, as a campaign plays them. */
export const RULES: Record<string, Rule> = { ...BASE, ...COURT_RULES, ...FATE_RULES, ...HALLS_RULES };
