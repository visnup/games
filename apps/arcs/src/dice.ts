import type { Choice, DICE } from "./game.ts";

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
