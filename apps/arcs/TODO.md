# TODO

## 1. The engine without Court card effects

Done on 2026-12-04: setup, rounds, every standard action, battle, Outrage, scoring, the 2-player rules and elimination. 25 tests pass, including 150 random games.

## 2. Court card effects

Done on 2026-12-04: all 25 Guild and 6 Vox cards, each with a test. Outrage now waits for every hit in a battle, then each destroyed city provokes Outrage and ransacks in turn, before the raid. The engine keeps the action discard pile and the cards played each round. 49 tests pass. The user confirmed every Court card reading in `CLAUDE.md`.

## 3. Players

Started on 2026-12-04: a default player of named rules in `players.ts`, now at v14. `README.md` has each version against the league, what each rule is worth, and every variant tried. v11 to v14 came from `decisions.ts`, which plays out each option at a sample of the default's decisions.

What's left for rules:

- Moving instead of influencing keeps playing out better at about 1 influence decision in 8. Every blanket rule for it lost 1 to 8 points.
- reroll, advance, copy, discard, ambition and stop are each worth about a point or less. Delete them if they stay that way.

Round 3 of a learned model for card play, `hard`, beat v14 by 11.5 to 12.0 points, and round 2 by 0.6 to 2.0 (`README.md`). Next:

- Round 4 gained nothing beyond the noise (-0.3, +0.1 and +0.4 over round 3). More rounds on the same features won't pay.
- The model's features know nothing of the Court or the map beyond counts. Ambition standings after the round's play, cards that can still surpass, and what each suit's action would do this turn are candidates. New features mean new data for every round, since the shards hold numbers, not games.
- Actions are the bigger gap. `decisions.ts --hard` finds that playouts clearly prefer another option at 15% of `hard`'s rule-made decisions at 4 players, and 19% at 2: moves, influence, battles and taxes most. Rules from its swaps lost on `hard` (`README.md`), so this is a model's job too. One shape covers every kind: score each option by the board after it, from a clone. That needs board numbers about the map and the Court, which the card model lacks too. Two costs to measure first: a clone per option (battles offer up to 300 options, so score a battle by its system and defender), and dice, which make an after-board a sample.

The action model was started and stopped on 2026-12-05 for the online table. Its unfinished code (option numbers, candidates and a `--actions` dataset mode) is `dataset/actions-wip.patch`. A first data run took 114 s for 40 games of 4.

## 4. Playing online

Started on 2026-12-05: Reach, a Next and Convex table with original visuals, replaying a seed and its picks. A whole game plays through against Hard bots. Next:

- A deploy like hilt's. `vercel.json` and `.vercelignore` are ready, and the Convex project `reach` has its production deployment (`accurate-peccary-135`, created 2026-12-05). The Vercel project `reach` (team visnu, rooted at `apps/arcs`, Node 26, `main` of visnup/games) was made the same day. It still needs that deployment's deploy key as `CONVEX_DEPLOY_KEY` in its production environment, and a domain.
