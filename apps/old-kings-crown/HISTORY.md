# History

What was tried and measured. The docs say how things stand now.

## The engine

- By 2026-12-07, the engine played the base game for 2 to 4 players. It had every Faction Card, Kingdom Card, Tactic and Favour. It left out Wild Kingdom, Songs of Home and the Whispering Tower Boons.
- On 2026-12-07, 13 tests passed. They included 300 random games that check every card and Supporter is in one place after every decision.

## Medium's versions

Medium started on 2026-12-07 as a default player of named rules in `players.ts`. `README.md` has each version's result and every variant tried.

- The biggest gains came where Medium gave cards or Supporters away. v11 never Governs or Journeys a strong card. v12 spends Supporters early.
- v13 capped Govern and Journey. By v28 that cap hadn't drifted. The claim's order hadn't either.
- v15 gave rules to two decisions v14 made at random.
- v17 came from where Hard picked differently from Medium.
- v18 measured the Kingdom Cards' worths precisely. That gained 6.6 to 7.8 points. Worths measured on v18 picked worse than v18's own. A card's worth depends on whether rivals value it too.
- v19 dropped the bonus a steal had over a take.
- v20 came from Hard's declined Ambushes. v20 Ambushes only when the strongest card in hand could close the gap. That holds Ambushes back from Clashes Medium can't win.
- v21 Ambushes with the weakest card that closes the gap. That spends no more Strength than a Clash needs.
- v22 re-tuned the Bid's target. v12 had last tuned it. v23 re-tuned the Supporters' share at 2 players.
- v24 sends the Herald to the Wilderness at 3 and 4 players. On v8 that lost 6 points. On v23 it won 1.0.
- v25 Rallies the two weakest cards. The old rule Rallied the two strongest. v25 gained 3.9 points at 4 players. A drop had shown a random Rally beating the old rule.
- v26 takes Kingdom Cards by the average of their worths measured on v17 and on v25. That gained 2.3 points at 4 players. v25's worths alone gained nothing. `KINGDOM_WORTH` in `players.ts` holds that average of `scripts/kingdom.ts`'s 4-player results. The comment above it gives the gains each set of worths measured.
- v27 sends the Herald to the Shrine at 2 players. That gained 2.4 points. On v23 the Shrine had lost.
- v28 places the next strongest card by the Region above the Herald's at 2 players. That gained 2.7 points. At 3 and 4 players that placement cycled.

## Medium against playouts and Hard

- On v14 at 4 players, `decisions.ts` led with placement (105 of 569 decisions). The random fallbacks and Supporters came next. Of 18 rules tried for random fallbacks, only Out Beyond the Lights and Salt Toughness won.
- On v20 at 4 players (200 games, `hardvs.ts` in the session's scratchpad), Hard and Medium differed most here: placement (57% of 2,984), Supporters (38% of 3,464, 293 of them placing none), Governing into Relics (217) and claiming the Castle over the Wilderness (206). Every rule tried for those lost.
- On 2026-12-08, rules from the smaller differences tied or lost: The Door in the Night, Out Beyond the Lights only when behind, Retreat, the Necropolis, not buying single cards, the Council of Oaths, Secrets, Moonshine Cove and False Orders, and Relics.
- Hard's redeal had kept the order of the Discard Pile the Necropolis had just shuffled. That let its playouts know the next card. After the fix, Hard still stopped drawing 108 times in 823.
- On v26 at 2 players (400 games, a decision in 20), `decisions.ts` found 774 of 5,589 decisions clearly wrong. Placement led (123). Supporters came next (116): 38 went to the Lowlands instead of the Herald's Region, and 38 stopped early. The random fallbacks followed (89), then the Kingdom Cards (60). Rules for Supporters off the Herald's Region, Relics, the Castle and the Necropolis Herald had all lost before.

## Hard and the search

Hard started on 2026-12-07. `search.ts` plays each option out on redeals of the hidden cards.

- The first default was 6 options, 32 deals and one Round ahead. Against Medium v7 at 4 players (200 games), it won 95.5%, by 17.3 Influence. Playing out to the end of the game won only 86.0%. That cost 5 times as much.
- Against Hard with 32 deals at 2 players (400 games, ±5 points), 64 deals won 57.3%. 2 Rounds ahead won 44.5%. 12 options won 48.3%. The default became 64 deals.
- Against Medium v8 at 4 players (200 games), 8 deals won only 71.0%.
- Against Hard with 64 deals at 2 players (400 games), 128 deals won 53.3% ±5.0. 128 deals cost twice as much.
- On one core, a Hard decision took a median 25 ms at 4 players. It took 65 ms at the 90th percentile and 293 ms at most: 3.5 s a game. At 2 players it took 15, 42 and 111 ms, and 2.6 s a game.
- Searching only some decisions saves little. On v16 at 4 players (20 games), placement, Supporters, Spring and Autumn Actions, Bids, the Herald and resolve take 71% of Hard's time. `decisions.ts` also finds playouts disagreeing with Medium most on those. Claims, discards, slots, spends and the Necropolis take about 8%.

Hard's win rate against a table of Medium:

| Medium | 4 players | 3 players | 2 players |
| ------ | --------- | --------- | --------- |
| v16    | 94.8%     |           |           |
| v19    | 92.8%     | 97.3%     | 97.0%     |
| v23    | 91.5%     | 94.3%     | 95.8%     |
| v24    | 94.5%     | 95.5%     | 95.8%     |
| v25    | 93.3%     | 95.3%     | 95.8%     |
| v26    | 95.0%     | 95.3%     | 92.8%     |
| v27    |           |           | 98.5%     |
| v28    |           |           | 98.5%     |

The v16 row is from 400 games.

## Speed

- The speed pass on 2026-12-08 (v28) found that a Hard game at 4 players takes 3.8 s on one core. Medium playouts take almost all of it.
- The engine's profile is flat. `actions` and `options` lead at 8 to 10% each. `blank` and `decision` follow at about 5%.
- Two cheap changes measured within ±1% across three alternating benchmarks, with the same hashes: `held` as a bitmask, and one shared Choice per argument-free kind. Both were reverted.

## Online

- The site started on 2026-12-07. It's a Next.js and Convex app like `../arcs`'s, at localhost:3060. A 3-player game against two Hard bots played to the end.
- Players pick Bids, tie-break cards, the Herald's Location, claims, Kingdom Cards to take or steal, and placements on the board as well as from the list.
