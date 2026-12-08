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

The default is 6 options, 32 deals and one Round ahead. Against Medium v7 at 4 players (200 games) it won 95.5%, by 17.3 Influence. Playing out to the end of the game won only 86.0%, at 5 times the cost.

Against Hard with 32 deals at 2 players (400 games, ±5 points), 64 deals won 57.3%, 2 Rounds ahead 44.5% and 12 options 48.3%. The default is now 64 deals. Against Medium v8 at 4 players (200 games), 8 deals won only 71.0%.

- Try 128 deals.
- Search only the decisions where playouts disagree with Medium most often (`decisions.ts`), and see if it saves time without losing strength.
- On one core, a Hard decision takes a median 25 ms at 4 players, 65 ms at the 90th percentile and 293 ms at most: 3.5 s a game. At 2 players: 15, 42 and 111 ms, and 2.6 s a game. The online game can afford more deals.
- Decide which decisions are worth searching.

## 4. Online

Started on 2026-12-07: a Next.js and Convex app like `../arcs`'s, at localhost:3060. A 3-player game against two Hard bots plays to the end.

- Show others' plays one at a time (`kit/speed.ts`), as arcs does.
- Undo a pick that drew nothing hidden.
- Pick a card or a Region on the board, not only from the list.
- A Playwright spec that plays a game against bots.
- Deploy: a Vercel project and a Convex production deployment.
- Add the app to the games root `CLAUDE.md`'s list and ports.
