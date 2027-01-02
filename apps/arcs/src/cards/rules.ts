import type { Choice, Game, Task } from "../game.ts";
import { ACTS } from "./acts.ts";
import { ARTIFACT_RULES } from "./artifacts.ts";
import { BASE_RULES } from "./base.ts";
import { COURT_RULES } from "./court.ts";
import { EMPIRE_RULES } from "./empire.ts";
import { FATE_RULES } from "./fates.ts";
import { HALLS_RULES } from "./halls.ts";
import { LEADER_RULES } from "./leaders.ts";
import { LORE_RULES } from "./lore.ts";
import type { Asked, Rule, Tasks } from "./rule.ts";
import { VAULTS_RULES } from "./vaults.ts";

/** The records the base game plays. */
export const BASE: Record<string, Rule<Game>> = { ...BASE_RULES, ...LEADER_RULES, ...LORE_RULES, ...VAULTS_RULES, ...ARTIFACT_RULES };
/** Every record, as a campaign plays them. */
export const RULES: Record<string, Rule> = { ...BASE, ...COURT_RULES, ...FATE_RULES, ...HALLS_RULES, ...EMPIRE_RULES };
/** A card whose record adds each kind of choice. Where several cards add one kind, any of them carries it out. */
export const ADDED: Partial<Record<Choice["kind"], string>> = {};
for (const [id, rule] of Object.entries(RULES)) for (const x of [...(rule.actions ?? []), ...(rule.kit?.actions ?? [])]) if (x.does) ADDED[x.kind] = id;
/** The Empire's Laws, which are in play for everyone in a campaign. */
export const EMPIRE: readonly string[] = Object.keys(EMPIRE_RULES);
/** The card whose Prelude adds each kind of choice beyond "prelude". */
export const PRELUDES: Partial<Record<Choice["kind"], string>> = {};
for (const [id, rule] of Object.entries(RULES)) if (rule.prelude?.kind) PRELUDES[rule.prelude.kind] = id;
/** The base game's cards that can be every player's. */
export const SHARED = Object.keys(BASE).filter((id) => BASE[id].everyone);
/** The kinds of choice that records add. */
export const KINDS = Object.keys(ADDED) as Choice["kind"][];
/** The game a task is looked up for: the base game, a campaign, or a campaign with Campaign Kit One's cards. */
export type Printing = "base" | "campaign" | "kit";
const indexes: Partial<Record<Printing, Record<string, unknown>>> = {};
/** The record entry for each task that a card owns in a game of `printing`. The files load in a circle, so this waits for the first task. */
function index(printing: Printing) {
  const out: Record<string, unknown> = {};
  const based = new Set<string>();
  const own = (tasks: Tasks<never> | undefined, base = false) => {
    for (const [name, entry] of Object.entries(tasks ?? {})) {
      // cards that share a rule quote their own words over one entry
      const { options, apply, auto } = entry;
      const had = out[name] as typeof entry | undefined;
      // a campaign's card takes over from the base game's card of the same name
      const over = based.has(name) && !base;
      if (had && !over && (had.options !== options || had.apply !== apply || had.auto !== auto)) throw new Error(`two records own the task "${name}"`);
      out[name] = entry;
      if (base) based.add(name);
      else based.delete(name);
    }
  };
  for (const rule of Object.values(BASE)) own(rule.tasks, true);
  if (printing === "base") return out;
  for (const [id, rule] of Object.entries(RULES)) if (rule !== BASE[id]) own({ ...rule.tasks, ...(printing === "kit" && rule.kit?.tasks) });
  for (const acts of Object.values(ACTS))
    for (const { setup, objective, resolution } of Object.values(acts)) {
      own(objective?.tasks);
      for (const step of [setup?.steps, setup?.kit?.steps, resolution?.done, resolution?.failed].flat()) own(step?.tasks);
    }
  return out;
}
/** The entry for task `t`, if a card owns it. */
export const owned = <G extends Game>(t: Task, printing: Printing) => (indexes[printing] ??= index(printing))[t.t] as Asked<G, Task["t"]> | undefined;
