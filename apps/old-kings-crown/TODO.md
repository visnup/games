# TODO

## 1. The engine

Done on 2026-12-07: the base game for 2 to 4 players, with every Faction Card, Kingdom Card, Tactic and Favour. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. 13 tests pass, including 300 random games that check every card and Supporter is in one place after every decision.

- Ask the user to confirm the readings in `CLAUDE.md`'s Interpretations.

## 2. Medium

Started on 2026-12-07: a default player of named rules in `players.ts`. `README.md` has each version's result and every variant tried.

v28 is the default. `scripts/variants.ts` keeps v3 to v27 for the league. The biggest gains came from where Medium gave cards or Supporters away: v11 (never Govern or Journey a strong card) and v12 (spend Supporters early). v15 gave rules to two decisions v14 made at random. v17 came from where Hard picked differently from Medium. v18 measured the Kingdom Cards' worths precisely, for 6.6 to 7.8 points. v19 dropped the bonus a steal had over a take. v20 came from Hard's declined Ambushes: Ambush only when the strongest card in hand could close the gap. v21 Ambushes with the weakest card that closes it. v22 re-tuned the Bid's target, last tuned on v12, and v23 the Supporters' share at 2 players. v24 sends the Herald to the Wilderness at 3 and 4 players: on v8 that lost 6 points, and on v23 it won 1.0. v25 Rallies the two weakest cards instead of the two strongest, for 3.9 points at 4 players: a drop showed a random Rally beating the old rule. Drops are cheap, so rerun them after every version and test every rule worth nothing in the league. v26 takes Kingdom Cards by the average of their worths measured on v17 and on v25, for 2.3 points at 4 players. v25's worths alone gained nothing. v27 sends the Herald to the Shrine at 2 players, for 2.4 points: on v23 the Shrine had lost. v28 places the next strongest card by the Region above the Herald's at 2 players, for 2.7 points. At 3 and 4 players that placement cycled. The Govern and Journey cap (v13) and the claim's order haven't drifted. Other constants tuned long ago may have: the placement weights (v3) and the Kingdom Cards' worths (v18).

- The Herald and placement cycle. Against a table of v24 bots, a random Herald wins 6.7 points more at 4 players, and so do Heralds that avoid crowds and placements that skip the Battlefield's Region. Each lost in the league. A Herald or placement that reads where rivals put theirs might beat both. Rivals' Heralds are visible when Medium places, but its rivals' cards and Supporters aren't yet.
- On v26 at 2 players (400 games, a decision in 20), `decisions.ts` found 774 of 5,589 decisions clearly wrong. Placement led (123), then Supporters (116: 38 to the Lowlands instead of the Herald's Region, 38 stopping early), the random fallbacks (89) and the Kingdom Cards (60). Rules for Supporters off the Herald's Region, Relics, the Castle and the Necropolis Herald have all lost before.
- Worths measured on v18 picked worse than v18's own. A card's worth depends on whether rivals value it too.

- Where Hard and Medium differ, on v20 at 4 players (200 games, `hardvs.ts` in the session's scratchpad): placement (57% of 2,984), Supporters (38% of 3,464, 293 of them placing none), Governing into Relics (217) and claiming the Castle over the Wilderness (206). Every rule tried for those has lost. Rules from the smaller differences tried on 2026-12-08 tied or lost: The Door in the Night, Out Beyond the Lights only when behind, Retreat, the Necropolis, not buying single cards, the Council of Oaths, Secrets, Moonshine Cove and False Orders, and Relics. Hard's redeal had kept the order of the Discard Pile the Necropolis had just shuffled, so its playouts knew the next card. With that fixed, Hard still stopped drawing 108 times in 823.
- What won: holding Ambushes back from Clashes Medium can't win (v20), and spending no more Strength than a Clash needs (v21). The same idea might carry to the tie-break, Supporters or placement.
- On v14 at 4 players, `decisions.ts` led with placement (105 of 569 decisions), then the random fallbacks and Supporters. Of 18 rules for random fallbacks, only Out Beyond the Lights and Salt Toughness won.
- Fallbacks left at random, each about once a game or more: False Orders, Clockwork Messengers, Witch Trial, Moonlit Foragers, River Runners, Sea Lanes, Courtier's Diary, Spy Network.

## 3. Hard

Started on 2026-12-07: `search.ts` plays each option out on redeals of the hidden cards.

The default is 6 options, 32 deals and one Round ahead. Against Medium v7 at 4 players (200 games) it won 95.5%, by 17.3 Influence. Playing out to the end of the game won only 86.0%, at 5 times the cost.

Against Hard with 32 deals at 2 players (400 games, ±5 points), 64 deals won 57.3%, 2 Rounds ahead 44.5% and 12 options 48.3%. The default is now 64 deals. Against Medium v8 at 4 players (200 games), 8 deals won only 71.0%.

Against Hard with 64 deals at 2 players (400 games), 128 deals won 53.3% ±5.0, at twice the cost.

Against a table of Medium v16 at 4 players (400 games), Hard won 94.8%. Against Medium v19, it won 92.8% at 4 players, 97.3% at 3 and 97.0% at 2. Against v23: 91.5%, 94.3% and 95.8%. Against v24: 94.5%, 95.5% and 95.8%. Against v25: 93.3%, 95.3% and 95.8%. Against v26: 95.0%, 95.3% and 92.8%. Against v27 at 2 players: 98.5%. Against v28 at 2 players: 98.5%.

- On one core, a Hard decision takes a median 25 ms at 4 players, 65 ms at the 90th percentile and 293 ms at most: 3.5 s a game. At 2 players: 15, 42 and 111 ms, and 2.6 s a game. The online game can afford more deals.
- Speed pass on 2026-12-08 (v28): a Hard game at 4 players takes 3.8 s on one core, and Medium playouts take almost all of it. The engine's profile is flat. `actions` and `options` lead at 8 to 10% each, then `blank` and `decision` at about 5%. Two cheap changes measured within ±1% across three alternating benchmarks, with the same hashes: `held` as a bitmask, and one shared Choice per argument-free kind. Both were reverted. A faster Hard needs fewer playouts, and that changes results, so it's an experiment. Two candidates: race 4 deals at a time instead of 8, or start dropping options after 8 deals instead of 16.
- Searching only some decisions saves little. On v16 at 4 players (20 games), placement, Supporters, Spring and Autumn Actions, Bids, the Herald and resolve take 71% of Hard's time. Those are also where `decisions.ts` finds playouts disagreeing with Medium most. Claims, discards, slots, spends and the Necropolis take about 8%.

## 4. Online

Started on 2026-12-07: a Next.js and Convex app like `../arcs`'s, at localhost:3060. A 3-player game against two Hard bots plays to the end.

Bids, tie-break cards, the Herald's Location, claims, Kingdom Cards to take or steal, and placements are picked on the board as well as from the list.
