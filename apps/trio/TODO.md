# TODO

## The plan, 2026-12-08

The goal is a strategy guide in `README.md`, written as in `../fives`. The guide needs a strong player whose games show good play. So the steps run in this order, each measured against the noise before the next:

1. **Medium.** Try cheap rules as options of `medium()`, each against a table of Medium at 40,000 games a player count: reveal cards you don't know over ones you do, weigh a winning trio differently, and in Spicy value trios by their open links. Keep what wins. Medium is also the rollout player, so a stronger Medium makes playouts stronger.
2. **Playouts.** Make them cheaper and steadier: score a playout by `chance` after a lap instead of playing to the end, and try 2,048 deals. Table them against Medium.
3. **`scripts/decisions.ts`.** Where playouts clearly prefer another reveal than Medium's. Turn what repeats into rules for step 1.
4. **The learned model.** `dataset.ts`, `learn.py`, `learned.ts` and `round.sh` from `../fives`: features of each option, labels from playouts, trees, in rounds. Hard becomes it once it beats `playouts(512)`.
5. **The guide's numbers.** Among Hard bots: who wins by seat, what reveals each turn starts with, own cards against others' and the middle, what each rule in the cheat sheet is worth by dropping it, and Spicy's links.
6. **`README.md`**, with charts from its own tables.

### Results

- **Step 1, done on 2026-12-08.** Medium's defaults are now `explore` 0.4 (a bonus for an unknown card on the turn's first reveal), `later` just below 0 (later reveals prefer known cards) and `links` 0.5 (Spicy). One tuned Medium against untuned ones, 40,000 games a size (±0.5 points):

  | mode | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | Simple | 37.9% | 27.5% | 21.1% | 17.2% |
  | Spicy | 35.3% | 26.4% | 21.0% | 17.4% |

  `explore` 0.2 tied 0.4. Larger lost: 0.8 got 32.6% at 3 in Simple, and 2 got 26.1%. A bonus on every reveal (`later` = `explore` = 0.1) gained half as much. `win` 3 and 30 both lost. The old Medium stays in `STRATEGIES` as "medium (previous)". A game still takes 0.15 ms at 3 players.
- **Step 2, against the tuned Medium, 2,000 games a size in Simple (±2 points at 3 players):**

  | strategy | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | turn 32 | 31.5% | 21.9% | 17.9% | 14.6% |
  | lap 32 | 29.1% | | | |
  | two laps 128 | 32.4% | 23.8% | 19.9% | 16.1% |
  | playouts 32 | 24.1% | 17.9% | 13.4% | 11.6% |
  | playouts 128 | 31.0% | 22.9% | 18.9% | 16.6% |
  | playouts 512 | 33.0% | 22.9% | 20.6% | 15.0% |

  Playouts no longer beat Medium, and scoring by `chance` early doesn't help. Online Hard is no stronger than Medium. Next: anchored playouts, which keep Medium's pick unless another option is 2 standard errors ahead.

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

Done on 2026-12-08: a Next.js and Convex app at localhost:3070, with Easy and Medium bots. See `CLAUDE.md`.

- Deploy it: a Vercel project rooted at `apps/trio` and a Convex production deployment.
- Hard, once a player beats Medium. `playouts(512)` was Hard until it stopped beating the tuned Medium.
