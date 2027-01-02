import { DICE, type Face, type Game, mulberry32, type Of } from "./game.ts";

/** The chance that `dice` roll at least 1, 2, 3… of each symbol, before any reroll. */
export function odds(dice: Record<keyof typeof DICE, number>) {
  const chances = (symbol: keyof Face) => {
    let exactly = [1];
    for (const kind of ["assault", "skirmish", "raid"] as const)
      for (let i = 0; i < dice[kind]; i++) {
        const next = Array<number>(exactly.length + 2).fill(0);
        exactly.forEach((p, n) => DICE[kind].forEach((f) => (next[n + f[symbol]] += p / 6)));
        exactly = next;
      }
    const least = exactly.map((_, n) => exactly.slice(n).reduce((a, p) => a + p, 0));
    return least.slice(1).filter((p) => p > 0);
  };
  return { hit: chances("hit"), building: chances("building"), key: chances("key"), self: chances("self"), intercept: chances("intercept").slice(0, 1) };
}

/** `game` with this battle begun, its dice not rolled yet. */
export function begun(game: Game, seat: number, c: Of<"battle">) {
  const copy = game.clone();
  copy.rng = mulberry32(1);
  copy.act(seat, c);
  return copy;
}
