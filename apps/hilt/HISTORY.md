# History

What was tried and measured, and how the current setup came to be. The docs say only how things stand.

## The engine

- We built the engine in `game.ts`: the deal, battles, the fate cards, rounds and redeals, and a heuristic player.
- `game.test.ts` holds the booklet's rules as tests.
- `strategies.ts` plays whole-game strategies head to head.
- 2026-11-19: `scripts/rules.ts` played each `Rules` flag both ways. `emptyFavor` comes up in 1.3% to 4% of battles. It changes nothing beyond the noise.

## The default

- 2026-11-18: we improved `defaultPolicy` from playouts over nine rounds (`decisions.ts`, `variants.ts`). Against the first default, 32-deal playouts won 84% at 3 players and 76% at 6. Against the ninth default, they won 63.9% and 40.5%. Rules cycle: wait, then open, then wait. So from round five on, a rule had to win against the league of earlier defaults too.
- We rechecked the adopted rules against strong players (`variants.ts --field playouts`). Two are bets on how the others play (deny, wait). The rest hold up.
- 2026-11-19: we played out the Favor holder's chip choice (`colorPlayouts`) and the discard on passing (`dumpPlayouts`). Both rules come within half a point of playouts on 32 deals.
- 2026-11-20: `scripts/overrules.ts` grouped the moves where the learned player differs from the default by the default's rule. Ahead with a card down and others in, the default passed and the model played. We wrote `hold` from that in about 20 minutes' work. `hold` plays the weakest force card there. It gained +17 to +5 points against the previous default and +6 to +0.8 against the league. We adopted it. Until `hold`, the default had never learned from the model. The models still read the previous default's pick (`hint` in `learned.ts`) until a round trained on the new one.
- 2026-11-20: since `hold`, `finish` costs 2.7 points at 3 players against quick playouts. Dropping `finish` loses 1.4 to 4.8 against the default and 3.9 to 7.5 against the league. Counting the whole hand in place of the best 4 gained +1.1 at 3 players. We adopted that.
- 2026-11-20: `wait` is the model's biggest disagreement at 3 players. Never waiting there loses 5.3 points against the default and 1.5 against the league. When behind, the model baits back the strongest force card. The default baits back a 1. The model's Bait wins against the league and loses to the default of 2026-11-20. It's a bet.
- 2026-11-21: we mined the mixed-table Hard model. At 3 players it denies a winning chip with a 10 where the default waits or opens with a 1. We adopted that as `deny`: +6.4 against the default, +3.5 against the league. Holding Doves and baiting back a 1 while ahead were noise.
- 2026-11-21: `scripts/fates.ts` measured what Doves is for (README "Playing the fate cards"). A second chance at your own winning chip is worth +5.4 a chance. Keeping the Favor is worth +4.2. Wiping out a battle the others have spent on is worth +2.7 to +3.4. We changed rule 2 to play Doves for your winning chip, or for theirs with nobody else in. That gained +2.6 at 3 players. Adding the Favor or spent battles to the rule gained nothing more.
- 2026-11-21: `scripts/fates.ts --card` measured every fate card the same way (README "Playing the fate cards"). Crows, Winter and Doves lose wherever the default doesn't play them. On 2026-11-23 Crows gained once it counted as a card. We adopted two plays into rules 1 and 4. One is Bait back while leading by more than 4 with others in. The other is a Fury before the weakest card while leading. They gained +3.4 to +1.0 against the default and +2.4 to +0.6 against the league.
- 2026-11-23: we mined Hard against the default of the day. No pattern is over 3.1% of decisions. The biggest is Bait where rule 8 plays a 1. That Bait loses 0.4 to 1.2 against the default and gains 0.6 to 0.9 against the league (4,000 games). It's a bet. We didn't adopt it.
- In the game `onyx` (2026-11-19), passing with a chip that would win Bot 1 the game cost 54 and 66 points. The default's waiting leaves stopping a rival to the others. When everyone waits, nobody stops the rival. On 2026-11-24 we adopted `rival`: take the lead from a leader on game point with fewer than 3 others in. `rival` gained +1.9 to +3.9 against the default and +0.3 to +1.9 against the league.
- In `onyx`, passing on a chip that would have set up a win of our own cost 44. On 2026-11-24 we measured fixes (4,000 games). Not waiting for your own setup chip loses 3.7 to 6.5 points against the default. A 10 there loses 2.4 to 4.6. Denying another's setup chip loses 3.3 to 8.6. `rival` for a leader's setup chip too gains 0.7 to 1.2 at 4–6 players and loses 0.9 at 3, within the noise. At 4+ players against the default without `open`, that `rival` gains 0.1 to 0.5 (40,000 games). It gains 0.5 to 1.5 against the league. It loses 0.7 to 1.2 against Hard at 4–5 players (4,000 games). It's a bet on weak players. We didn't adopt it.
- 2026-11-24: we played the bots by hand with `scripts/play.ts`. Medium gave up after 3 cards one on one. `chase` without the limit gained 1.5 to 3.3 against the default and 0.6 to 1.7 against the league. We adopted it. Hard leaves a rival's game point to the others. Making Hard stop the rival itself lost 2.1 at a table of two Hards and Medium. It lost up to 8.7 against the league. Forcing it only when it's the last one in changed nothing: the same win count at every table and player count (52,000 games).
- 2026-11-24: Hard hoards. Against three Hards, one Hard passed four battles at once. It won the last two chips with a full hand. The punishment for hoarding is being left with cards when a round ends. Among three Mediums, Hard is left holding cards in 15.3% of rounds. That's twice Medium's rate. Hard throws away 3.1 cards then. That's 4.4% of what it's dealt. Hard still wins 49.7% (3,000 games). Two other punishments don't pay (4,000 games). Giving up sooner while a big hand sits out ties or loses up to 0.6 points against Hard. It loses up to 3.3 against the default and up to 2.5 against the league. Doves or Winter on a big hand's late spend ties everywhere.
- 2026-11-24: a mixed strategy lost. Waiting 25%, 50% or 75% of the time lost 1.6 to 7.3 points against the default. It lost up to 3.6 against the league (4,000 games).
- 2026-11-24: we dropped each rule for the guide (40,000 games). Without `open`, Medium won 0.4 to 1.0 points more against the previous default. It tied the league. It gained 0.1 to 0.6 against Hard. We dropped `open`. Without `press` or `stall`, Medium won against the default of the day and lost against the league. We read that as the cycle and kept both.
- 2026-11-25: we dropped `stall`. The cycle reading was wrong for `stall`: we had only measured it together with `one`. Alone, dropping `stall` wins +1.3, +1.7, +1.1 and +0.8 points at 3–6 players against the default (40,000 games). It ties the league and Hard (10,000 games). Dropping `one` loses 3.5 to 7.6 points against the league. So `one` stays.
- 2026-11-25: `one` is a bet on weak players. Without `stall`, dropping `one` wins 0.6 to 1.7 at 4–6 players against the default. It wins 2.3 at 3 players against Hard. It loses 2.9 to 5.5 against the league (40,000 and 10,000 games). Both effects are one on one. A 1 only with 2+ others in plays like no `one` at all. A 1 only with 1 other in plays like the default. Limits on cards played (0, 1 or 2) tie or lose (4,000 games).

