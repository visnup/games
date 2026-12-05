# TODO

## 1. The engine without Court card effects

Done on 2026-12-04: setup, rounds, every standard action, battle, Outrage, scoring, the 2-player rules and elimination. 25 tests pass, including 150 random games.

## 2. Court card effects

Done on 2026-12-04: all 25 Guild and 6 Vox cards, each with a test. Outrage now waits for every hit in a battle, then each destroyed city provokes Outrage and ransacks in turn, before the raid. The engine keeps the action discard pile and the cards played each round. 49 tests pass. The user confirmed every Court card reading in `CLAUDE.md`.

## 3. Players

Started on 2026-12-04: a default player of named rules in `players.ts`, now at v14. `README.md` has each version against the league, what each rule is worth, and every variant tried. v11 to v14 came from `decisions.ts`, which plays out each option at a sample of the default's decisions.

What's left for rules:

- Card play has the most room. Playouts at card decisions alone beat the default by 11 points at 2 players. They seize and pass far more than the default, and every rule for when to do either lost. That points at a learned model next, as in hilt.
- Moving instead of influencing keeps playing out better at about 1 influence decision in 8. Every blanket rule for it lost 1 to 8 points.
- reroll, advance, copy, discard, ambition and stop are each worth about a point or less. Delete them if they stay that way.

Round 1 of a learned model for card play, `hard`, beat v14 by 7.8 to 10.4 points (`README.md`). Next:

- Round 2: data from `hard`'s own games, with `hard` in the playouts, so the labels come from stronger play. hilt's rounds gained less each time, so stop once one gains less than twice the noise.
- The model's features know nothing of the Court or the map beyond counts. Ambition standings after the round's play, cards that can still surpass, and what each suit's action would do this turn are candidates.
- Actions too: `decisions.ts` finds 9% to 16% of action decisions where playouts prefer another option. A model for them needs features of each move and battle.

## 4. Playing online

A Next and Convex table like hilt's, replaying a seed and its decisions.
