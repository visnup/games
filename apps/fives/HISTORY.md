# History

What the work on fives tried and measured, and where its numbers came from.

The simulator started laid out like hilt and monopoly-deal.

## The engine and its speed

- The first engine (`game.ts`) dealt, played tricks, handled the magenta 5, scored and played four hands. A heuristic player came with it. `game.test.ts` tested the booklet's rules and its scoring example.
- 2026-11-19: Shared plays, `top()` and loops cut a default game from 3.0 ms to 0.47 ms.
- 2026-11-20: A 200-tree, 63-leaf model made a learned game cost 50 times a default game. The rollout version of 50 trees and 31 leaves cost about 8 times. It gave up a little accuracy.
- 2026-12-02: `scoreFast` compiled the 50-tree rollout model to JavaScript. Playouts ran 1.4× faster without changing a result.

## Playouts

- 2026-11-19: Playouts to the end of the hand score it with `chance` (`scripts/chance.ts`). On 32 deals they won 96.6% at 3 players and 92.1% at 4 against the default. 32 full-game playouts won 95.3% and 82.4%. The hand playouts cost about a quarter as much.
- 2026-11-20: Which playouts beat round 9? The test ran 400 games at 4 players, with round 9 in every other seat (fair 25%). Hand playouts among its rollout players won 16.4% on 16 deals. They won 27.1% on 64 deals. Full-game playouts on 16 deals won 6.5%. Hand playouts among its full model on 2 deals won 3.0% (100 games), at 13 times a rollout game's cost. So more deals help. Deeper or stronger playouts don't. The 27.1% also says search on top of Hard isn't worth it.

## Medium's rules

The default started weak: 16-deal hand playouts won 94.9% and 86.1% against it.

- 2026-11-20: `scripts/overrules.ts` on round 9 found `leadDown`. `leadDown` leads the highest card face down with 5 or more to go. It won 65.3% and 49.4% against the previous default (40,000 games). It won 44.8% and 33.6% against the league.
- 2026-11-20: Trump first in `leadDown` gained 8.3 and 11.3 points. It gained 5.8 and 6.6 against the league.
- 2026-11-20: `overrules.ts` also found a wait in `take`. At 4 players, `take` waited when last early, with more than 12 from 25. It gained 3.5 points at 4 players (40,000 games). It gained 4.3 against the league. It gained nothing at 3. A later drop test removed the wait.
- 2026-11-20: Mining round 9 again against this default found differences spread under 1% of decisions each. The two rules screened from it lost: duck low when last, and take high when second.
- 2026-11-21: `decisions.ts` ran against this default (400 games a player count). Most of what playouts preferred was leading face up where `leadDown` flips. Games already refute that. The one new rule led the lowest card face down with under 5 to go. It lost: 4.0% and 14.1% (2,000 games).
- 2026-11-21: Shallow trees on round 9's picks (`scripts/distill.ts`, `distill.py`) mostly keep high cards. They duck and take with lower ones. Six rules from that and from the trees all lost or tied against the default and learned players.
- 2026-11-21: A drop test measured each rule for the README rewrite. Never taking a sure trick gained 4.2 points at 3 players (40,000 games). It gained nothing at 4. It gained 4.4 and 1.8 against the league. It gained 3.1 and 0 against the learned player. A sure 25 was worth nothing. Dumping once busted was worth nothing. The default became `leadDown`, `duck`, `least`.
- 2026-11-21: A rerun of the playouts rows of the README's players table against the new default took 800 games and 15 minutes. 32-deal hand playouts won 63.1% and 62.3%. That's level with round 9.
- 2026-11-22: Production games found a new `duck` rule. At a hand's last lead, flipping a silver 8, 9 or 12 won 8 to 74 points more than leading it face up (200 deals each). So `duck` leads a card over 5 face down within 5 of 25. It gained 0.2 and 0.8 points (200,000 games). It gained 0.3 and 1.1 against the league. It gained 0.1 and 0.1 against the learned player. The rule covers only cards over 5: leading any lowest card face down lost (2026-11-21, above). I didn't rerun the playouts rows. Their noise at 2,000 games is bigger than the effect.
- 2026-11-24: A game against the bots with `scripts/play.ts` found a lone magenta 13 forced to take a led magenta 5. So `leadDown` flips the highest magenta first when none is under 5. It gained 10.7 and 5.5 points (40,000 games). It gained 3.9 and 2.2 against the league. It gained 1.4 and −0.2 against the learned player (10,000).
  - Keeping your last silver when leading face down, to trump a late run of magenta 5s, did nothing (2,000 games).
  - Hard reads the default's pick. Hard told the new pick tied Hard told the old one: 33.5% and 25.3% (10,000 games). So the README's tables of Hard's games stayed as they were.
  - Refitting `chance` moved no weight by more than 0.1. So `chance` stayed as it was.
  - A subagent's game against three Hard bots busted twice after trumping to 24 with 5 or more cards left. Avoiding 23 or 24 when forced to take, with more than 3 or 6 cards left, tied the default (2,000 games).
