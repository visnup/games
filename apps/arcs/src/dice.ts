import type { Campaign } from "./campaign.ts";
import { type Choice, DICE, type Face, type Game } from "./game.ts";

/** A die as it landed. `fresh` is whether the latest pick rolled it, not one before a reroll. */
export type Die = { kind: keyof typeof DICE; face: number; fresh: boolean };

/** The dice on the table after pick `k`, or none when it rolled nothing. A reroll keeps the dice it left alone. */
export function dice(picks: { choice: Choice; lines: string[] }[], k: number): Die[] {
  const { choice: c, lines } = picks[k];
  const rolled = lines.flatMap((l): Die[] => {
    const m = l.match(/^die (assault|skirmish|raid) (\d)$/);
    return m ? [{ kind: m[1] as Die["kind"], face: +m[2], fresh: true }] : [];
  });
  if (!rolled.length || (c.kind !== "torpedo" && c.kind !== "reroll")) return rolled;
  const before = picks.findLastIndex((p, j) => j < k && p.lines.some((l) => l.startsWith("die ")));
  if (before < 0) return rolled;
  const kept = dice(picks, before).map((d) => ({ ...d, fresh: false }));
  const drop = (kind: Die["kind"], n: number, match: (face: number) => boolean) => {
    for (; n > 0; n--) {
      const i = kept.findIndex((d) => d.kind === kind && match(d.face));
      if (i >= 0) kept.splice(i, 1);
    }
  };
  if (c.kind === "reroll") {
    drop("skirmish", c.hits, (f) => f < 3);
    drop("skirmish", c.blanks, (f) => f > 2);
  } else c.dice.forEach((n, face) => drop(c.raid ? "raid" : "assault", n, (f) => (f === 3 ? 2 : f) === face)); // faces 2 and 3 are the same
  return [...kept, ...rolled];
}

/** A battle's roll, and what it does to a Tough piece (Blight, a Bunker or a Cadre) when the attacker has no choice of what to hit. */
export type Tally = Face & { does?: string };

/** What the last dice in `picks` came to in `g`'s battle, once no reroll is left. The engine's own roll halves the hits on Blight. */
export function tally(picks: Parameters<typeof dice>[0], g: Game): Tally {
  const { defender, system: s, roll, guard } = g.battle!;
  const thrown = dice(
    picks,
    picks.findLastIndex((p) => p.lines.some((l) => l.startsWith("die "))),
  );
  const shown = { ...roll, hit: thrown.reduce((n, d) => n + DICE[d.kind][d.face].hit, 0) };
  if (!("bunkers" in g)) return shown;
  const c = g as Campaign;
  let [fresh, damaged] = [c.fresh[s][defender], c.damaged[s][defender]];
  let pairs = roll.hit; // 2 hits each, or 1 with Blight Hunters
  let piece = "Blight";
  if (defender !== c.B) {
    const bunker = c.fate[defender] === "F18" ? c.bunkers.indexOf(s) : -1;
    const cadre = defender === c.F ? c.cadres?.find((x) => x.at === s) : undefined; // earlier engines have none
    const worn = cadre?.worn ?? c.worn?.[bunker];
    if (worn === undefined || guard || (defender < c.n && c.aboard(s, defender)) || c.buildings[s].some((b) => b?.owner === defender)) return shown;
    // ships take hits first, but not a raid's on buildings
    pairs = (Math.max(0, roll.hit - 2 * fresh - damaged) + roll.building) >> 1;
    [fresh, damaged] = worn < 2 ? [1, 0] : [0, 1];
    piece = cadre ? "Cadre" : "Bunker";
  }
  if (!pairs || !(fresh + damaged) || (fresh && fresh + damaged > 1)) return shown;
  const does = fresh ? `${pairs > 1 ? "destroys" : "damages"} 1 fresh ${piece}` : `destroys ${Math.min(pairs, damaged)} damaged ${piece}`;
  return { ...shown, does };
}
