# TODO

## 1. The engine

Done on 2026-12-07: the base game for 2 to 4 players, with every Faction Card, Kingdom Card, Tactic and Favour. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. 13 tests pass, including 300 random games that check every card and Supporter is in one place after every decision.

- Ask the user to confirm the readings in `CLAUDE.md`'s Interpretations.

## 2. Medium

Started on 2026-12-07: a default player of named rules in `players.ts`. `README.md` has each version's result and every variant tried.

v12 is the default. `scripts/variants.ts` keeps v3 to v11 for the league. Dropping each step on v9 (40,000 games) found `always` cost 2 points, because it took the Councils' Actions before Governing. Dropping `slot`, `rally2`, `ambush` or `keep` costs at most 1 point. Each is worth a variant.

- Run `decisions.ts` on v12. On v11 at 4 players, the Herald (70 of 214 decisions) and placement (80 of 611) led. Herald and placement variants have lost in the league so far.
- Bid by the worth of the Kingdom Card the Bid can win.

## 3. Hard

Started on 2026-12-07: `search.ts` plays each option out on redeals of the hidden cards.

The default is 6 options, 32 deals and one Round ahead. Against Medium v7 at 4 players (200 games) it won 95.5%, by 17.3 Influence. Playing out to the end of the game won only 86.0%, at 5 times the cost.

Against Hard with 32 deals at 2 players (400 games, ±5 points), 64 deals won 57.3%, 2 Rounds ahead 44.5% and 12 options 48.3%. The default is now 64 deals. Against Medium v8 at 4 players (200 games), 8 deals won only 71.0%.

Against Hard with 64 deals at 2 players (400 games), 128 deals won 53.3% ±5.0, at twice the cost.

- Search only the decisions where playouts disagree with Medium most often (`decisions.ts`), and see if it saves time without losing strength.
- On one core, a Hard decision takes a median 25 ms at 4 players, 65 ms at the 90th percentile and 293 ms at most: 3.5 s a game. At 2 players: 15, 42 and 111 ms, and 2.6 s a game. The online game can afford more deals.
- Decide which decisions are worth searching.

## 4. Online

Started on 2026-12-07: a Next.js and Convex app like `../arcs`'s, at localhost:3060. A 3-player game against two Hard bots plays to the end.

- Pick a Kingdom Card or a placement on the board, not only from the list. Bids, tie-break cards, the Herald's Location and claims are picked on the board already.
- Deploy: a Vercel project and a Convex production deployment.
