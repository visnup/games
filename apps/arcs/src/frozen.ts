import { load, save } from "./board.ts";
import { Campaign } from "./campaign.ts";
import { type Choice, type Decision, Game, mulberry32 } from "./game.ts";
import { setups } from "./map.ts";
import type { Setup } from "./replay.ts";

// What `pnpm freeze` bundles into `engines/`. Those files never change, so `play` and `save` have to
// keep their signatures for good. No bots here: a saved game holds their picks.

export { save };

/** A new game of `setup`. */
export const begin = (setup: Setup, rng: () => number): Game => {
  const game = setup.campaign
    ? new Campaign({ players: setup.players, rng, split: setup.split, kit: !!setup.kit, halls: !!setup.halls })
    : new Game({
        players: setup.players,
        rng,
        setup: setups(setup.players).find((s) => s.name === setup.card),
        leaders: setup.leaders,
        lores: setup.lores,
        split: setup.split,
        fixed: !!setup.fixed,
        vaults: setup.vaults,
        artifacts: setup.artifacts,
        politics: setup.politics,
        feature: setup.feature,
      });
  game.exact = true;
  return game;
};

/** Where one engine leaves a game for the next: its board, and how many dice its seed has given. */
export type Handoff = { board: string; draws: number };

/** A new game of `setup`, or the one another engine left, and how many dice it has drawn. */
export function takeOver(setup: Setup, from?: Handoff) {
  const dice = mulberry32(setup.seed);
  let draws = 0;
  const rng = () => (draws++, dice());
  const game = begin(setup, from ? mulberry32(0) : rng);
  if (from) {
    load(game, from.board).rng = rng;
    while (draws < from.draws) rng();
  }
  return { game, drawn: () => draws };
}

/** Plays `picks` from the start of `setup`, or from where another engine left it. `onPick` sees each pick before it's made. */
export function play(setup: Setup, picks: number[], from?: Handoff, onPick?: (game: Game, d: Decision, choice: Choice) => void) {
  const { game, drawn } = takeOver(setup, from);
  let decision = game.decision();
  for (const [n, i] of picks.entries()) {
    const choice = decision?.options[i];
    if (!choice) throw new Error(`decision ${n} has no option ${i}`);
    onPick?.(game, decision!, choice);
    game.apply(choice);
    decision = game.decision();
  }
  return { game, decision, leave: (): Handoff => ({ board: save(game), draws: drawn() }) };
}
