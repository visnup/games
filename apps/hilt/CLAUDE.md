# hilt

A simulator of Hilt. Hilt is a card game for 3 to 6 players from CMYK's Magenta line, designed by Dominique Ehrhard. The engine has no dependencies beyond `kit/rng.ts`.

The rules are the How to Play booklet in `rules/hilt.pdf`, from BoardGameGeek. Neither PDF in `rules/` is committed. The booklet's last page has the card list and each fate card's rule.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the cards, the engine (`game.ts`), the rules in brief and the engine's readings of the booklet.
- [`docs/bots.md`](docs/bots.md): Easy, Medium and Hard, playouts, the learned model, its rounds, the analysis scripts and the loop that improves the bots.
- [`docs/online.md`](docs/online.md): the site at hilt.visnup.com.
- `TODO.md` is the plan and the known gaps.
- `HISTORY.md` holds what was tried and measured. New results go there. The docs say only how things stand.
- `README.md` is the strategy guide for players.

## Commands

- `node --test 'src/*.test.ts'` runs the rules tests and the replay, read, review and Hard tests. `pnpm test` runs those, then the Playwright specs.
- `pnpm dev` serves the site at localhost:3020 (`hilt` in `.claude/launch.json`).
- `node scripts/sim.ts --n 100000 --players 4` prints wins by seat among Medium bots.
- `scripts/round.sh N` runs round N. `node scripts/status.ts` shows its progress at localhost:3021.
- `ROUND=tN bash ../../packages/kit/queue.sh bash scripts/tables.sh` reruns the README's tables. `node scripts/charts.ts` redraws `charts/` from them.

## Conventions

- Don't edit `src/` while a round runs. Its workers load those files.
- A script with exports guards its main code with `if (import.meta.main)`.
