# TODO

## The plan, 2026-12-08

The goal is a strategy guide in `README.md`, written as in `../fives`. Trio looks like a game that tuned rules cover: after Medium's tuning, playouts on 512 deals gain a point at most, at 3,000 times the cost. So the guide's strong player is Medium, and there's no learned model or Hard bot. The steps:

1. **Medium.** Try cheap rules as options of `medium()`, each against a table of Medium at 40,000 games a player count. Keep what wins, and stop once rules stop paying.
2. **Playouts.** Done: they no longer beat Medium (results below). `scripts/decisions.ts` is there if rule ideas run dry.
3. **The guide's numbers.** Among Medium bots. A short guide is fine: most of the skill is memory, which a guide can't teach. Its questions:
   - The first player's edge: 41% at 3 players against a fair 33% among untuned Medium. Each seat's win rate at 3 to 6 players.
   - What memory is worth: Medium recalling a share of what it sees, against a table of full recall.
   - Whether to start a turn with your own known cards or with cards nobody has seen (`explore`), and what each turn starts with.
   - What revealing your own cards gives away (`own`), and not revealing what an opponent needs (`deny`).
   - Which links to chase in Spicy (`links`).
   - What each rule in the cheat sheet is worth, by dropping it.
4. **`README.md`**, with charts from its own tables.

### Results

- **Step 1, done on 2026-12-08.** Medium's defaults are now `explore` 0.4 (a bonus for an unknown card on the turn's first reveal), `later` just below 0 (later reveals prefer known cards) and `links` 0.5 (Spicy). One tuned Medium against untuned ones, 40,000 games a size (±0.5 points):

  | mode | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | Simple | 37.9% | 27.5% | 21.1% | 17.2% |
  | Spicy | 35.3% | 26.4% | 21.0% | 17.4% |

  `explore` 0.2 tied 0.4. Larger lost: 0.8 got 32.6% at 3 in Simple, and 2 got 26.1%. A bonus on every reveal (`later` = `explore` = 0.1) gained half as much. `win` 3 and 30 both lost. The old Medium stays in `STRATEGIES` as "medium (previous)". A game still takes 0.15 ms at 3 players.
- **Rules that lost, 2026-12-08,** against the tuned Medium at 40,000 games a size (±0.5 points). `own`, a penalty for revealing your own cards, changed nothing at 0.02 or 0.1 in either mode. `deny`, a penalty for revealing a card that would win an opponent the game, tied at 0.1, lost about half a point at 0.5, and lost 2 to 4 points at 2. Both are gone from `medium()`. Step 1 is done.
- **What memory is worth:** Medium recalling a share of earlier reveals, each a coin flip, against full recall. 40,000 games a size:

  | recall | Simple 3 (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) | Spicy 3 | 4 | 5 | 6 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | 0 | 2.0% | 1.4% | 1.3% | 1.0% | 4.8% | 2.5% | 1.6% | 0.9% |
  | 0.25 | 4.7% | 3.2% | 2.8% | 2.2% | 9.1% | 4.9% | 3.4% | 2.3% |
  | 0.5 (Easy) | 11.1% | 6.8% | 6.1% | 5.1% | 16.3% | 9.7% | 7.0% | 5.1% |
  | 0.75 | 21.8% | 14.0% | 11.8% | 9.8% | 25.1% | 16.9% | 12.9% | 10.0% |
  | 0.9 | 28.2% | 19.8% | 16.2% | 13.9% | 29.6% | 21.3% | 16.9% | 13.5% |
- **Who wins by seat,** among tuned Medium bots, 100,000 games a size (±0.5 to ±0.7 points a seat), first player first:

  | mode | 3 players | 4 | 5 | 6 |
  | --- | --- | --- | --- | --- |
  | Simple | 37% 33% 30% | 26% 26% 25% 23% | 20% 22% 21% 19% 18% | 17% 18% 17% 16% 15% 16% |
  | Spicy | 35% 33% 32% | 25% 26% 24% 24% | 20% 21% 21% 19% 19% | 17% 17% 17% 16% 15% 16% |

  The first player's edge at 3 in Simple fell from 41% among untuned Medium to 37%. From 4 players on, the seats are within about 2 points of fair. A game lasts 13 to 16 turns.
- **Playouts, against the tuned Medium, 2,000 games a size in Simple (±2 points at 3 players):**

  | strategy | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | turn 32 | 31.5% | 21.9% | 17.9% | 14.6% |
  | lap 32 | 29.1% | | | |
  | two laps 128 | 32.4% | 23.8% | 19.9% | 16.1% |
  | playouts 32 | 24.1% | 17.9% | 13.4% | 11.6% |
  | playouts 128 | 31.0% | 22.9% | 18.9% | 16.6% |
  | playouts 512 | 33.0% | 22.9% | 20.6% | 15.0% |

  Playouts no longer beat Medium, and scoring by `chance` early doesn't help. Anchored playouts keep Medium's pick unless another option ends 2 standard errors ahead. They gain a point at most, inside the noise:

  | strategy | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | anchored lap 128 | 35.2% | 24.9% | 21.4% | 18.2% |
  | anchored 128 | 32.5% | 23.1% | 20.9% | 16.9% |
  | anchored 512 | 35.6% | 23.4% | 20.9% | 17.9% |

  An anchored game costs 0.45 s at 3 players and 1.5 s at 6 on one core.

## 1. The engine

Done on 2026-12-07: Simple and Spicy modes for 3 to 6 players. 11 tests pass.

- The team variant, for 4 or 6: partners opposite, all cards dealt, one swap at the start and after each opposing trio.

## 2. Medium

Started on 2026-12-07. Against a table of Medium, at 4,000 games a size, Easy wins about a third of a fair share. Random wins almost never.

- Medium ignores what its reveals tell opponents. Try holding back its own cards, and not revealing cards an opponent needs for a winning trio.
- The first player wins 41% of 3-player simple games against a fair 33%. Check it among tuned Medium bots.

## 3. Playouts

Against the untuned Medium on 2026-12-07, 1,000 games each in Simple (±3.0 points at 3 players, ±2.3 at 6), `playouts` won 29.6%, 35.9% and 38.1% at 3 players on 32, 128 and 512 deals, and 13.5%, 15.2% and 19.5% at 6. Against the tuned Medium they gain nothing (see Results).

## 4. Online

Done on 2026-12-08: a Next.js and Convex app at localhost:3070, with Easy and Medium bots. See `CLAUDE.md`.

- Deploy it: a Vercel project rooted at `apps/trio` and a Convex production deployment.
- Hard, once a player beats Medium. `playouts(512)` was Hard until it stopped beating the tuned Medium.
