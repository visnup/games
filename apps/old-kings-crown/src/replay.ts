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
 * many decisions came before it, the bots' picks made past `log`, the game's log lines, each
 * pick's seat, and the last pick that showed something hidden, or -1. `onPick` sees each pick
 * before it's made.
 */
export function replay(setup: Setup, log: number[], bots: Record<string, Policy> = {}, onPick?: (game: Game, d: Decision, choice: Choice) => void) {
  const lines: string[] = [];
  const dice = mulberry32(setup.seed);
  let draws = 0;
  const game = new Game({ players: setup.players, rng: () => (draws++, dice()), log: (line) => lines.push(line) });
  const made: number[] = [];
  const seats: number[] = [];
  let n = 0;
  let drawn = -1;
  let d: Decision | null = game.decision();
  let mark = seen(game, draws);
  for (; d; d = game.decision(), n++) {
    if (seen(game, draws) !== mark) drawn = n - 1;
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
    mark = seen(game, draws);
    seats.push(d.seat);
    game.apply(d.options[i]);
  }
  if (seen(game, draws) !== mark) drawn = n - 1;
  if (n < log.length) throw new Error(`${log.length - n} decisions past the end of the game`);
  return { game, decision: d, n, made, lines, seats, drawn };
}

/** What changes when a pick shows something hidden: a die or shuffle, a draw, a Kingdom Card turned up, a card revealed, or Bids revealed. */
function seen(g: Game, draws: number) {
  let up = 0;
  for (const r of g.regions) for (const s of r) if (s.up) up++;
  return `${draws} ${g.kdeck.length} ${g.players.map((p) => p.deck.length)} ${up} ${g.stack.some((t) => t.t === "resolveBids")}`;
}

/**
 * The picks `seat` may take back to, newest first: their own since the last that showed something
 * hidden, with only bots' picks between them and now. `bots` is the setup's.
 */
export function undoTo({ game, n, drawn, seats }: ReturnType<typeof replay>, seat: number, bots: Setup["bots"]) {
  const out: number[] = [];
  if (game.over) return out;
  for (let k = n - 1; k > drawn; k--) {
    if (seats[k] === seat) out.push(k);
    else if (!bots[seats[k]]) break;
  }
  return out;
}
