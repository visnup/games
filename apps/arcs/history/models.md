# Hard's models and the search

## Learned models

- A model fit to one round's data alone lost 8 to 18 points to the model before it, on round 2's full-game data and on round 3's alike. So each round fits all the rounds' data.
- Holding out round 3 stopped the fit at 9 trees. Round 3's labels are end-of-chapter playouts, on a smaller scale than round 2's. `round.sh` lists round 2 last, since `learn.py` holds out the last directory.
- 2026-12-05: two independent sets of 16 full-game playouts agreed with a correlation of only 0.35 at 2 players and 0.20 at 4. End-of-chapter playouts on 32 redeals cost 0.4× as much and agreed with full-game ones better than another full-game set did.
- Action round 8 trained on Leaders & Lore games and didn't help the search ([the campaign](campaign.md), Expansions).
- 2026-12-10: the campaign's `value` gained 14 features: the resources of each type in a seat's slots, Favors held and given, the lead over the best Rival in each ambition's count, and the Rivals' fewest and mean objective spaces left. On 1.27M rows its held-out log loss fell from 0.5464 to 0.5341. Its top inputs are the Fate, the Power margin, the player count, the spaces left and the Rivals' fewest. As Hard's leaf, it won 2.905× a fair share against Medium, where the old model won 2.770× (960 campaigns each on the same seeds). Paired by campaign, that's +0.135 (±0.066). Hard won 318, 315 and 302 of 320 at 2, 3 and 4 players, where the old model won 314, 301 and 282.

## Search

### Judging by the chance of winning

On 2026-12-24 the online Hard got a learned judge, `src/chance.ts`. Before, it scored each playout by Power margin plus 10 for a win. Now it scores each one by a seat's chance of winning from the board as the next chapter starts.

The model's rows come from `scripts/basevalues.ts`: 200,000 games of 2 to 5, half of them Hard's and half with Leaders & Lore, 2.0M rows. On the held-out tenth of the games its log loss is 0.4734. A model of players, chapter, Power and margin alone gets 0.5001. Margin is 66% of its gain. Guild cards, ships, initiative and the leads in Tyrant and Warlord come next.

The first fit used 60,000 games of 2 to 4. It changed only the score, against a Hard field (1,000 games each, up to ±3.2 points):

| score of a playout                   | 4 players | 3 players | 2 players | 4, L&L | 3, L&L |
| ------------------------------------ | --------: | --------: | --------: | -----: | -----: |
| margin, plus 10 for a win            |     45.7% |     53.5% |     67.9% |  52.9% |  58.4% |
| chance of winning                    |     55.2% |     66.6% |     73.5% |  60.9% |  68.3% |
| 30 × chance of winning, plus margin  |     55.1% |     64.2% |     73.3% |  59.6% |  63.6% |
| 100 × chance of winning, plus margin |     52.7% |           |           |        |        |

The better judge made two searches pay that lost or tied before. At 3 players against a Hard field (800 games each), a difference is against the first row of its fit, on the same deals:

| what it races                                 | fit    |   win |  difference |
| --------------------------------------------- | ------ | ----: | ----------: |
| top 8 actions                                 | first  | 64.9% |             |
| top 12 actions                                | first  | 62.9% |  -2.0 ± 2.0 |
| the best survivor, not the model's pick       | first  | 61.5% |  -3.4 ± 2.2 |
| 128 redeals                                   | first  | 66.9% |  +2.0 ± 2.2 |
| and the top 4 cards                           | first  | 70.8% |  +5.9 ± 2.3 |
| and the top 6 cards, Hard playing its seat on | first  | 77.6% | +12.8 ± 2.2 |
| and other decisions of up to 6 options        | first  | 71.0% |  +6.1 ± 2.1 |
| and both the top 4 cards and those decisions  | first  | 75.9% | +11.0 ± 2.2 |
| the same                                      | second | 77.9% |             |
| top 8 cards                                   | second | 75.6% |             |
| other decisions of up to 12 options           | second | 79.4% |             |
| top 6 cards, other decisions of up to 30      | second | 78.5% |             |
| top 6 cards, up to 12, the best survivor      | second | 66.4% |             |

These ± are 1 standard error. Hard playing its own seat on took 7 times as long. The online Hard races the top 4 cards and other decisions of up to 12 options.

One seat of it against a table of the Hard before it:

| players | games |   win | fair share |
| ------- | ----: | ----: | ---------: |
| 2       |   600 | 68.3% |      50.0% |
| 3       |   400 | 54.0% |      33.3% |
| 3, L&L  |   400 | 55.5% |      33.3% |
| 4       |   400 | 48.3% |      25.0% |
| 5       |   300 | 36.0% |      20.0% |

The committed version, 1,000 games each. The last row is the Hard before it, on 2,000 games:

| field              | 4 players | 3 players | 2 players |
| ------------------ | --------: | --------: | --------: |
| Hard               |     66.4% |     75.7% |     85.6% |
| Hard, L&L          |     75.7% |     78.5% |     86.1% |
| the league         |     97.6% |     99.6% |     99.8% |
| the league, before |     91.0% |     97.4% |     99.2% |

