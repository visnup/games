import type { Choice, Decision, Policy } from "./game.ts";
import { TYPE } from "./map.ts";
import { heuristic, NAMES, type Step, want } from "./players.ts";

type Of<K extends Choice["kind"]> = Extract<Choice, { kind: K }>;

/** The first option of kind `kind` that `ok` accepts. */
function first<K extends Choice["kind"]>(d: Decision, kind: K, ok: (c: Of<K>) => boolean = () => true): number | undefined {
  const i = d.options.findIndex((c) => c.kind === kind && ok(c as Of<K>));
  return i < 0 ? undefined : i;
}

/**
 * Steps for the campaign and its Fates, tried before Medium's, in order. Each one's worth is how much
 * worse `fated` does without it, in one seat against Medium (`scripts/campaign.ts`, 40,000
 * campaigns each, ±0.015 a side). `fated` wins 1.730× a fair share there. Medium wins 0.990×. I
 * measured the C Fate steps' worths before `fate`, when `fated` won 1.053×. I measured `fate` and
 * the dropped steps below before `settle`, when `fated` won 1.379×.
 *
 * Tied, and dropped: Edenguard or Blightkin when we alone lead its planets. The Gate Wraith moving
 * every fresh ship into the Twisted Passage. The Naturalist repairing Blight, drifting fresh Blight
 * into its systems and never battling Blight. The Conspirator naming whoever leads the ambition.
 * The Pacifist never battling (1.365×). Building a starport whenever Medium would otherwise pick at
 * random. Demanding the resource we want most. The Blight Speaker stationing ships where the most
 * Blight is. The Judge anointing the strongest or the weakest Rival. Taking any of these whenever
 * offered, at 1.718×: the Judge setting the agenda, declaring, purging, exiling, parading, placing
 * agents, swapping with Farseers, uprooting, hushing, or leaving the Empire. At 1.730×, securing
 * the Imperial Council, a vox card or a lore card first. The Conspirator plotting on its own color,
 * or on a color nobody plays. Ending a turn whenever no step picks anything. Placing the Flagship, or
 * Escalation's Imperial ship, with our most fresh ships.
 *
 * Lost: the Founder leaving the Empire whenever offered (1.347×). The Magnate calling a Summit
 * whenever it could and exporting in every one (1.358×). The Blight Speaker spawning Blight whenever
 * it could (1.346×). The Partisan seizing whenever it could, with Outrage for the resource it held
 * least (about 1.33×). At 1.588× or 1.718×, taking any of these whenever offered: the Arbiter's
 * bestow (1.433×), alt (1.478×), foiling (1.679×) and liberating (1.675×). Spending a resource whenever no step picks anything (1.456× to 1.522×). Bots
 * never call a Summit.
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
  /**
   * Turn down every Summit proposal and consent. Bots never propose, so this matters only against
   * people, who'd otherwise see any deal accepted half the time.
   */
  answer(g, d) {
    return first(d, "answer", (c) => !c.accept);
  },
  /**
   * An Act's setup: a city before a starport, on the planet whose resource we want most, in the
   * cluster with the fewest buildings. Before `enforce`, `edicts` and `upgrade`, it took `fated` from
   * 1.379× to 1.481×. Then counting Rivals' buildings across the cluster, and not only in the
   * system, took it from 1.560× to 1.588×. Counting Rivals' buildings twice gave 1.572×. A starport first gave 1.351×. Seeking
   * clusters we've built in gave 1.466×. Ignoring them gave 1.461×.
   */
  settle(g, d) {
    let pick: number | undefined;
    let top = -Infinity;
    d.options.forEach((c, i) => {
      if (c.kind !== "settle") return;
      let built = 0;
      for (let s = c.system & ~3; s < (c.system & ~3) + 4; s++) built += g.buildings[s].filter((b) => b).length;
      const x = (c.piece === "city" ? 10 : 0) + want(g, TYPE[c.system]!) - built;
      if (x > top) [pick, top] = [i, x];
    });
    return pick;
  },
  /**
   * The Imperial Council: enforce the Policy we have. Without it, 1.481×. Always changing to War,
   * Peace or Escalation gave 1.467× to 1.470×.
   */
  enforce(g, d) {
    return first(d, "enforce");
  },
  /** Resolve edicts. Without it, 1.495×. Always resolving crises gave 1.473×. */
  edicts(g, d) {
    return first(d, "resolve", (c) => c.what === "edicts");
  },
  /**
   * Upgrade the Flagship whenever we can, with a city. Without it, 1.520×. With a starport first,
   * 1.499×. Upgrades before Armor, or Armor first, tied.
   */
  upgrade(g, d) {
    return first(d, "upgrade", (c) => c.piece === "city") ?? first(d, "upgrade");
  },
  /**
   * The Conspirator: refill the Court with a Guild card of ours to place a Conspiracy whenever we
   * can. Without it, 1.588×.
   */
  scheme(g, d) {
    return first(d, "scheme");
  },
  /** Take a resource from every Free city we raid. Without it, 1.676×. */
  plunder(g, d) {
    return first(d, "plunder");
  },
  /** Pick the Fate whose holders win most often. Without it, 1.056×. */
  fate(g, d) {
    const worth = d.options.map((c) => (c.kind === "fate" ? (WORTH[c.fate] ?? 1) : -1));
    const top = Math.max(...worth);
    return top < 0 ? undefined : worth.indexOf(top);
  },
};

/**
 * Each Fate's picker's wins as a multiple of a fair share, with `fated` picking Fates at random in
 * every seat (40,000 campaigns on 2026-12-07, with every step above, about 15,000
 * picks of each). By player count the order barely changes: the Conspirator leads at 2, 3 and 4
 * players (1.50×, 1.96× and 2.52×). The Overlord moves most (1.12×, 0.95× and 0.68×). A Fates
 * are picked at setup, B Fates after Act I, C Fates after Act II.
 */
const WORTH: Record<string, number> = {
  F23: 2.098,
  F14: 1.392,
  F13: 1.231,
  F3: 1.119,
  F15: 1.103,
  F8: 1.051,
  F6: 1.044,
  F16: 1.027,
  F24: 1.011,
  F1: 1.009,
  F4: 0.991,
  F2: 0.98,
  F7: 0.918,
  F20: 0.909,
  F5: 0.908,
  F21: 0.896,
  F9: 0.864,
  F17: 0.863,
  F22: 0.847,
  F12: 0.833,
  F19: 0.811,
  F11: 0.792,
  F10: 0.736,
  F18: 0.526,
};

/** Medium, with `FATED`'s steps first. `drop` leaves one out, of `FATED`'s or Medium's. */
export const fated = (drop?: string): Policy => heuristic(...Object.entries(FATED).flatMap(([name, step]) => (name === drop ? [] : [step])), ...NAMES.filter((name) => name !== drop));
