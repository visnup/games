# TODO

## 1. The engine without Court card effects

Done on 2026-12-04: setup, rounds, every standard action, battle, Outrage, scoring, the 2-player rules and elimination. 25 tests pass, including 150 random games.

## 2. Court card effects

Done on 2026-12-04: all 25 Guild and 6 Vox cards, each with a test. Outrage now waits for every hit in a battle, then each destroyed city provokes Outrage and ransacks in turn, before the raid. The engine keeps the action discard pile and the cards played each round. 49 tests pass. The user confirmed every Court card reading in `CLAUDE.md`.

## 3. Players

Started on 2026-12-04: a default player of named rules in `players.ts`, now at v10. `README.md` has each version against the league, and what each rule is worth.

Candidate rules:

- Ending a turn with pips left loses to a random action, by 0.4 to 2.2 points. `advance` (move every fresh ship toward a Rival before ending the turn) gained 0.5, 1.6 and 0.9 points at 40,000 games. Confirm it at 80,000.
- `decisions.ts` says Guild card Preludes often play out better than the default's pick, at many steps. The default uses only the Unions'.
- seize is worth -0.7 points at 4 players now. Try deleting it.
- Leads that waste pips: a Construction lead with only a ship to build. A lead rule that favored a suit with a good action was within the noise (+0.3, 20,000 games), so it needs a sharper measure of what a suit offers.
- Players influence widely but rarely secure, since securing takes Aggression or a spent relic.
- Declaring is rare: some chapters see only one ambition declared.
- pivot, copy, reroll, discard, ambition and stop are each worth less than a point. Delete them if they stay that way.

Then playouts, then a learned model, following hilt's loop. `clone()` takes 0.011 ms, 6 times faster than `structuredClone`.

## 4. Playing online

A Next and Convex table like hilt's, replaying a seed and its decisions.
