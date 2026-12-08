# TODO

## 1. The engine

Done on 2026-12-07: the base game for 2 to 4 players, with every Faction Card, Kingdom Card, Tactic and Favour. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. 13 tests pass, including 300 random games that check every card and Supporter is in one place after every decision.

- Ask the user to confirm the readings in `CLAUDE.md`'s Interpretations.

## 2. Medium

Started on 2026-12-07: a default player of named rules in `players.ts`. `README.md` has each version's result and every variant tried.

v6 takes and steals Kingdom Cards by `KINGDOM_WORTH`, which `scripts/kingdom.ts` measured. `scripts/variants.ts` keeps v3 to v5 for the league.

- Run `decisions.ts` on v6 at 2 and 4 players, and turn its clearest swaps into variants.
- Bid by the worth of the Kingdom Card the Bid can win.

## 3. Hard

Started on 2026-12-07: `search.ts` plays each option out on redeals of the hidden cards.

- Find the settings: options, deals, horizon. Time a game.
- Decide which decisions are worth searching.

## 4. Online

A Next.js and Convex app like `../hilt`'s and `../arcs`'s, at localhost:3060.
