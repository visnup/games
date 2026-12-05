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

Next: a learned model, following hilt's loop. `decisions.ts`'s playouts are its labels. A card decision with 32 redeals takes about 15 ms on one core.

## 4. Playing online

A Next and Convex table like hilt's, replaying a seed and its decisions.
