# old-kings-crown

A simulator of The Old King's Crown, the base game for 2 to 4 players. Eerie Idol Games published it. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. The engine has no dependencies beyond `kit/rng.ts`.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the rules and card sources, the card data (`cards.ts`), the engine (`game.ts`), the rules tests and the art.
- [`docs/bots.md`](docs/bots.md): Medium (`players.ts`), Hard (`search.ts`) and the scripts that measure them.
- [`docs/online.md`](docs/online.md): the site at crown.visnup.com. It covers Convex, replays, the board and the deploy.
- `RULINGS.md`: the engine's readings where the rules or the cards leave something open. Add each new reading there.
- `TODO.md` is the plan and the known gaps.
- `HISTORY.md` holds what was tried and measured. The docs say only how things stand.
- `README.md` is the strategy guide for players.

## Commands

- `node --test 'src/*.test.ts'` runs the rules tests. `pnpm test` runs them, then the Playwright specs in `src/components/Game.spec.ts` against `pnpm dev`.
- `pnpm dev` serves the site with its local Convex backend (`old-kings-crown` in `.claude/launch.json`).
- `node scripts/sim.ts --test <player> --field <player>` prints one player's win rate against a field.
- `node scripts/bench.ts [n] [default|random]` times games on one core and hashes their results. A speedup must leave the hash alone.
- `scripts/art.sh` builds `public/art/` from `tts/`.
