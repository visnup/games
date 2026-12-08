import { type Choice, type Decision, Game, mulberry32, type Policy } from "./game.ts";
import { defaultPolicy } from "./players.ts";

// A game played by people is its seed and the option picked at every decision, bots' too. The
// state is the game replayed from the seed through those picks, stopped at the next decision
// nobody has made.

/** A game to replay, with each seat's kind of bot, or false for a person. */
export type Setup = { players: number; seed: number; bots: (string | false)[] };

/** A saved game's setup, from its seats: a player's or a bot's. */
export const setup = ({ seats, seed }: { seats: ({ bot: string } | object)[]; seed: number }): Setup => ({
  players: seats.length,
  seed,
  bots: seats.map((s) => ("bot" in s ? s.bot : false)),
});

/**
 * Plays `setup` through `log`, with bots picking for their seats as the player of their kind in
 * `bots`, or the default. Returns the game, the decision it waits on (null once it's over), how
 * many decisions came before it, the bots' picks made past `log`, and the game's log lines.
 * `onPick` sees each pick before it's made.
 */
export function replay(setup: Setup, log: number[], bots: Record<string, Policy> = {}, onPick?: (game: Game, d: Decision, choice: Choice) => void) {
  const lines: string[] = [];
  const game = new Game({ players: setup.players, rng: mulberry32(setup.seed), log: (line) => lines.push(line) });
  const made: number[] = [];
  let n = 0;
  let d: Decision | null = game.decision();
  for (; d; d = game.decision(), n++) {
    let i = log[n];
    if (i === undefined) {
      const kind = setup.bots[d.seat];
      if (!kind) break;
      // on a copy with its own dice, so a bot's random picks don't change the game's
      const copy = game.clone();
      copy.rng = mulberry32(setup.seed + n);
      copy.log = undefined;
      i = (bots[kind] ?? defaultPolicy).choose(copy, d);
      made.push(i);
    }
    if (!Number.isInteger(i) || i < 0 || i >= d.options.length) throw new Error(`decision ${n} has no option ${i}`);
    onPick?.(game, d, d.options[i]);
    game.apply(d.options[i]);
  }
  if (n < log.length) throw new Error(`${log.length - n} decisions past the end of the game`);
  return { game, decision: d, n, made, lines };
}