At a 4-player table with three of it, the person's wait between their picks was 0.5 s at the median, 2.5 s at the 90th percentile and 5.0 s at most (3 games, one core of a busy machine).

### A judge that sees artifacts

On 2026-12-26 the judge got a second model for games with artifacts, `artifactFeatures`. It also sees each leader's worth and who holds each artifact. `basevalues.ts --artifacts` makes its rows. I fit it on 176,000 games in five setups, 1.8M rows. On held-out games with artifacts its log loss is 0.013 lower than the first judge's (0.464 against 0.478). In Leaders & Lore it's 0.002 lower, and in the base game 0.001 higher. So only games with artifacts use it. Naming each Court card changed the loss by less than 0.001.

One seat of online Hard with each judge at the same table, the rest Hard without its search. The two swap seats on every deal:

| players | deals | the new judge | the old one | difference |
| ------- | ----: | ------------: | ----------: | ---------: |
| 2       | 1,092 |         52.2% |       47.8% | +4.4 ± 2.1 |
| 3       |   803 |         47.7% |       44.6% | +3.1 ± 2.3 |
| 4       |   594 |         44.9% |       42.0% | +2.9 ± 2.5 |

Together that's +3.6 ± 1.3 points.

What didn't help: the search always racing Medium's move when it uses a new card changed Hard's pick in 22 of 6,893 decisions that offered one. Racing up to 4 options of every new card changed 134 of 1,283, and Hard playing on from there won no more (+1.1 ± 1.6 points a pick at 2 players, +0.1 ± 2.3 at 4).

On the same day I let the search race the setup's picks, and Hard played each changed pick out 64 times. Racing the Ancient Prophecy's ambition gained 3.0 ± 0.8, 1.4 ± 0.9 and 1.5 ± 1.2 points a changed pick at 2, 3 and 4 players, and it changed about half of them. Hard now races it. Racing leaders in the original Leaders & Lore lost 8.3 ± 2.3 and 6.0 ± 1.6 at 2 and 3 players. Racing the new leaders, lore, what to slip and the Oracle's question didn't beat the noise. An action card or lore was never worth racing: it changed 1 of 481 picks. So Hard still drafts by `WORTH`.

### Before the learned judge

Against a Hard field on 2026-12-06 (1,000 or 2,000 games each):

| player                         | 4 players | 3 players | 2 players |
| ------------------------------ | --------- | --------- | --------- |
| Hard                           | 23.9%     | 32.7%     | 49.2%     |
| top 2 on 16 redeals            | 31.7%     | 43.4%     | 57.8%     |
| top 3 on 32 redeals            | 37.9%     | 48.3%     | 65.3%     |
| top 3 on 64 redeals            | 38.9%     |           |           |
| top 4 on 32 redeals            | 36.4%     |           |           |
| top 5, racing up to 64         | 40.3%     | 49.9%     | 68.9%     |
| that, keeping the model's pick | 42.9%     | 54.8%     | 68.1%     |
| `expert`: that with the top 8  | 47.9%     | 55.5%     | 72.0%     |
| that with the top 12           | 48.0%     |           |           |
| that with every candidate      | 43.1%     |           |           |

Against the league, `expert` won 91.0%, 97.4% and 99.2% at 4, 3 and 2 players, where Hard won 75.3%, 88.1% and 95.2% (2,000 games each).

These lost or tied:

- Searching card decisions too: 55.9% at 2 players with the top 2.
- Card decisions alone: 47.4%.
- Playouts to the end of the game: 7 points worse.
- Hard playing the searching seat on in action search: a tie at 3 times the cost.
- Adding the default's pick to the race.
- Scoring a playout against the Rivals' mean Power instead of the strongest Rival's: 45.0% at 4 players.
- Keeping the model's pick only when it's within 1 standard error of the leader: 44.9%.
- A win worth 30 instead of 10: 45.6%.
- Each Guild card held worth 2 or 4 Power at the playout's end: 49.0% and 45.8%.
- Playing on to the next chapter's end with 1 or 2 cards left: +2.1, +0.7 and -1.9 at 1.6 times the cost.
- Playing every option a chapter further when an influence or secure is among the top 8: 46.3%, 56.3% and 70.4%.
- Playing only those options further: 38.7%, 47.0% and 62.9%.
- Card search that keeps the card model's pick unless the race drops it: 43.5%, 53.8% and 67.8%.
- 2026-12-25, more search for Hard's leads. In 7 finished games, a wrong lead was its costliest kind of flagged choice. Three variants changed only how Hard picks a lead, each in one seat against two of today's Hard. Each played the same 1,600 base games of 3. Today's Hard won 34.6%. Racing every lead option won 34.9% (+0.3 points, ±2.6 at 2 standard errors). 192 deals in place of 64 won 34.2% (-0.4, ±2.2). Both together won 33.4% (-1.3, ±2.9). None beat the noise, so Hard's leads stay as they are. The review judges with Hard's own models, so its flags on leads may be the models' error.
