# fives

A simulator of Fives for 3 or 4 players. Fives is a card game from CMYK's Magenta line, designed by Taiki Shinzawa. The engine has no dependencies beyond `kit/rng.ts`.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the cards and the engine (`cards.ts`, `game.ts`), its speed, the rules and the engine's readings of them.
- [`docs/bots.md`](docs/bots.md): the strategies (`strategies.ts`), Hard's model (`learned.ts`), the rounds that fit it and the scripts.
- [`docs/loop.md`](docs/loop.md): the goals, and the steps that turn a candidate rule into a better Medium.
- [`docs/online.md`](docs/online.md): the site at fives.visnup.com. It covers replays, the review, Convex, the board and the deploy.
- `TODO.md` is the plan and the known gaps.
- `HISTORY.md` holds what the work tried and measured. New results go there. The docs say only how things stand.
- `README.md` is the strategy guide for players.

## Commands

- `node --test 'src/*.test.ts'` runs the rules as tests. `pnpm test` runs them, then Playwright.
- `pnpm dev` serves the site (`fives` in `.claude/launch.json`).
- `node scripts/sim.ts` plays default games. `node scripts/variants.ts` measures variants against a field.
- `node scripts/bench.ts [games] [default|learned|rollout|playouts]` times games on one core and prints a checksum. A speedup must leave the checksum alone.
- `scripts/round.sh N` runs round N. `node scripts/status.ts` shows its progress (`status` in `.claude/launch.json`).