## Playouts

- Racing playouts drop a move once it's 2 standard errors behind. They play 128 deals in 0.6× the time. They're about a point weaker.
- 2026-11-19: we used the model to prune playouts to its top moves. We raced on more deals too. Racing on 512 deals won 75.7% at 3 players and 56.7% at 6. Pruning to the model's top 3 lost 1 to 5 points at 128 deals and at 512. On 2026-11-23 pruned playouts tied against the default of the day.
- 2026-11-20: we measured how much knowing the table is worth (README "Knowing the table"). At a league table, 32-deal playouts that know each seat's default win 24 to 31 points more than ones that assume the default of the day. Knowing only the league's makeup gets about half that.

## Hard

- 2026-11-19: we learned a move scorer from playouts, as in monopoly-deal (`dataset.ts`, `learn.py`, `learned.ts`). It won 74.7% at 3 players and 50.3% at 6 against the default. That's as good as 128-deal playouts. Round 1 trained on the learned player's games. Round 1 gained +3 to +5 against round 0's players. We adopted it as `src/model.json`. Round 2 tied.
- 2026-11-19: `dataset.ts --rollout` labels moves with learned players inside the playouts. That costs 25× as much a decision. A round played 3,000 games a player count on 16 deals. It took about 35 minutes. Round 3 beat rounds 0–1's players by 12 to 20 points. Round 3 won less against the default. Each round after fit every round's games from round 3 on. Round 4 beat round 3's by 11 to 20. Round 5 beat round 4's by 3.6 to 6. Round 6 beat round 5's by 1.7 to 3.8.
- 2026-11-19: round 7 beat round 6's by 1.3 to 2.3. Round 7 beat every older model by more than round 6 did. We adopted it as `src/model.json`. The README's "rounds" tables and `charts/rounds.svg` track every round.
- 2026-11-19: round 8 beat round 7's by 1.0 to 1.7. Round 8 beat every older model by more than round 7 did. We adopted it as `src/model.json`.
- 2026-11-20: round 9 gained 0.5 to 0.9 points over round 8 at 4 to 6 players. It tied at 3. We adopted it. The gains were levelling off.
- 2026-11-20: round 10 trained on twice the games. It gained 0.3 to 0.7 over round 9, within the noise. We didn't adopt it. More of the same games no longer helped. The next gain needed something new: more deals a label, features, or labels from playouts against a league.
- 2026-11-20: we learned opponent modeling (`o1`, README "Knowing the table"). Mixed tables with true rollouts gained 19 to 29 points against the league. That's as much as playouts that know every seat. The features for what each player has shown added nothing: the same data without them tied. `o1` lost badly to round 9's tables (7 to 20%).
- 2026-11-21: we made a Hard bot for people (README "Knowing the table"). It fit rounds 3–9 with `o1` and `o2`. We adopted it in ae34a09. A third mixed round against the league of the day (`o3`) fit with the rest. It tied at round 9's tables and against the default. It gained 1.5 to 1.9 against the league at 4 to 6 players. We adopted it.
- 2026-11-21: today's model reading today's default's pick in place of `hint` won 0.2 to 1.7 points less (10,000 games). The default's pick matters little to Hard.
- 2026-11-23: we measured Hard's headroom. 16-deal playouts among Hard's 200-tree rollout players won 19.6% at 3 players and 5.6% at 6 against Hard (3,000 games). On 64 deals they won 33.4% and 10.4%. That's even with Hard at 3 players and still short at 6. On 2026-11-24, 256 deals won 17.6% at 6 players. That's even with Hard within the noise (±1.4). Playouts only catch up to Hard at 16 times the cost a label. Hard beats the 16-deal playouts it learned from. So headroom doesn't say whether labels on more deals would make a better Hard. Nobody has tested that.
- 2026-11-24: `hint` had followed `STEPS` since `rival` and the chase limit's removal. So Hard read a pick it wasn't trained on. We froze `hint`. 0 of 369,587 decisions differ from the default the models trained on.
- Card counting (v2 features). On the same data (`dataset/data-c1`), v2 beat v1 by +1.2, +0.6, +0.3 and +0.1 at 3–6 players (20,000 games). Both c1 models won 40% at 3 players against the previous Hard. c1 is Hard's own games, labeled among Hard's players.
- 2026-11-25: we adopted round 11 as Hard. The round took 46 minutes. It's a mixed round on v2 rows (`data-o4`, 6,000 games a player count). We fit it with rounds 3–9, `o1` to `o3` and c1 (`model-r3456789o1234c`). learn.py fills v1 rows' card counts as missing. At a table of the previous Hard, round 11 wins 40.6%, 27.7%, 22.7% and 18.6% at 3–6 players. Against the default it gains 6.7, 3.2, 3.7 and 5.3 points over the previous Hard. Against the league it gains 5.3 at 3 players and ties at 4–6 (20,000 games). The same fit without card counting (`V1=1`, `model-v1r3456789o1234c`) wins 31.2%, 24.3%, 19.7% and 16.4% at a table of round 11. It wins 36.7%, 26.0%, 21.4% and 17.9% at a table of the previous Hard. So card counting is about half the gain at 3 players. It's a third or less at 4–6. Against the league, the version without card counting does 0.4 to 1.2 points better at 4–6 players.
- 2026-11-26: we didn't adopt round 12. The round took 49 minutes. It's another mixed round (`data-o5`, 6,000 games a player count, played by round 11). We fit it with everything round 11 was (`model-r3456789o12345c`). At a table of round 11 it wins 33.0%, 24.2%, 19.4% and 15.8% at 3–6 players. That's a tie at 3. It's 0.6 to 0.9 below a fair share at 4–6. Against the default and at a table of the previous Hard, it loses 0.4 to 2.3 points to round 11 at 4–6. Against the league it gains 1.0 to 2.1 (20,000 games). More of the same data stopped paying. The next gain needs new features, such as reading opponents' hands from what they've played and passed on.

