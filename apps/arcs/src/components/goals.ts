import OBJECTIVES from "../objectives.json" with { type: "json" };
import { FATE_NAMES } from "../describe.ts";

/** A Fate's objective in Act `act`, as its card words it, with its title in `***`. */
export const objective = (fate: string, act: number): string | undefined => (OBJECTIVES as Record<string, Record<string, string>>)[FATE_NAMES[fate]]?.[act];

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
