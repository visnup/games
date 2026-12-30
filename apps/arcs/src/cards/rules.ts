import type { Choice, Game } from "../game.ts";
import { BASE_RULES } from "./base.ts";
import { COURT_RULES } from "./court.ts";
import { FATE_RULES } from "./fates.ts";
import { HALLS_RULES } from "./halls.ts";
import { LEADER_RULES } from "./leaders.ts";
import { LORE_RULES } from "./lore.ts";
import type { Rule } from "./rule.ts";
import { VAULTS_RULES } from "./vaults.ts";

/** The records the base game plays. */
export const BASE: Record<string, Rule<Game>> = { ...BASE_RULES, ...LEADER_RULES, ...LORE_RULES, ...VAULTS_RULES };
/** Every record, as a campaign plays them. */
export const RULES: Record<string, Rule> = { ...BASE, ...COURT_RULES, ...FATE_RULES, ...HALLS_RULES };
/** A card whose record adds each kind of choice. Where several cards add one kind, any of them carries it out. */
export const ADDED: Partial<Record<Choice["kind"], string>> = {};
for (const [id, rule] of Object.entries(RULES)) for (const x of [...(rule.actions ?? []), ...(rule.kit?.actions ?? [])]) if (x.does) ADDED[x.kind] = id;
/** The kinds of choice that records add. */
export const KINDS = Object.keys(ADDED) as Choice["kind"][];
