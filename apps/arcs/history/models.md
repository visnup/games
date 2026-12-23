# Hard's models and the search

## Learned models

- A model fit to one round's data alone lost 8 to 18 points to the model before it, on round 2's full-game data and on round 3's alike. So each round fits all the rounds' data.
- Holding out round 3 stopped the fit at 9 trees. Round 3's labels are end-of-chapter playouts, on a smaller scale than round 2's. `round.sh` lists round 2 last, since `learn.py` holds out the last directory.
- 2026-12-05: two independent sets of 16 full-game playouts agreed with a correlation of only 0.35 at 2 players and 0.20 at 4. End-of-chapter playouts on 32 redeals cost 0.4× as much and agreed with full-game ones better than another full-game set did.
- Action round 8 trained on Leaders & Lore games and didn't help the search ([the campaign](campaign.md), Expansions).
- 2026-12-10: the campaign's `value` gained 14 features: the resources of each type in a seat's slots, Favors held and given, the lead over the best Rival in each ambition's count, and the Rivals' fewest and mean objective spaces left. On 1.27M rows its held-out log loss fell from 0.5464 to 0.5341. Its top inputs are the Fate, the Power margin, the player count, the spaces left and the Rivals' fewest. As Hard's leaf, it won 2.905× a fair share against Medium, where the old model won 2.770× (960 campaigns each on the same seeds). Paired by campaign, that's +0.135 (±0.066). Hard won 318, 315 and 302 of 320 at 2, 3 and 4 players, where the old model won 314, 301 and 282.

## Search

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
