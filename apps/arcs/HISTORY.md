# History

What was tried and measured, by topic. `CLAUDE.md` says how things are now, `TODO.md` what's next, and `README.md` holds the results a player would read. Read the matching section here before trying something again.

## Speed

- 2026-12-04: caching `actions()` lists per task cost 6%, and indexing options by kind cost 15%. V8 scans these short arrays faster than it builds maps.
- 2026-12-05: a 4-player Hard game took about 23 ms on one core, and a 2-player game 13 ms. Scoring trees was about 60% of that. Compiling the card model's 499 trees too made games slower, 29 ms against 23.
- 2026-12-06: a 4-player game of Medium alone took 1.18 ms, and a Hard game 27 ms. Scoring was 77% of a Hard game. An online Hard game took 14.7 s, 92% of it in playouts.
- 2026-12-06, tried and dropped: each node's threshold, feature and right child packed into 16 bytes (11% slower). Also both models compiled with the shared features as branches on the first row and a loop over rows at each frontier. Timed on recorded rows alone, the compiled code scored 1.5× faster. Whole games went from 28 to 41 ms with both models, and to 32 ms with the action model alone. The compiled code outgrows the cache once the rest of the game runs too.
- 2026-12-07: the campaign's seams in `game.ts` (`controls`, `hostile`, `halts`, `cards`, `ends`, `following`, `scored`) left `bench.ts`'s hashes unchanged: `81830907815c` at 4 players and `5c9d5f8989f5` at 2. A 4-player game took 1.31 ms before and 1.28 after.

## Learned models

- A model fit to one round's data alone lost 8 to 18 points to the model before it, on round 2's full-game data and on round 3's alike. So each round fits all the rounds' data.
- Holding out round 3 stopped the fit at 9 trees. Round 3's labels are end-of-chapter playouts, on a smaller scale than round 2's. `round.sh` lists round 2 last, since `learn.py` holds out the last directory.
- 2026-12-05: two independent sets of 16 full-game playouts agreed with a correlation of only 0.35 at 2 players and 0.20 at 4. End-of-chapter playouts on 32 redeals cost 0.4× as much and agreed with full-game ones better than another full-game set did.
- Action round 8 trained on Leaders & Lore games and didn't help the search (`TODO.md`).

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

## The default player

- Rules cycle. Seizing won against defaults that never seized, then lost once every default seized. That's why a new rule must beat today's default against the league.
- From `decisions.ts`: moving instead of influencing played out better at 1 influence decision in 8, and a default that always moves first lost 3 to 4 points.

## Online

- 2026-12-05: the site was titled Arcs, and the Court began showing each card's name and text.
- Fonts: Copperplate was too ugly for titles.
- `CONVEX_DEPLOY_KEY`: a copy and paste twice turned its `|` into `%7C`.

## The guide

What changed in `README.md`'s numbers, and why. The guide itself keeps only how things stand.

- Teaching Hard more about the Court tied or lost: a model that sees the Court in more detail, one that counts each Guild card held at its worth, and a search that plays Court decisions a chapter further. `README.md`'s appendix has the numbers.
- 2026-12-09: Hard's leaf changed from Power and objective spaces to the learned campaign value. Before, it ended Act I with 2 to 5 spaces left and won 66% to 76% of campaigns with each A Fate. After, 3 to 10 spaces and 83% to 89%.
- 2026-12-08: the engine wrongly counted Blight against the Hegemon's Banners. Hard completed it 0% of the time before the fix and 99% after.
- When Medium v15 and v16 joined the league, every player's win rate against it fell.
- 2026-12-05: the bots started arranging resources (rule 9.2.1). Before, a resource just filled the leftmost empty slot.
- Influence fell from 7.0 to 17.0 points in v10 to 0.8 to 5.0 in v13. With v15 and v16 it's back up to 4.8 to 8.4. Moves, Guild Preludes and gates took over much of what it did.
- I deleted two rules on 2026-12-07. One moved every fresh ship toward Rivals rather than end the turn, and the other rerolled every blank skirmish die. Each was worth 0.0 to 0.4 points. Against today's league, dropping one stayed within the noise, with or without Leaders & Lore (80,000 games each).
- Guild cards' Preludes had lost before. Using those that only gain cost 1.9 points at 4 players in v1's day. That test played them all, Elder Broker and the Cartels too, and it played them before the actions that mattered more.
