# trio

A simulator of Trio. Trio is a card game for 3 to 6 players by Kaya Miyano. Happy Camper and Cocktail Games publish it. The engine has no dependencies beyond `kit/rng.ts`.

The rules are the English rulebook in `rules/trio.pdf`. It comes from a Ukrainian retailer's site (desktopgames.com.ua). The repo ignores `rules/*.pdf`. The engine doesn't have the team variant yet.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the engine (`game.ts`), the rules tests and the engine's readings of the rules.
- [`docs/bots.md`](docs/bots.md): Easy and Medium (`players.ts`), and the strategies and playouts (`strategies.ts`).
- [`docs/online.md`](docs/online.md): the site. It covers Convex, replays and the board.
- `TODO.md` is the plan and the known gaps.
- `HISTORY.md` holds dated results and what lost. New results go there. The docs say only how things stand.
- `README.md` is the strategy guide, as in `../fives`. Medium is its strong player: playouts don't beat the tuned Medium.

## Commands

- `pnpm test` runs the rules tests and the Playwright specs. `node --test 'src/*.test.ts'` runs only the rules tests.
- `pnpm dev` serves the site.
- `node scripts/sim.ts` seats one player (`--test`: `default`, `easy` or `random`) against a `--field` at each `--players` count and `--mode` (`simple`, `spicy`). It prints the win rate by seat. Seat 0 plays first.
- `node scripts/strategies.ts` tables `headToHead` for each strategy by player count.
- `node scripts/bench.ts [games] [strategy]` times games on one core. It prints a checksum of the results to compare before and after.
- `scripts/turns.ts` tables how Medium's turns open and which trios its winners hold. `scripts/decisions.ts` finds where playouts beat Medium's pick. `scripts/chance.ts` fits the playouts' board score.
- `node scripts/charts.ts` draws `charts/` from the README's tables.