## Speed

- 2026-11-23: faster learned moves, same moves. `ranked` scores through `kit/trees.ts`'s `scoreFast` into reused buffers. A 200-tree game went from 3.05 to 1.9 ms once warm. A full Hard game went from 8.7 to 6.6 ms. 16-deal playouts among rollout players went from 4.0 to 2.4 s a game. Trees are still about 70% of a learned game.

## Deals

- 2026-11-21: we measured non-binding deals on who denies (README "Deals"). The named denier who reneges loses 0.4 to 2 points. So the deal keeps itself. A player outside the deal gains 0.7 to 3.8 over a fair share. Keeping the deal alone among Medium bots costs 1.4 to 4.5. We reran these on 2026-11-30.

## Analysis

- We measured who wins by seat at 3 to 6 players. We measured how long games last too.
- We measured what each card is worth in an opening hand. We measured how that changes with the player too.
- The Favor holder's color pick is worth 7 to 10 points. `pickColor` gets nearly all of them.
- 2026-11-23: we reran the README's tables for the default of the day (`scripts/tables.sh`, 206 minutes). The rounds' own tables and the fate-card playouts stay as history.
- 2026-11-25: we reran the README's tables for the default without `open` (302 minutes, in `dataset/rt3/`).
- 2026-11-25: we reran the README's tables for the default without `stall` (299 minutes, in `dataset/rt4/`, rule worths in `rules.md`).

## The site

- We put the game online with bots, as in monopoly-deal (`replay.ts`, `convex/`, `src/components/`).
- 2026-11-19: we deployed to hilt.visnup.com. The Convex project is `hilt` (team visnup). The Vercel project is `hilt` (team visnu). Vercel deploys from GitHub on every push to `main`.
- A Vercel project made from the CLI had no framework preset and served 404s. We named the framework in `vercel.json`.
- CLI uploads of `dataset/` hit the free plan's limit of 5,000 files a day. We added `.vercelignore`.
- 2026-11-19, Next 16.4.6: `next dev --webpack` avoids Turbopack's stale dev server. We passed on it to keep Turbopack.
