import { fated } from "./fated.ts";
import { takeOver } from "./frozen.ts";
import { type Choice, type Decision, type Game, mulberry32, type Policy } from "./game.ts";
import { defaultPolicy } from "./players.ts";
import type { Start } from "./stretches.ts";

const campaignBot = fated();

// A game played by people is its seed and the option picked at every decision, bots' too. The
// state is the game replayed from the seed through those picks, stopped at the next decision
// nobody has made.

/** A game to replay, with each seat's kind of bot, or false for a person, whether it plays with Leaders & Lore (and how many lore cards each) or is a Blighted Reach campaign (and with Campaign Kit One), whether it splits the discard piles, whether its starting resources are `fixed`, its setup card's name, or none for a random one, whether it plays with the second Court deck, whether its Leaders & Lore setup deals the new leaders and artifacts, and its Reach Politics and Feature cards. */
export type Setup = {
  players: number;
  seed: number;
  bots: (string | false)[];
  leaders?: boolean;
  lores?: number;
  campaign?: boolean;
  kit?: boolean;
  split?: boolean;
  fixed?: boolean;
  card?: string;
  vaults?: boolean;
  artifacts?: boolean;
  politics?: string;
  feature?: string;
};

/** A saved game's setup, from its seats: a player's or a bot's. */
export const setup = ({
  seats,
  seed,
  leaders,
  lores,
  campaign,
  kit,
  split,
  fixed,
  card,
  vaults,
  artifacts,
  politics,
  feature,
}: {
  seats: ({ bot: string } | object)[];
  seed: number;
  leaders?: boolean;
  lores?: number;
  campaign?: boolean;
  kit?: boolean;
  split?: boolean;
  fixed?: boolean;
  card?: string;
  vaults?: boolean;
  artifacts?: boolean;
  politics?: string;
  feature?: string;
}): Setup => ({
  players: seats.length,
  seed,
  bots: seats.map((s) => ("bot" in s ? s.bot : false)),
  leaders,
  lores,
  campaign,
  kit,
  split,
  fixed,
  card,
  vaults,
  artifacts,
  politics,
  feature,
});

/**
 * Plays `setup` through `log`, with bots picking for their seats as the player of their kind in
 * `bots`, or the default. Returns the game, the decision it waits on (null once it's over), how
 * many decisions came before it, the bots' picks made past `log`, the seat of the last pick, and
 * the last pick that showed something hidden (a die, a shuffle, a Court card or the hand Farseers looks at), or -1. `onPick` sees
 * each pick before it's made. `from` is where an earlier engine left the game: `log` still counts from
 * the first pick, and `seats` has none of the earlier engine's.
 */
export function replay(setup: Setup, log: number[], bots: Record<string, Policy> = {}, onPick?: (game: Game, d: Decision, choice: Choice) => void, from?: Start) {
  const { game, drawn: draws } = takeOver(setup, from);
  const made: number[] = [];
  let n = from?.n ?? 0;
  let drawn = n - 1;
  let last = -1;
  const seats: number[] = new Array(n);
  let d: Decision | null = game.decision();
  let mark = [draws(), game.courtDeck[0]];
  const hidden = () => {
    const t = game.stack.at(-1);
    return draws() !== mark[0] || game.courtDeck[0] !== mark[1] || (t?.t === "farseers" && t.of !== undefined);
  };
  for (; d; d = game.decision(), n++) {
    if (hidden()) drawn = n - 1;
    let i = log[n];
    if (i === undefined) {
      const kind = setup.bots[d.seat];
      if (!kind) break;
      // on a copy with its own dice, so a bot's random picks don't change the game's
      const copy = () => Object.assign(game.clone(), { rng: mulberry32(setup.seed + n) });
      const fallback = setup.campaign ? campaignBot : defaultPolicy;
      try {
        i = (setup.campaign ? (bots[`campaign ${kind}`] ?? campaignBot) : (bots[kind] ?? defaultPolicy)).choose(copy(), d);
      } catch (e) {
        // a bot that throws mustn't stall the table: Medium picks instead
        console.error(`decision ${n}: the ${kind} bot threw`, e);
        i = fallback.choose(copy(), d);
      }
      made.push(i);
    }
    if (!Number.isInteger(i) || i < 0 || i >= d.options.length) throw new Error(`decision ${n} has no option ${i}`);
    onPick?.(game, d, d.options[i]);
    mark = [draws(), game.courtDeck[0]];
    last = d.seat;
    seats.push(d.seat);
    game.apply(d.options[i]);
  }
  if (hidden()) drawn = n - 1;
  if (n < log.length) throw new Error(`${log.length - n} decisions past the end of the game`);
  return { game, decision: d, n, made, last, drawn, seats };
}

/** How far `g` got, and each seat's Power, as a saved game keeps them. */
export const standing = (g: Game) => ({
  progress: { ...("era" in g && { act: g.era as number }), chapter: g.chapter, round: g.round },
  power: g.players.map((p) => p.power),
});

/**
 * The picks `seat` may take back to, newest first: their own since the last that drew something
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

/**
 * The game and your next decision if you don't seize, and the option that says so, so the board can
 * ask both at once. Null when it isn't your turn next, or when `d` offers more than seizing, like
 * Galactic Bards' declaring.
 */
export function unseized(game: Game, d: Decision | null) {
  const pass = d?.options.findIndex((c) => c.kind === "seize" && !c.card) ?? -1;
  if (!d || pass < 0 || !d.options.every((c) => c.kind === "seize" || c.kind === "outrage")) return null;
  let draws = 0;
  const next = Object.assign(game.clone(), { rng: () => (draws++, 0) });
  next.apply(d.options[pass]);
  const decision = next.decision();
  return !draws && decision?.seat === d.seat && next.turn?.seat === d.seat ? { game: next, decision, pass } : null;
}
