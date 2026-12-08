import { type Choice, type Decision, Game, type Mode, mulberry32, type Policy, value } from "./game.ts";
import { defaultPolicy } from "./players.ts";

// A game played by people is its seed and the option picked at every decision, bots' too. The
// state is the game replayed from the seed through those picks, stopped at the next decision
// nobody has made.

/** A game to replay, with each seat's kind of bot, or false for a person. */
export type Setup = { players: number; mode: Mode; seed: number; bots: (string | false)[] };

/** A saved game's setup, from its seats: a player's or a bot's. */
export const setup = ({ seats, seed, mode }: { seats: ({ bot: string } | object)[]; seed: number; mode: Mode }): Setup => ({
  players: seats.length,
  mode,
  seed,
  bots: seats.map((s) => ("bot" in s ? s.bot : false)),
});

/** A reveal as it happened: whose turn, what was revealed and from where, and how the turn stood after. */
export type Reveal = { turn: number; seat: number; choice: Choice; value: number; result: "more" | "miss" | "trio" };

/**
 * Plays `setup` through `log`, with bots picking for their seats as the player of their kind in
 * `bots`, or the default. Returns the game, the decision it waits on (undefined once it's over),
 * how many decisions came before it, the bots' picks made past `log`, and every reveal.
 */
export function replay(setup: Setup, log: number[], bots: Record<string, Policy> = {}) {
  const game = new Game({ players: setup.players, mode: setup.mode, rng: mulberry32(setup.seed) });
  const made: number[] = [];
  const reveals: Reveal[] = [];
  let n = 0;
  let d: Decision | undefined = game.decision();
  for (; d; d = game.decision(), n++) {
    let i = log[n];
    if (i === undefined) {
      const kind = setup.bots[d.seat];
      if (!kind) break;
      // on a copy with its own dice, so a bot's random picks don't change the game's
      const copy = game.clone();
      copy.rng = mulberry32(setup.seed + n);
      i = (bots[kind] ?? defaultPolicy).choose(copy, d);
      made.push(i);
    }
    if (!Number.isInteger(i) || i < 0 || i >= d.options.length) throw new Error(`decision ${n} has no option ${i}`);
    const c = d.options[i];
    const v = value(game.next(c));
    const turn = game.turns;
    const trios = game.trios[d.seat].length;
    game.apply(c);
    reveals.push({ turn, seat: d.seat, choice: c, value: v, result: game.trios[d.seat].length > trios ? "trio" : game.revealed.length ? "more" : "miss" });
  }
  if (n < log.length) throw new Error(`${log.length - n} decisions past the end of the game`);
  return { game, decision: d, n, made, reveals };
}
