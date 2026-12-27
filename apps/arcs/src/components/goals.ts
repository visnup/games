import OBJECTIVES from "../objectives.json" with { type: "json" };
import { FATE_NAMES, kitCard } from "../describe.ts";

/** The objective cards Campaign Kit One changes, by Fate and Act. */
const KIT: Record<string, string> = { "F1|1": "F101B", "F7|1": "F701B", "F3|2": "F312B", "F10|2": "F1001B", "F12|3": "F1208B" };

/** A Fate's objective in Act `act`, as its card words it, with its title in `***`. */
export const objective = (fate: string, act: number, kit = false): string | undefined =>
  (kit ? kitCard(KIT[`${fate}|${act}`])?.text : undefined) ?? (OBJECTIVES as Record<string, Record<string, string>>)[FATE_NAMES[fate]]?.[act];

/** An objective's title, like "Form One Body, One Mind". */
export const title = (text: string) => text.match(/^\*{3}(.+?)\*/)?.[1];

/** An A or B Fate's two grand ambitions, in the order `Campaign.grand` answers. */
export const goals = (fate: string) =>
  objective(fate, 3)!
    .replace(/^\*{3}.+?\*{3}\s*/, "")
    .replace(/\*{3}/g, "")
    .split(/\n|(?<=\.) /)
    .filter((x) => !x.endsWith("..."))
    .slice(0, 2);
