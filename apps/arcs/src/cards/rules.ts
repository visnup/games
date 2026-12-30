import { COURT_RULES } from "./court.ts";
import { FATE_RULES } from "./fates.ts";
import { HALLS_RULES } from "./halls.ts";
import type { Rule } from "./rule.ts";
import { VAULTS_RULES } from "./vaults.ts";

export const RULES: Record<string, Rule> = { ...COURT_RULES, ...FATE_RULES, ...HALLS_RULES, ...VAULTS_RULES };
