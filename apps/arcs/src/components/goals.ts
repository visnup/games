import OBJECTIVES from "../objectives.json" with { type: "json" };
import { FATE_NAMES, kitCard } from "../describe.ts";

/** The objective cards Campaign Kit One changes, by Fate and Act. */
const KIT: Record<string, string> = {
  "F1|1": "F101B",
  "F7|1": "F701B",
  "F3|2": "F312B",
  "F10|2": "F1001B",
  "F12|3": "F1208B",
  "F25|1": "CO01B",
  "F25|2": "CO07B",
  "F25|3": "CO17B",
  "F26|1": "RA01B",
  "F26|2": "RA11B",
  "F26|3": "RA18B",
  "F28|2": "BO01B",
  "F28|3": "BO09B",
  "F29|2": "SP01B",
  "F29|3": "SP09B",
  "F27|2": "SO01B",
  "F27|3": "SO11B",
  "F31|3": "HE01B",
  "F30|3": "MA01B",
};

/** A Fate's objective in Act `act`, as its card words it, with its title in `***`. */
export const objective = (fate: string, act: number, kit = false): string | undefined =>
  (kit ? kitCard(KIT[`${fate}|${act}`])?.text : undefined) ?? (OBJECTIVES as Record<string, Record<string, string>>)[FATE_NAMES[fate]]?.[act];

/** An objective's title, like "Form One Body, One Mind". */
export const title = (text: string) =>
  text
    .split("\n")
    .map((line) => line.match(/^(?:\*{3})?([^*•]+)/)?.[1])
    // the Councilor's "You cannot advance your objective as an Outlaw." comes before its title
    .find((x) => x && !/[^.]\.$/.test(x));

/** An A or B Fate's two grand ambitions, in the order `Campaign.grand` answers. */
export const goals = (fate: string) =>
  (objective(fate, 3) ?? objective(fate, 3, true)!)
    // the new Fates' titles have no stars, and their ambitions have bullets
    .replace(/^\*{3}.+?\*{3}\s*|^[^*•]+\n(?=•)/, "")
    .replace(/^• /gm, "")
    .replace(/\*{3}/g, "")
    .split(/\n|(?<=\.) /)
    .filter((x) => !x.endsWith("..."))
    .slice(0, 2);
