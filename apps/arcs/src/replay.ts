import type { Campaign } from "./campaign.ts";
import { fated } from "./fated.ts";
import { takeOver } from "./frozen.ts";
import { type Choice, type Decision, type Game, mulberry32, type Policy } from "./game.ts";
import { defaultPolicy, sensible } from "./players.ts";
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
  halls?: boolean;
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
  halls,
  split,
  fixed,
  card,
  vaults,
  artifacts,
  politics,
  feature,
}: Omit<Setup, "players" | "bots"> & { seats: ({ bot: string } | object)[] }): Setup => ({
  players: seats.length,
  seed,
  bots: seats.map((s) => ("bot" in s ? s.bot : false)),
  leaders,
  lores,
  campaign,
  kit,
  halls,
  split,
  fixed,
  card,
  vaults,
  artifacts,
  politics,
  feature,
});

/** What `seat` can't see: cards in rivals' hands, in decks, face down or scrapped, and a campaign's secrets. */
function secrets(g: Game, seat: number) {
  const known = new Set<object>([...g.seen, ...((g as Partial<Campaign>).glimpsed ?? g.trove?.peeks ?? []).filter((x) => x.by === seat || x.by < 0).flatMap((x) => x.cards)]);
  const t = g.stack.at(-1);
  if (t?.t === "farseers" && t.seat === seat && t.of !== undefined) for (const x of g.players[t.of].hand) known.add(x);
  const out = new Set<object>();
  const add = (xs: readonly object[] = []) => xs.forEach((x) => known.has(x) || out.add(x));
  for (const p of g.players) if (p.seat !== seat) add(p.hand);
  for (const x of g.played) if (!x.up && x.seat !== seat) add([x.card]);
  add(g.discard);
  add(g.courtDeck);
  add(g.dropouts ?? []);
  add(g.trove?.creed?.out);
  add(g.trove?.artifacts.filter((a) => a.secret && !a.shown && a.seat !== seat));
  const c = g as Partial<Campaign>;
  add(c.loreDeck);
  add(c.golems?.filter((x) => !x.awake && x.system !== null));
  if (c.fate?.[seat] !== "F23") add(c.plots);
  if (c.fate?.[seat] !== "F12") add(c.rumors?.filter((r) => !r.up && !r.agents[seat]));
  return out;
}

/**
 * Plays `setup` through `log`, with bots picking for their seats as the player of their kind in
 * `bots`, or the default. Returns the game, the decision it waits on (null once it's over), how
 * many decisions came before it, the bots' picks made past `log`, the seat of the last pick, and
 * for each person's seat the last pick that showed it something hidden (a die, a Court card, a rival's card), or -1. `onPick` sees
 * each pick before it's made. `from` is where an earlier engine left the game: `log` still counts from
 * the first pick, and `seats` has none of the earlier engine's.
 */
export function replay(setup: Setup, log: number[], bots: Record<string, Policy> = {}, onPick?: (game: Game, d: Decision, choice: Choice) => void, from?: Start) {
  const { game, drawn: draws } = takeOver(setup, from);
  const made: number[] = [];
  let n = from?.n ?? 0;
  const drawn: number[] = Array(setup.players).fill(n - 1);
  let last = -1;
  const seats: number[] = new Array(n);
  let d: Decision | null = game.decision();
  let mark = [draws(), game.courtDeck[0]];
  // even a wrong guess tells you something
  let guess = false;
  let played = new Set(game.played);
  const people = drawn.flatMap((_, seat) => (setup.bots[seat] ? [] : [seat]));
  // an undo never reaches further back than the last few picks, so only those are worth the time
  const near = () => n >= log.length - 60;
  let unseen = people.map((seat) => (near() ? secrets(game, seat) : null));
  const look = () => {
    const all = guess || draws() !== mark[0] || game.courtDeck[0] !== mark[1];
    const now = people.map((seat) => (near() ? secrets(game, seat) : null));
    const plays = game.played.filter((x) => !played.has(x));
    played = new Set(game.played);
    for (const [i, seat] of people.entries()) if (all || plays.some((x) => x.seat !== seat) || !now[i] || !unseen[i] || [...unseen[i]].some((x) => !now[i]!.has(x))) drawn[seat] = n - 1;
    unseen = now;
  };
  for (; d; d = game.decision(), n++) {
    look();
    let i = log[n];
    if (i === undefined) {
      const kind = setup.bots[d.seat];
      if (!kind) break;
      // on a copy with its own dice, so a bot's random picks don't change the game's
      const copy = () => Object.assign(game.clone(), { rng: mulberry32(setup.seed + n), exact: false });
      // its short list is the start of the game's
      const offered = d.options.some((c) => c.kind === "arrange" || c.kind === "offer") ? { ...d, options: copy().choices(game.stack.at(-1)!)! } : d;
      const fallback = setup.campaign ? campaignBot : defaultPolicy;
      try {
        i = sensible(bots[setup.campaign ? `campaign ${kind}` : kind] ?? fallback).choose(copy(), offered);
      } catch (e) {
        // a bot that throws mustn't stall the table: Medium picks instead
        console.error(`decision ${n}: the ${kind} bot threw`, e);
        i = sensible(fallback).choose(copy(), offered);
      }
      made.push(i);
    }
    if (!Number.isInteger(i) || i < 0 || i >= d.options.length) throw new Error(`decision ${n} has no option ${i}`);
    onPick?.(game, d, d.options[i]);
    mark = [draws(), game.courtDeck[0]];
    guess = ["clue", "foil", "guess"].includes(d.options[i].kind);
    last = d.seat;
    seats.push(d.seat);
    game.apply(d.options[i]);
  }
  look();
  if (n < log.length) throw new Error(`${log.length - n} decisions past the end of the game`);
  return { game, decision: d, n, made, last, drawn, seats };
}

/** How far `g` got, and each seat's Power, as a saved game keeps them. */
export const standing = (g: Game) => ({
  progress: { ...("era" in g && { act: g.era as number }), chapter: g.chapter, round: g.round },
  power: g.players.map((p) => p.power),
});

/**
 * The picks `seat` may take back to, newest first: their own since the last that showed them
 * something hidden, with only bots' picks between them and now. `bots` is the setup's. With `undo`
 * at "any", the only person at the table may take back all of theirs that this engine made.
 */
export function undoTo({ game, n, drawn, seats }: ReturnType<typeof replay>, seat: number, bots: Setup["bots"], undo: "off" | "turn" | "any" = "turn") {
  const out: number[] = [];
  if (game.over || undo === "off") return out;
  if (undo === "any" && bots.filter((b) => !b).length === 1) return seats.flatMap((s, k) => (s === seat ? [k] : [])).reverse();
  for (let k = n - 1; k > drawn[seat]; k--) {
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
