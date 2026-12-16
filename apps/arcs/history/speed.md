# Speed

## The base game

- 2026-12-04: caching `actions()` lists per task cost 6%, and indexing options by kind cost 15%. V8 scans these short arrays faster than it builds maps.
- 2026-12-05: a 4-player Hard game took about 23 ms on one core, and a 2-player game 13 ms. Scoring trees was about 60% of that. Compiling the card model's 499 trees too made games slower, 29 ms against 23.
- 2026-12-06: a 4-player game of Medium alone took 1.18 ms, and a Hard game 27 ms. Scoring was 77% of a Hard game. An online Hard game took 14.7 s, 92% of it in playouts.
- 2026-12-06, tried and dropped: each node's threshold, feature and right child packed into 16 bytes (11% slower). Also both models compiled with the shared features as branches on the first row and a loop over rows at each frontier. Timed on recorded rows alone, the compiled code scored 1.5× faster. Whole games went from 28 to 41 ms with both models, and to 32 ms with the action model alone. The compiled code outgrows the cache once the rest of the game runs too.
- 2026-12-07: the campaign's seams in `game.ts` (`controls`, `hostile`, `halts`, `cards`, `ends`, `following`, `scored`) left `bench.ts`'s hashes unchanged: `81830907815c` at 4 players and `5c9d5f8989f5` at 2. A 4-player game took 1.31 ms before and 1.28 after.

## The campaign

- 2026-12-13, `fated` in every seat took 2.2 s a campaign on one core. 93% was Summit planning: `plan`'s playouts 84% and `judge`'s 18%, overlapping. Each proposal plays out about 61 trades on 4 deals, 244 of its roughly 280 playouts. `heuristic`'s step loop was 12.7% of the time on its own, most of it checking every step's 6-word kind mask. Per-kind lists of steps, merged in step order, replayed 100 campaigns row for row: 190 s to 175 s on one core (8%).
- 2026-12-13, `plan` screening each trade on 2 deals instead of 4 (2,000 campaigns, `fated` in every seat, 20 cores): 390 s to 267 s. The Magnate's Act I 74% complete to 73%, the Advocate's 30% to 37%, the rest within 3 points. Wins' mean gap to people 5.7 points to 4.9, completion's 21.2 to 20.4, kept Fates' 38.8 to 40.7. Adopted.
- 2026-12-13, `plan` re-checking its top 3 trades on 8 deals instead of 16, for both the Rival's answer and our gain (2,000 campaigns): 267 s to 258 s. Wins' mean gap to people 4.9 points to 6.1. Too little time for the risk to the Rivals' acceptances. Rejected. The speed pass stopped there: no exact cost left above 6%.
- 2026-12-10, Hard's campaign search (`campaignSearch(fated(), 16)`) in one seat against `fated`: 17.8 s to 23.5 s a campaign on one core (`scripts/campbench.ts`). Playouts take 93%. The engine's options take 44%, the campaign's `actions` 34% and Medium's steps 23%. No function's own time passes 9%. A searched action decision races about 32 options on 16 deals each, so about 512 playouts. Only 2% of those options lead to the same state as another (3 campaigns), so merging them would save 2%. No exact fix promised 1.2×, so the pass stopped there.
