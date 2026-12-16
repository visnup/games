# monopoly-deal

A simulator of Hasbro's Monopoly Deal card game, in the vein of `../../../magical-athlete`. The engine has no dependencies.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the rule sheets, the cards (`cards.ts`), the engine and the default player (`game.ts`), the rules worth knowing and the engine's readings of what the sheet leaves open.
- [`docs/bots.md`](docs/bots.md): the strategies (`strategies.ts`), improving the default player, the analysis scripts, the learned player (`learned.ts`), datasets and rounds, and the rules for long runs.
- [`docs/online.md`](docs/online.md): the site. It covers replays, Convex, the review, the `/learn` pages and the puzzles.
- `TODO.md` is the plan: checking the model first, then the analysis.
- `HISTORY.md` holds what we tried and measured, and how the numbers came to be. New results go there. The docs say only how things stand.
- `README.md` is what the simulator has shown so far.

## Commands

- `node --test 'src/*.test.ts'` runs the rules and the replays as tests. `pnpm test` runs those, then the Playwright specs.
- `node scripts/sim.ts --n 100000 --players 4` prints wins by seat.
- `pnpm dev` serves the site with its local Convex backend.
- `scripts/round.sh N` runs round N + 1 of the learned player. `node scripts/status.ts` shows its progress.
- `scripts/tables.sh` reruns the README's tables after the default player changes. `node scripts/charts.ts` redraws the charts from them.

## Conventions

- Scripts that run in `parallel`'s workers guard their main code with `if (import.meta.main)`.
- Adopt a change to `defaultPolicy` only beyond the noise: ±0.3 points at 100,000 games. Then rerun the README's tables and refit `chance` (`scripts/chance.ts`).
- Don't edit `src/` or what it imports while a round runs: its workers load those files.
