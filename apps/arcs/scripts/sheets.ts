/**
 * Source sheets for `funnel.ts`, one file a Fate in `sheets/`: each way the Fate's objective advances
 * in an Act, from its card text. A source names the `Campaign` method that calls `advance` (`at`),
 * optionally only under a choice kind or task (`via`), the event that gives it a chance (`trigger`),
 * and the chain of links that must hold at the trigger for it to pay. `per` is the most spaces one
 * trigger could give if every link held, read off the card. A link's `grant` makes it true, for `--grant`.
 */
import { readdirSync } from "node:fs";
import { declaring, leads, type Sheets } from "./sheets/links.ts";

export type { Link, Source, Trigger } from "./sheets/links.ts";

const dir = new URL("./sheets/", import.meta.url);
export const SHEETS: Sheets = Object.assign(
  {},
  ...(await Promise.all(
    readdirSync(dir)
      .filter((f) => /^F\d+\.ts$/.test(f))
      .map(async (f) => (await import(new URL(f, dir).href)).default as Sheets),
  )),
);

/** A sheet that waits on leading an ambition also shows where declaring it waits. */
for (const sources of Object.values(SHEETS)) if (sources.some((s) => s.links.includes(leads))) sources.push(declaring);
