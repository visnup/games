# TODO

## 1. The engine

Done on 2026-12-07: the base game for 2 to 4 players, with every Faction Card, Kingdom Card, Tactic and Favour. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. 13 tests pass, including 300 random games that check every card and Supporter is in one place after every decision.

- Ask the user to confirm the readings in `CLAUDE.md`'s Interpretations.

## 2. Medium

Started on 2026-12-07: a default player of named rules in `players.ts`. `README.md` has each version's result and every variant tried.

v16 is the default. `scripts/variants.ts` keeps v3 to v15 for the league. The biggest gains came from where Medium gave cards or Supporters away: v11 (never Govern or Journey a strong card) and v12 (spend Supporters early). v15 gave rules to two decisions v14 made at random.

- On v14 at 4 players, `decisions.ts` led with placement (105 of 569 decisions), then the random fallbacks and Supporters. Placement, Herald and resolve variants have lost in the league so far. Of 18 rules for random fallbacks, only Out Beyond the Lights and Salt Toughness won.
- Fallbacks left at random, each about once a game or more: False Orders, Clockwork Messengers, Witch Trial, Moonlit Foragers, River Runners, Sea Lanes, Courtier's Diary, Spy Network.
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