- 2026-11-24: Two subagent games against Medium found leaving 5 when forced to take. So `least` takes with the biggest card that leaves 5 to go. It gained 0.2 and 2.8 points (40,000 games). It gained 0.6 and 6.4 against the league. It gained 0.2 and 0.9 against the learned player (10,000). Leaving 3 or 7 gained less.
  - Ducking by flipping your highest silver tied.
  - Not leading face down once everyone else is out of magenta lost 1.4 and 2.0 (2,000 games).
  - Hard told the new pick tied Hard told the old one: 33.3% and 25.2% (10,000 games).
- 2026-11-24: `scripts/costly.ts` found Medium's costliest decisions in 200 four-player games. A subagent read the top 10 a hand. Of six rules from it, five lost or tied at 2,000 games. Taking sure tricks when last ranked first. It lost 3.3 and 1.1. Leading your last card face down unless it fits gained 0.2 and 1.1 (40,000). It gained −0.4 and 1.4 against the league. It lost 1.4 and 0.4 against the learned player (10,000). Single costly decisions don't make rules: each fits the decisions it shows and costs elsewhere.
- 2026-11-24: A subagent saw two patterns in Hard's play. Hard leads face down within 4 of 25. Hard takes to exactly 25 with 2 or more cards left when it could duck. Hand playouts among Hard's rollout players ran 1,000 games a player count. They put Hard's pick ahead of its best alternative by 2.8 to 5.8 points of win chance each time. Neither pattern is a flaw.
- 2026-11-25: A rerun of the README's searchers table against today's Medium took 800 games. 32-deal hand playouts won 65.8% and 41.3%. Hard won 55.1% and 45.0%. At 4 players the playouts fell 21 points. Hard fell 18.
  - Does Hard have a blind spot against today's Medium? No (2,000 games). Hand playouts on 16 deals simulated their own seat as Hard's rollout model and every other seat as Medium. They won 57.2% and 31.6% against Medium. Hard won 55.6% and 45.0%. The same playouts simulating every seat as Hard won 31.8% and 18.5%. So the new Medium got no training round.
- 2026-11-25: Rules from `decisions.ts`'s features ran at 40,000 games. Four rules covered the last hand: taking every sure win, taking sure wins that leave 5, taking a sure 25 and never leading face down. They lost 0.2 to 5.9 points, gated on being behind or ahead on chips alike. Trumping with the lowest silver when you can't follow lost 1.3 to 5.2 at 3 players. At 4 players, trumping that leaves 8 gained 3.4 against Medium. It lost 0.9 against the league. Leaving 3, 5 or 12 lost 0.9 to 2.3. Medium adopted none of them.

## The model and rounds

