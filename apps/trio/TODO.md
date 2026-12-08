# TODO

## 1. The engine

Done on 2026-12-07: Simple and Spicy modes for 3 to 6 players. 11 tests pass.

- The team variant, for 4 or 6: partners opposite, all cards dealt, one swap at the start and after each opposing trio.

## 2. Medium

Started on 2026-12-07. Against a table of Medium, at 4,000 games a size, Easy wins about a third of a fair share. Random wins almost never.

- Medium ignores what its reveals tell opponents. Measure revealing unknown cards before its own known ones, and which card to reveal once a turn can't succeed.
- Spicy mode values every non-winning trio at 1. Count its open links, and deny trios that would win for an opponent.
- The first player wins 41% of 3-player simple games against a fair 33%. Check it among stronger bots.

## 3. Hard

As in `../fives`: playouts are the upper bound and the labels, and Hard is a learned model trained on them in rounds.

- Started on 2026-12-07: `playouts` in `strategies.ts`. Against a table of Medium, 1,000 games each in simple mode (±3.0 points at 3 players, ±2.3 at 6):

  | deals | 3 players (fair 33.3%) | 6 players (fair 16.7%) |
  | --- | --- | --- |
  | 32 | 29.6% | 13.5% |
  | 128 | 35.9% | 15.2% |
  | 512 | 38.1% | 19.5% |

  Too few deals lose to Medium: the best of a dozen noisy scores is mostly noise. Try 2,048 deals, and a lower-variance score than win or lose, such as fives' `chance` after a lap.
- `scripts/decisions.ts`: where playouts clearly prefer another reveal than Medium's.
- The learned model: `learned.ts`, `dataset.ts`, `learn.py` and `round.sh`, copied from `../fives`.

## 4. Online

Done on 2026-12-08: a Next.js and Convex app at localhost:3070, with Easy, Medium and Hard bots. See `CLAUDE.md`.

- Deploy it: a Vercel project rooted at `apps/trio` and a Convex production deployment.
- Hard is `playouts(512)` for now. Swap in the learned model once it beats that.
