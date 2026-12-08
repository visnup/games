# trio

A simulator of Trio, a card game for 3 to 6 players by Kaya Miyano, from Happy Camper and Cocktail Games. Node 26 (`.node-version`) runs the TypeScript directly, and the engine has no dependencies beyond `kit/rng.ts`.

The rules are the English rulebook, `rules/trio.pdf`, from a Ukrainian retailer's site (desktopgames.com.ua). The repo ignores `rules/*.pdf`. The team variant isn't in yet.

- `game.ts`: the engine. Card `id` 0 to 35 has `value(id)`, three of each 1 to 12. Hands are ids, lowest first. `where[id]` is the seat holding a card, `MIDDLE` or `TRIO`. `seen[id]` is the turn after the card was last revealed. Cards only ever leave a place, into a trio, so a revealed card's place stays public. `decision()` offers each hand's low and high end and each face-down middle card. `apply(choice)` reveals it, then ends the turn on a mismatch or a trio. `LINKS[v]` are Spicy mode's corner numbers: they add to 7 or differ by 7, so 6, 8 and 9 to 12 each link to one number. A game stops at 1,000 turns without a winner. Only random play gets there.
- `players.ts`: the bots. `View` is what one seat knows: its hand, the cards face up and the earlier reveals it recalls. A hand's known cards are always a run at each end, so its unknown cards are one block, bounded by the known values around it. `chance(c, v)` is the chance a reveal shows `v`: the lowest or highest of the block drawn from the unknown pool, or the pool's share for a middle card. `complete(v, need)` counts sure copies and multiplies the likeliest gambles. `medium()` reveals the card with the best chance of a trio this turn, a winning trio counted 10 times. It leans toward an unknown card on a turn's first reveal (`explore`) and toward known cards after (`later`). In Spicy, it counts a trio's open links (`links`). Medium remembers everything. Easy recalls half.
  Medium is the cost of everything else, since playouts run it for every seat. It tries each reveal in place with `push` and `pop` instead of copying the view, keeps each hand's unknown block up to date, and scores the unknown middle cards once, since they all score the same. A default game takes 0.16 ms at 3 players and 0.44 ms at 6 on one core, from 1.36 and 2.46 before (2026-12-07). Working out each hand's part of `complete` once per value, and only the revealed hand again per option, was slower: 0.25 ms. `node scripts/bench.ts [games] [strategy]` times games on one core and prints a checksum of the results to compare before and after.
- `strategies.ts`: whole-game strategies in `STRATEGIES`, as in `../fives`. `playouts(n)` plays every option out to the end on up to `n` copies with the cards it can't see dealt again (`sample`), everyone on Medium, and takes the one that wins most. It deals each copy once and clones it for every option, with the same random numbers. Its unknown middle cards are alike to it, so one stands for all. Options race in batches of 8 deals and drop out 2 standard errors behind the leader. A 32-deal game takes 155 ms at 3 players and 476 ms at 6 on one core, from 2,695 and 3,815 ms before (2026-12-07). `sample` fills each hand's unknown block only with cards between its known neighbors: the narrowest gaps first, then random swaps that keep every card in its gap. `headToHead` seats one strategy against Medium everywhere else, and `scripts/strategies.ts` tables it by player count.
- `scripts/sim.ts` seats one player (`--test`: `default`, `easy` or `random`) against a `--field` at each `--players` count and `--mode` (`simple`, `spicy`). It prints the win rate by seat, with seat 0 first to play.
- `scripts/turns.ts` tables how Medium's turns open and how its games are won. `scripts/chance.ts` fits `chance`'s weights. `scripts/decisions.ts` finds where playouts beat Medium's pick.
- `README.md` is the strategy guide, as in `../fives`. `node scripts/charts.ts` draws `charts/` from its tables. Medium is its strong player: playouts don't beat the tuned Medium.
- `pnpm test` runs the rules tests and the Playwright specs. `node --test 'src/*.test.ts'` runs only the rules tests. It also plays 300 games and checks that every card is in one place after every decision.
- `TODO.md` is the plan.

## Online

A Next.js (pages router) and Convex app like `../old-kings-crown`'s, at localhost:3070 with `pnpm dev` (`trio` in the parent folder's `.claude/launch.json`). Its local Convex backend is on 3270 and 3271, stored in the ignored `.convex/local/default/config.json`. It isn't deployed yet: it has no Vercel project or Convex production deployment.

- `convex/games.ts`: a game is its seed, its mode and every decision's pick. `decide` checks a person's pick is for the decision the game waits on. When a bot is up, `bots`, an action, picks for the bots up to the next person. Bots are Easy or Medium (the default). Hard comes back once something beats Medium: on 2026-12-08, `playouts(512)` didn't. There's no undo: every reveal shows something hidden.
- `src/replay.ts` replays a game from its seed and picks, and lists every reveal with its result. Bots pick on a copy with a random generator of their own.
- `src/components/Board.tsx` draws the opponents, the middle on a felt, a tray of this turn's cards and your hand. Trio is a memory game, so there's no log and no speed setting: others' reveals step at a fixed pace (`STEP`), and every turn's end waits for Continue before its cards turn back or go to a trio. The bots play on in the meantime, and the page catches up afterward. Only Playwright turns the pacing off, through kit's `step` in localStorage. The middle is a near-square grid, and each card keeps its slot after others leave for trios. A face-down card's value stays out of the page. Spicy mode puts each card's links at its foot. The look is our own Mexican folk-art theme, not the published game's art: papel picado (`Picado.tsx`), serape stripes on the panels, talavera card backs and cream cards with a stitched border. `src/sound.ts` plays the reveals, trios, misses and a win.
- `src/components/Game.spec.ts` deals against bots, reloads, and plays a whole game against Medium.

## Interpretations

These are the engine's readings where the rules leave something open. The user confirmed them on 2026-12-07.

- A player can't stop revealing. The turn ends only on a mismatch or a trio.
- Seat 0 goes first.
- With one card left in a hand, the engine offers only its low end.
- Equal cards in a hand are interchangeable. The lowest reveals the first of them.
