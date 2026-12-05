# TODO

## 1. The engine without Court card effects

Done on 2026-12-04: setup, rounds, every standard action, battle, Outrage, scoring, the 2-player rules and elimination. 25 tests pass, including 150 random games.

## 2. Court card effects

Done on 2026-12-04: all 25 Guild and 6 Vox cards, each with a test. Outrage now waits for every hit in a battle, then each destroyed city provokes Outrage and ransacks in turn, before the raid. The engine keeps the action discard pile and the cards played each round. 49 tests pass. The user confirmed every Court card reading in `CLAUDE.md`.

## 3. Players

- A default player made of named rules, like hilt's `STEPS`.
- Playouts, then a learned model, following hilt's loop.
- A speed pass first. Random games take about 0.6 ms each, but a default player will ask for far more options per decision.

## 4. Playing online

A Next and Convex table like hilt's, replaying a seed and its decisions.