- 2026-11-20: A play scorer learned from playouts, as in hilt (`dataset.ts`, `learn.py`, `learned.ts`). Rounds of it trained on learned players' games (`round.sh`, `status.ts`). Round 0 won 87.0% and 79.6% against the default. Rounds 1–4 each beat the one before by 2 to 15 points. Rounds 5–7 gained 0 to 1.5 each.
- 2026-11-20: 16-deal hand playouts among round 6's rollout players lost to round 6: 25.3% at 3 players, 17.4% at 4. So the labels capped it. The model didn't.
- 2026-11-20: Card counting features (version 2) came in with round 7. Round 7, on its own round's games, tied round 6 (+0.2 and +1.0). Round 6 had six rounds' games.
- 2026-11-20: `chance` refit to learned players' games found a chip worth 40–60% more there. Round 8 was the first labeled with it.
- 2026-11-20: Round 8 didn't gain: +0.2 and +0.8 against round 7. Refit to rounds 7–8 with 1,500 trees of 127 leaves, it beat round 8 by 1.8 and 0.5. So the model was some of the limit. That bigger model became `model-r8.json`. The first fit is `model-r8small.json`.
- 2026-11-20: Round 9 took labels from playouts two hands deep (`HANDS=2`). Its 1,500 trees of 127 leaves fit rounds 7–9. It gained 0.4 and 0.9 over round 8's refit, short of twice the noise. It won 91.0% and 88.6% against the default. Round 9 became Hard: the 1,500-tree fit hadn't stopped improving.
- 2026-11-20: Round 10 took labels with the new default's flag (`FROM=10`, `HANDS=2`, 1,500 trees of 127 leaves). It lost to round 9 (29.8%, 23.7%). Refit to rounds 7–10 (`model-r10refit.json`), it tied round 9 (32.8%, 24.8%). Round 9 stayed. Rounds had stopped gaining.
- 2026-11-20: Round 11 took labels on 64 deals, one hand deep, and fit rounds 10–11. It beat round 10 (36.2%, 26.3%). It lost to round 9 (31.7%, 24.6%). Round 9 stayed.
- 2026-12-02: More deals a label, at 400 games at 4 players with round 9 in every other seat (fair 25%, ±2.2). Hand playouts among round 9's rollout players won 24.0% on 64 deals, 31.4% on 128 and 29.6% on 256. The gain stops by 128. At 1,600 games (±1.1), 64 deals won 25.1%. 128 deals won 28.7%. So 64-deal labels only tie round 9. 128-deal labels beat it by 3.7 points.
- 2026-12-03: Round 12 took labels on 128 deals, one hand deep, from round 9's games. It fit rounds 10–12 (`round.sh 10` with `NAME=r12`). The session's end killed its data at 490 of 512 shards, about 1.0 million decisions. It lost to round 9 (31.7%, 24.1%). It tied round 8 (33.1%, 25.5%). Round 9 stayed.
  - Refit to round 12 alone (`model-r12only.json`), it lost to round 9 too (31.2%, 24.4%).
  - Fit to half its shards (`model-r12half.json`), it lost to the full fit (32.0%, 24.5%). It lost to round 9 (30.5%, 23.1%).
  - So data was still the limit. Doubling it gained 0.7 and 1.3 against round 9. Another doubling might reach round 9. That's about 12 more hours of labeling in JS.
- 2026-12-04: Rounds 7 to 12 fit together (`model-r7to12.json`, 1,500 trees of 127 leaves). The fit took 45.6 million moves and 12 minutes. It needed no new labels. Its files are in `dataset/refits-2026-12-04/`. Every round from 7 is version 2. So the fit didn't need `FROM=10`.
  - It's the first model since round 9 to beat round 9: 34.5% and 25.6% against round 9's players (40,000 games, ±0.5). Round 9 wins 31.8% and 24.8% against its players.
  - Against round 8's players it won 35.8% and 26.2%. Against round 12's it won 35.5% and 26.5% (20,000 games, ±0.7).
  - Against Medium it won 53.6% and 43.8%. Round 9 wins 56.0% and 44.6% (20,000). It lost 2.4 points at 3 players against Medium. So round 9 stayed.
  - The fit hadn't stopped improving at 1,500 trees. At 3,000 trees (`model-r7to12-3000.json`, about 17 minutes) it was still improving at the end. That model won 35.6% and 26.3% against round 9's players. It won 53.1% and 43.0% against Medium. More trees gained about a point on learned players. They gained nothing on Medium. Round 9 stayed again.
  - Against the league (40,000 games, ±0.5) round 9 wins 68.3% and 64.7%. The 1,500-tree model won 68.2% and 64.6%. The 3,000-tree model won 69.1% and 65.3%.
  - Weighting each round's rows by its deals a label (1, 1, 1, 1, 4, 8) tied the unweighted fit: 34.1% and 25.5% against round 9's players. It won 51.6% and 44.5% against Medium.
  - `learn.py` now builds its arrays a file at a time. That lets six rounds fit in memory.

## Analysis

All 2026-11-21.

- Seats win within half a point of fair. The new default left busts and 25s unchanged.
- `scripts/flips.ts` measured when to play a card as a magenta 5. The README holds it.
- Variants came from where round 9 flips and the default doesn't, or the reverse. Medium adopted none (README, "When to play a magenta 5").
- `scripts/rules.ts` played `tiesLow` both ways. The reading decides 10–14% of hands' chips. No player's wins move beyond the noise.
- `scripts/leads.ts` weighed leading against holding the magenta 0, among learned players. At 4 players only the lead helps. At 3 players the lead and the card each help a little. Their effects add up.

## Online

- The online app started as a copy of hilt's. People play with bots at a round table (`replay.ts`, `convex/`, `src/components/`).
- 2026-11-20: The site went up at fives.visnup.com. It deploys from `main`.
- 2026-11-21: Hard became round 9's learned model (`hard.ts`). The review's Hard bots play its rollout version. Round 9 ties 32-deal hand playouts.
- 2026-11-25: The pot moved onto the table. A chip and its count sit in the trick's bottom-left corner. No trick card uses that cell at 3 or 4 players. It replaced the header's "N in the pot".
