# History

What trio's work tried and measured, by date. `CLAUDE.md` says only how things stand.

## 2026-12-07: the engine and the first Medium

- I built the engine with Simple and Spicy modes for 3 to 6 players. 11 tests passed.
- Against a table of Medium at 4,000 games a size, Easy won about a third of a fair share. Random won almost never.
- The first player won 41% of 3-player simple games against a fair 33%.
- Against the untuned Medium, 1,000 games each in Simple (±3.0 points at 3 players, ±2.3 at 6), `playouts` won 29.6%, 35.9% and 38.1% at 3 players on 32, 128 and 512 deals. It won 13.5%, 15.2% and 19.5% at 6.

## 2026-12-07: speed pass

- Medium took a default game from 1.36 ms to 0.16 ms at 3 players, and from 2.46 ms to 0.44 ms at 6, on one core. It now tries each reveal in place with `push` and `pop`. It keeps each hand's unknown block up to date. It scores the unknown middle cards once.
- One attempt worked out each hand's part of `complete` once per value. It redid only the revealed hand per option. That was slower: 0.25 ms a game.
- `playouts(32)` went from 2,695 ms to 155 ms a game at 3 players, and from 3,815 ms to 476 ms at 6, on one core. It now deals each copy once and clones it for every option. One unknown middle card stands for all. Options race in batches of 8 deals.

## 2026-12-08: no Hard bot

`playouts(512)` didn't beat Medium. The online game offers no Hard bot until something does.

## 2026-12-08: the strategy guide

The goal was a strategy guide in `README.md`, written as in `../fives`. Trio looked like a game that tuned rules cover: after Medium's tuning, playouts on 512 deals gain a point at most, at 3,000 times the cost. So I made Medium the guide's strong player. I built no learned model and no Hard bot. The steps:

1. **Medium.** Try cheap rules as options of `medium()`, each against a table of Medium at 40,000 games a player count. Keep what wins, and stop once rules stop paying.
2. **Playouts.** They no longer beat Medium (results below).
3. **The guide's numbers.** Among Medium bots. A short guide is fine: most of the skill is memory, which a guide can't teach. Its questions:
   - The first player's edge: 41% at 3 players against a fair 33% among untuned Medium. Each seat's win rate at 3 to 6 players.
   - What memory is worth: Medium recalling a share of what it sees, against a table of full recall.
   - Whether to start a turn with your own known cards or with cards nobody has seen (`explore`), and what each turn starts with.
   - What revealing your own cards gives away (`own`), and not revealing what an opponent needs (`deny`).
   - Which links to chase in Spicy (`links`).
   - What each rule in the cheat sheet is worth, by dropping it.
4. **`README.md`**, with charts from its own tables.

I did steps 1 to 4 on 2026-12-08. The results below record how each step got there.

- **Step 1.** Medium's defaults are now `explore` 0.4 (a bonus for an unknown card on the turn's first reveal), `later` just below 0 (later reveals prefer known cards) and `links` 0.5 (Spicy). One tuned Medium against untuned ones, 40,000 games a size (±0.5 points):

  | mode | 3 players (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) |
  | --- | --- | --- | --- | --- |
  | Simple | 37.9% | 27.5% | 21.1% | 17.2% |
  | Spicy | 35.3% | 26.4% | 21.0% | 17.4% |

  `explore` 0.2 tied 0.4. Larger lost: 0.8 got 32.6% at 3 in Simple, and 2 got 26.1%. A bonus on every reveal (`later` = `explore` = 0.1) gained half as much. `win` 3 and 30 both lost. The old Medium stays in `STRATEGIES` as "medium (previous)". A game still takes 0.15 ms at 3 players.
- **Rules that lost,** against the tuned Medium at 40,000 games a size (±0.5 points). `own`, a penalty for revealing your own cards, changed nothing at 0.02 or 0.1 in either mode. `deny`, a penalty for revealing a card that would win an opponent the game, tied at 0.1, lost about half a point at 0.5, and lost 2 to 4 points at 2. Both are gone from `medium()`.
- **What each rule is worth, by dropping it** from the tuned Medium, against a table of it, 40,000 games a size (±0.5 points):

  | dropped | Simple 3 (fair 33.3%) | 4 (25.0%) | 5 (20.0%) | 6 (16.7%) | Spicy 3 | 4 | 5 | 6 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | `explore` (first reveal on an unknown card) | 30.0% | 21.9% | 18.8% | 16.6% | 32.5% | 23.8% | 19.0% | 16.2% |
  | `later` (then known cards) | 32.0% | 24.9% | 19.7% | 16.8% | 32.4% | 24.8% | 20.0% | 16.9% |
  | `links` | 33.4% | 24.9% | 20.1% | 17.0% | 32.6% | 24.6% | 19.6% | 16.5% |
  | `win` (a winning trio counts 10 times) | 34.6% | 23.9% | 18.0% | 13.3% | 27.6% | 18.4% | 13.5% | 10.7% |
  | all three tuned rules | 29.2% | 21.8% | 18.7% | 16.2% | 31.5% | 23.4% | 19.2% | 16.1% |

  Dropping `win` gains 1.3 points at 3 players in Simple and loses 3.4 at 6. A sweep of `win` against 10, 40,000 games a size:

  | `win` | Simple 3 | 4 | 5 | 6 | Spicy 3 | 4 | 5 | 6 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | 2 | 34.7% | 24.9% | 19.8% | 16.1% | 32.3% | 23.6% | 18.3% | 15.2% |
  | 4 | 34.3% | 25.2% | 20.3% | 16.9% | 33.3% | 25.0% | 19.6% | 16.5% |
  | 20 | 33.0% | 24.2% | 19.5% | 16.4% | 32.9% | 24.9% | 19.9% | 16.7% |
  | 40 | 32.0% | 22.9% | 18.4% | 15.6% | 32.4% | 24.4% | 19.6% | 16.3% |

  Medium now uses 4 in Simple and keeps 10 in Spicy. The tables above were measured with 10 in both.
- **How turns start and games end** among tuned Medium, 40,000 games a size (`scripts/turns.ts`). Each turn's first reveal, its share of turns and how often that turn takes a trio, in Simple:

  | first reveal | 3 players | 4 | 5 | 6 |
  | --- | --- | --- | --- | --- |
  | another's card you don't know | 52.2%, 24% trios | 58.8%, 24% | 65.6%, 27% | 66.0%, 27% |
  | a middle card you don't know | 31.3%, 40% | 26.7%, 46% | 19.9%, 51% | 20.1%, 50% |
  | another's card you know | 7.4%, 71% | 7.5%, 82% | 8.4%, 84% | 8.7%, 82% |
  | your own card | 6.6%, 89% | 5.2%, 94% | 5.0%, 94% | 4.3%, 93% |
  | a middle card you know | 2.5%, 91% | 1.8%, 92% | 1.1%, 92% | 0.9%, 90% |

  Spicy is within a few points, except a start on another's known card takes a trio 58% to 77% of the time. The 7s win 15%, 29%, 47% and 68% of Simple games at 3 to 6 players, and 25%, 33%, 39% and 48% of Spicy's. In Spicy, each other link wins 6% to 11% of games, with no link far ahead.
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

## 2026-12-08: online

I built a Next.js and Convex app at localhost:3070, with Easy and Medium bots.
