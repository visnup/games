import { COLORS, name } from "./cards.ts";
import { defaultPolicy, type Game, type Move, moves, mulberry32, type Policy } from "./game.ts";
import { CHEAT_SHEET } from "./read.ts";
import { type Choice, replay, resolve, type Setup } from "./replay.ts";
import { sample } from "./strategies.ts";

/** A decision a player made, with each option's chance of winning when played out. */
export type Reviewed = { n: number; battle: number; kind: Choice["kind"]; chose: string; hint: string; options: { label: string; win: number }[] };

/** A decision from a game among Hard bots, with each option's chance of winning when everyone plays on as Hard (`scripts/puzzles.ts`). `step` is the one Medium's pick came from. */
export type Puzzle = { setup: Setup; log: Choice[]; seat: number; kind: "move" | "color"; options: { label: string; win: number }[]; hard: string; medium: string; step?: string; se?: number };

/** A puzzle's best option. */
export const top = (p: Puzzle) => p.options.reduce((a, b) => (b.win > a.win ? b : a));

/** Whether `p` practices `rule`, a cheat sheet rule: Medium's step for it picks the best option. `chip` is picking a chip, and `beyond` is where Medium misses the best. */
export function practices(p: Puzzle, rule?: string) {
  if (!rule) return true;
  if (rule === "chip") return p.kind === "color";
  if (rule === "beyond") return p.medium !== top(p).label;
  return p.kind === "move" && p.medium === top(p).label && !!p.step && !!CHEAT_SHEET[rule]?.includes(p.step as never);
}

/** The deals each option is played out on in a game's review: fewer with Hard bots, which cost 20 times as much a game. */
export const deals = (setup: Setup) => (setup.bots.includes("learned") ? 200 : 400);

export const label = (m: Move) => (m ? (m.take ? `Bait for the ${name(m.take)}` : name(m.card)) : "pass");

/**
 * Every decision `seat` made in `log`, each option played out to the end on `deals` deals of the
 * cards they couldn't see, the same deals for every option. Each bot plays as its kind in `bots`,
 * or the default player, and everyone else as the default. `seat` plays on as the default too,
 * unless `self`, when it plays as its own kind. With `part: [i, k]`, only every `k`th decision
 * from the `i`th, so `k` workers can share the review.
 */
export function* review(...args: Parameters<typeof reviewing>): Generator<Reviewed> {
  for (const r of reviewing(...args)) if (r) yield r;
}

/** `review()`, pausing with `undefined` after every deal played out, so a page can share its thread. */
export function* reviewing(
  setup: Setup,
  log: Choice[],
  seat: number,
  { deals = 400, bots = {}, part = [0, 1], self = false }: { deals?: number; bots?: Record<string, Policy>; part?: [number, number]; self?: boolean } = {},
): Generator<Reviewed | undefined> {
  const people = { ...setup, bots: setup.bots.map(() => false as const) };
  const policies = setup.bots.map((b, i) => ((i !== seat || self) && b && bots[b]) || defaultPolicy);
  let mine = 0;
  for (const [n, choice] of log.entries()) {
    if (choice.seat !== seat || mine++ % part[1] !== part[0]) continue;
    const { game } = replay(people, log.slice(0, n));
    const p = game.players[seat];
    // an old game's pass with no cards, which replay() skips
    if (choice.kind !== "color" && !p.hand.length) continue;
    const rng = mulberry32(n + 1);
    const seeds = Array.from({ length: deals }, () => Math.floor(rng() * 2 ** 32));
    function* odds(before: (g: Game) => void, move?: Move) {
      let w = 0;
      for (const s of seeds) {
        const g = sample(game, p, mulberry32(s), policies);
        before(g);
        w += +(g.run(move).winner === seat);
        yield;
      }
      return w / deals;
    }
    function* options<T>(each: readonly T[], label: (t: T) => string, before: (t: T) => (g: Game) => void, move?: (t: T) => Move) {
      const all = [];
      for (const t of each) all.push({ label: label(t), win: yield* odds(before(t), move?.(t)) });
      return all;
    }
    const battle = game.fighting ? game.battles : game.battles + 1;
    if (choice.kind === "move")
      yield {
        n,
        battle,
        kind: "move",
        chose: label(resolve(game, p, choice)),
        hint: label(defaultPolicy.move(game, p)),
        options: yield* options(
          moves(game, p),
          label,
          () => () => {},
          (m) => m,
        ),
      };
    else if (choice.kind === "color")
      yield {
        n,
        battle,
        kind: "color",
        chose: choice.color,
        hint: defaultPolicy.color(game, p),
        options: yield* options(
          COLORS,
          (c) => c,
          (c) => (g) => (g.color = c),
        ),
      };
    else
      yield {
        n,
        battle,
        kind: "dump",
        chose: String(choice.dump),
        hint: String(defaultPolicy.dump(game, p)),
        // the decision comes partway through passing, before the turn moves on
        options: yield* options([false, true], String, (dump) => (g) => {
          if (dump) g.pile.push(...g.players[seat].hand.splice(0));
          g.next();
        }),
      };
  }
}
