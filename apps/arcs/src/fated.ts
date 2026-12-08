import type { Choice, Decision, Policy } from "./game.ts";
import { heuristic, NAMES, type Step } from "./players.ts";

type Of<K extends Choice["kind"]> = Extract<Choice, { kind: K }>;

/** The first option of kind `kind` that `ok` accepts. */
function first<K extends Choice["kind"]>(d: Decision, kind: K, ok: (c: Of<K>) => boolean = () => true): number | undefined {
  const i = d.options.findIndex((c) => c.kind === kind && ok(c as Of<K>));
  return i < 0 ? undefined : i;
}

/**
 * Steps for the campaign's Fates, tried before Medium's, in order. Each one's worth is how much
 * worse `fated` does without it, in one seat against Medium (`scripts/campaign.ts`, 40,000
 * campaigns each, ±0.014 a side). `fated` wins 1.053× a fair share there, and Medium 0.990×.
 * Tried and dropped, each within the noise: Edenguard or Blightkin when we alone lead its planets,
 * the Gate Wraith moving every fresh ship into the Twisted Passage, and the Naturalist repairing
 * Blight, drifting fresh Blight into its systems and never battling Blight.
 */
export const FATED: Record<string, Step> = {
  /** The Guardian's Green Vault: always freeze. Without it, 1.009×. */
  freeze(g, d) {
    return first(d, "freeze");
  },
  /** The Redeemer's Shatter the Relics: scrap every Relic. Without it, 1.024×. */
  relics(g, d) {
    const ks = d.options.flatMap((c) => (c.kind === "relics" ? [c.k] : []));
    return ks.length ? first(d, "relics", (c) => c.k === Math.max(...ks)) : undefined;
  },
  /** The Survivalist's Building Bunkers: always, capturing a Rival's agent where we can. Without it, 1.033×. */
  bunker(g, d) {
    return first(d, "bunker", (c) => c.rival !== null) ?? first(d, "bunker");
  },
};

/** Medium, with `FATED`'s steps first. `drop` leaves one out. */
export const fated = (drop?: string): Policy => heuristic(...Object.entries(FATED).flatMap(([name, step]) => (name === drop ? [] : [step])), ...NAMES);
