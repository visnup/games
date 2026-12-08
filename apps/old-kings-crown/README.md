# The Old King's Crown

The Old King's Crown is a game of factions, bids and three-way battles for 2 to 4 players, designed by Pablo Clark and published by Eerie Idol Games. Each player leads a Faction with its own deck of cards. Over five years, you bid for Kingdom Cards, place cards face-down next to three Regions, fight a Clash in each, and send cards to the Councils and on Journeys. Influence wins.

You can play it against the bots below at [crown.visnup.com](https://crown.visnup.com).

This is a strategy guide written by a simulator. The simulator plays millions of games of the base game by the rules and measures what wins. Every piece of advice below comes with the numbers behind it.

The advice is only as good as the simulation. The simulation follows Eerie Idol's rulebook and card texts. Where they leave something open, the appendix says how the simulator reads it. Nobody has checked the simulator against real tables. Claude Opus 5.5 wrote the simulator and this guide in Claude Code.

## The rules in a minute

- Each player is one of four Factions: the Clans, the Uprising, the Nobility or the Gathering. Each Faction has 19 Faction Cards. 14 start in your Deck. The other 5 wait on your Site of Power, where you buy them with Lore.
- A card has a Strength from 0 to 10 and an Archetype (Ruse, Trader, Follower, Agent, Cavalry, War Machine, Captain, Heir, Champion). Many have Traits (Invulnerable, Resilient, Pathfinder) and Commands (Ambush, Retreat, Flank, Rally, Deploy, Deadly). Some have Votes or Lore.
- The game lasts five Rounds. Each Round is a year:
  - **Start of the year.** Everyone draws up to their Hand Size. The Order Track sorts players by Influence, most first.
  - **Spring.** Everyone bids a card face-down. From the highest bid down, each player takes a face-up Kingdom Card and Occupies it with the bid card, or steals a rival's Kingdom Card by bidding more than the card Occupying it. Then everyone puts their Herald on one of the six Locations and places a card face-down next to each of the three Regions. Then come Spring Actions, like placing Supporters on Regions.
  - **Summer.** A Clash in each Region, in the order the Clash Markers set. In each, players take Day Actions (Ambush a card in from your hand, Retreat a card out, Flank it to a later Region), then cards reveal. At Night, Deadly cards Eliminate rivals' cards. The highest total of Strength and Supporters wins the Region and claims one of its two Locations: 1 Influence (2 at the Battlefield) and the Location's reward. A Herald on the claimed Location gains 1 more and steals 1 from each rival Herald there.
  - **Autumn.** Govern a card from your hand into a Council (Relics, Secrets or Oaths), whose Votes pay in their own ways. Journey with a card for its Lore. Rally cards back to your hand.
  - **Winter.** Face-down cards go to the Discard Pile, Supporters on the Map are lost, and Heralds come home.
- The Locations: the Castle Governs a card and purges a Council. The Wilderness Journeys. The Harvest Field gives the Kingdom's Favour. The Battlefield pays 2 Influence. The Shrine puts cards on the bottom of your Deck. The Necropolis draws from your Discard Pile.
- After the fifth Round the most Influence wins. With an empty Site of Power, every 2 Lore left is 1 more Influence.

## Reading the numbers

Almost every number here is a **win rate**: the share of games a player wins, out of thousands of games from different deals.

- **A fair share** is what you'd win if everyone were equally good: 1 in however many are at the table. That's 50% at 2 players, 33.3% at 3 and 25% at 4.
- **Points** are percentage points of win rate. A rule worth 4 points takes a player from 25% to 29% of games at 4 players.
- **The noise.** Any number from a limited number of games is a little off by luck. At 40,000 games it's within about half a point, and at 10,000 about 1 point. A difference smaller than that isn't a finding.
- **The bots.** **Medium** plays the rules in `src/players.ts`. **Hard** is Medium that, at each decision, plays up to 6 options out on many deals of the cards it can't see, one Round past the current one, and takes the one that does best.
- **The league** is a Medium bot from every version of its rules, one in each other seat in turn.

## How to play well

These are Medium v26's rules, most valuable first across the three player counts. Each number is how many points a Medium bot loses without that rule, against a table of Medium bots (v26, 40,000 games, ±0.5 points). Without a rule, the bot decides by its later rules, or at random.

| rule                                                                                                                                                                                            | 4 players | 3 players | 2 players |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------: | --------: | --------: |
| Take every other Spring and Autumn Action, except Retreat, Flank, the Forgotten Palace and the Book of True Names. Never Govern or Journey with an Heir or Champion                             |      23.4 |      30.7 |      47.3 |
| Put Supporters on your Herald's Region, twice an even share of what's left each year, or three times at 2 players                                                                               |      15.9 |      20.9 |      35.7 |
| Govern your weakest card with Votes into the Council of Oaths                                                                                                                                   |      13.4 |      17.5 |      28.1 |
| Claim the Location your Herald is on. Else the Battlefield, then the Wilderness, Harvest Field or Necropolis. The Castle and Shrine last                                                        |      14.1 |      18.3 |      22.4 |
| Place your strongest card by your Herald's Region, the next strongest by the Region below it, or above it at 2 players, and the weakest by the last                                             |       4.9 |       9.4 |      29.4 |
| In a Clash, Ambush or spend a one-use Kingdom Card when you're behind by less than your strongest card in hand, and always in the last year. Take the free Day Actions whenever they're offered |      10.7 |      14.7 |      12.7 |
| Take or steal the Kingdom Card worth most, and never take the Bid back                                                                                                                          |       8.0 |      10.6 |      12.9 |
| Bid the card closest to Strength 7, or 6 at 2 players, never a 0. In the last year, bid your weakest                                                                                            |       7.5 |       9.4 |      11.7 |
| At the Necropolis, draw every card it offers and discard none                                                                                                                                   |       6.0 |       7.9 |      11.0 |
| Buy the strongest card on your Site of Power you can afford                                                                                                                                     |       4.8 |       5.4 |       7.0 |
| Break a tie with your strongest card                                                                                                                                                            |       3.6 |       4.3 |       5.3 |
| Send your Herald where rival Heralds are, to steal from them. Else the Wilderness, or the Shrine at 2 players                                                                                   |      −6.5 |      −2.3 |      17.6 |
| End an Action Step once nothing above applies                                                                                                                                                   |       1.6 |       3.0 |       4.1 |
| When a card Rallies any two, bring back your two weakest Active cards                                                                                                                           |       2.2 |       2.4 |       3.6 |
| With Out Beyond the Lights, swap the most Strength into the current Clash. Use it only when one of your Active cards elsewhere is stronger than one in the Clash                                |       1.7 |       2.4 |       2.1 |
| Ambush with the weakest card that puts you ahead, else the strongest                                                                                                                            |       0.9 |       1.4 |       2.0 |

Four rules carry the game: taking every Action but those that give up an Heir or Champion, where your Supporters go, what you Govern, and which Location you claim. Without any one of them, a bot wins 13 to 23 points less at 4 players and 22 to 47 points less at 2. The Action rule grew most since v15, from 14.6 points at 4 players to 23.4. v16 deleted a rule that had taken the Actions that only gain before any other. This rule now takes them alone. The Clash rule grew from 3.0 points at 4 players on v15 to 10.7, once v20 stopped it spending Ambushes on Clashes it couldn't win. The Kingdom Card rule grew from 5.8 points at 4 players on v25 to 8.0 on v26, with the averaged worths.

The Herald rule loses at 3 and 4 players against a table of v26 bots, and placement is worth little there. Every v26 bot at the table sends its Herald to the same Region, the first one's Wilderness, and places its strongest card there. A guess, untested: a bot without the Herald rule goes somewhere else at random and faces weaker cards. But against the league of every Medium version, the Herald rule was worth 7.7 points at 4 players and 11.8 at 3 on v24 (40,000 games). The section on Medium's versions below has the cycle. The table's 2-player numbers are v26's. v26's Herald went to the Battlefield at 2 players, and it placed its next strongest card below. Against a table of v28 bots at 2 players, the Herald rule is worth 4.8 points and placement 25.0 (40,000 games).

Four more of Medium's rules are worth at most 1.6 points at any player count, so the table leaves them out. They pick which card to Journey with, which Kingdom Card to replace, which card Salt Toughness brings back, and whether to keep cards that Eliminate.

v15 also took the Actions that only gain before any other Action. Without that rule, it lost nothing: 0.1 points at 4 players, −0.4 at 3 and 0.1 at 2. In the league, it won 45.1%, 57.1% and 74.1%, against v15's 44.8%, 57.2% and 74.3%. The "every other Action" rule takes those Actions anyway, so v16 dropped it.

## How the bots compare

Each bot plays in one seat against a table of the bot below it, on Medium v28. v26, v27 and v28 play alike at 3 and 4 players, so those columns are from v26. **Margin** is how far ahead of the best rival the bot finishes on average.

| bot    | against |  games | 4 players | 3 players | 2 players | margin at 4 / 3 / 2 |
| ------ | ------- | -----: | --------: | --------: | --------: | ------------------: |
| Medium | random  | 10,000 |     98.5% |     99.1% |     99.8% |  11.9 / 13.3 / 18.0 |
| Hard   | Medium  |    400 |     95.0% |     95.3% |     98.5% |  15.0 / 16.6 / 21.7 |

Medium beats random play almost every game. Hard beats a table of Medium bots 95% of the time at 4 players, where a fair share is 25%. At 400 games, Hard's numbers are within about 3 points. Against Medium v16, Hard had won 94.8%, 95.3% and 98.8%, against v19 92.8%, 97.3% and 97.0%, against v23 91.5%, 94.3% and 95.8%, against v24 94.5%, 95.5% and 95.8%, against v25 93.3%, 95.3% and 95.8%, and against v26 at 2 players 92.8%. Against v27 at 2 players it won 98.5% too, 5.7 points more than against v26. Hard's playouts play Medium. A guess, untested: v27's Shrine Herald makes those playouts better. Hard's lead over Medium shrank from v16 to v23. Against v24 it grew 3 points at 4 players. A guess, untested: the Herald rule cycles there, and Hard's playouts find the Region that a table of v24 bots leaves open.

Hard looks at up to 6 options at each decision. With more than 6, it takes Medium's pick and 5 others at random. It plays each one out on 64 deals of the hidden cards, one Round past the current one, with everyone playing Medium after. Then it scores the board: the Influence margin, plus 10 for a win. An option drops out once it's 2 standard errors behind the leader. On one core a Hard decision takes a median 25 ms at 4 players, and at most about 0.3 s. A whole game of Hard decisions takes about 3.5 s.

Other settings did worse or cost more. Each line is one Hard bot with that setting against a table of the bot in "against".

| Hard setting                                                           | against            | games | 4 players | 2 players |
| ---------------------------------------------------------------------- | ------------------ | ----: | --------: | --------: |
| play out to the end of the game                                        | Medium v7          |   200 |     86.0% |           |
| one Round ahead                                                        | Medium v7          |   200 |     95.5% |           |
| no Rounds ahead, score the board                                       | Medium v7          |   200 |     78.0% |           |
| 8 deals                                                                | Medium v8          |   200 |     71.0% |           |
| 64 deals                                                               | Hard with 32 deals |   400 |           |     57.3% |
| 2 Rounds ahead                                                         | Hard with 32 deals |   400 |           |     44.5% |
| 12 options                                                             | Hard with 32 deals |   400 |           |     48.3% |
| 128 deals                                                              | Hard with 64 deals |   400 |           |     53.3% |
| the 5 others share a card or Region with Medium's pick, where they can | Medium v20         |   800 |     94.8% |           |

Against Medium v20 in the same 800 games, the default won 92.8%, by 14.8 Influence. Others near Medium's pick won 94.8%, by 14.9. That's within the noise of ±1.7 points.

Playing to the end cost 5 times as much and played worse. A likely reason, untested: the rest of the game is all Medium's choices, and their luck drowns out the one decision being measured.

## Appendix: under the hood

### How the simulator reads the rules

`src/game.ts` plays the base game for 2 to 4 players, with every Faction Card, Kingdom Card, Tactic and Favour. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. `src/game.test.ts` checks the rules, and plays 300 random games checking that every card and Supporter is in exactly one place after every decision. Where the rulebook or the cards leave something open, `CLAUDE.md`'s "Interpretations" lists the simulator's readings.

### Medium's rules, and where they came from

#### Versions

Each version is the default after a round of changes, played in one seat against the league of the time (40,000 games, `scripts/sim.ts --field league`).

| version | change                                                                                      | 4 players | 3 players | 2 players |
| ------- | ------------------------------------------------------------------------------------------- | --------: | --------: | --------: |
| v1      | the first default                                                                           |           |           |           |
| v2      | take any other Spring and Autumn Action, but a few that cost                                |           |           |           |
| v3      | the strongest card to the Herald's Region, the next to the Region below, the weakest last   |     14.2% |     19.9% |     35.5% |
| v4      | from playouts: govern into Oaths, spread Supporters, claim the Necropolis or Wilderness     |     28.0% |     36.9% |     55.0% |
| v5      | spend the one-use Kingdom Cards, replace the strongest Occupier, Rally the strongest two    |     31.5% |     40.6% |     59.5% |
| v6      | take and steal Kingdom Cards by their measured worth                                        |     30.3% |     41.7% |     54.1% |
| v7      | bid closest to 3 more Strength than there are players, and the weakest in the last Round    |     31.8% |     41.5% |     59.0% |
| v8      | take the free Day Actions whenever they're offered                                          |     31.3% |     41.2% |     54.7% |
| v9      | never govern a card stronger than 8                                                         |     31.8% |     42.0% |     58.4% |
| v10     | take the Actions that only gain after Governing, so the Councils pay on its Votes           |     32.1% |     43.2% |     55.9% |
| v11     | never Govern or Journey with a card stronger than 8, even when nothing else is left to do   |     39.4% |     50.7% |     68.7% |
| v12     | place twice an even share of the Supporters left each year, to spend them early             |     41.4% |     56.0% |     71.7% |
| v13     | never Govern or Journey with an Heir or Champion, but do with a 9                           |     41.2% |     54.0% |     71.7% |
| v14     | buy the strongest card on the Site of Power, not the most expensive                         |     40.3% |     53.6% |     69.5% |
| v15     | Out Beyond the Lights swaps Strength into the Clash, and Salt Toughness takes the strongest |     44.8% |     57.2% |     74.3% |
| v16     | drop the rule that took the Actions that only gain first                                    |     43.4% |     55.4% |     70.8% |
| v17     | take Out Beyond the Lights only when a swap would help                                      |     43.1% |     54.7% |     72.3% |
| v18     | the Kingdom Cards' worths measured again, on 100,000 paired games each                      |     43.9% |     56.4% |     71.0% |
| v19     | a steal counts the same as a take                                                           |     45.1% |     55.7% |     71.4% |
| v20     | Ambush only when the strongest card in hand could close the gap                             |     45.1% |     55.6% |     69.2% |
| v21     | Ambush with the weakest card that closes the gap                                            |     45.6% |     55.9% |     70.0% |
| v22     | bid closest to Strength 7, or 6 at 2 players                                                |     43.3% |     55.3% |     68.8% |
| v23     | three times an even share of Supporters at 2 players                                        |     43.2% |     54.3% |     71.4% |
| v24     | the Herald to the Wilderness at 3 and 4 players                                             |     42.4% |     54.0% |     68.4% |
| v25     | Rally the two weakest cards                                                                 |     45.7% |     56.6% |     70.7% |
| v26     | Kingdom Cards' worths averaged over two measurements                                        |     46.8% |     57.5% |     71.0% |
| v27     | the Herald to the Shrine at 2 players                                                       |     46.8% |     57.1% |     72.6% |
| v28     | the next strongest card above the Herald's Region at 2 players                              |     44.6% |     55.4% |     71.8% |

v1 to v3 played before the league: against v1, v2 won 59% at 2 players and 33.6% at 4, and v3 broke even at 2 players and won 27.1% at 4 against v2 (10,000 games).

#### Variants that lost

Each played in one seat against defaults of its time (10,000 games, ±1 point).

| variant                                                         | 4 players | 2 players |
| --------------------------------------------------------------- | --------: | --------: |
| spread Supporters to close gaps (v1)                            |     16.5% |     36.4% |
| bid high (v1)                                                   |     18.3% |     38.6% |
| return every Bid (v1)                                           |     21.9% |     48.5% |
| Herald alone, away from rivals (v1)                             |     22.1% |     24.9% |
| bid low (v1)                                                    |      even |      even |
| keep Supporters for the last Round (v3)                         |     15.8% |     34.3% |
| replace the Kingdom Card with the weakest Occupier (v3)         |     24.6% |     49.7% |
| the Herald always on the Castle (v3)                            |     24.5% |     25.6% |
| the Herald always on the Wilderness (v3)                        |     24.0% |     27.3% |
| the Herald always on the Harvest Field (v3)                     |     14.6% |     41.7% |
| the Herald always on the Shrine (v3)                            |     27.3% |     31.3% |
| the Herald always on the Necropolis (v3)                        |     34.1% |     40.7% |
| the Herald on the Necropolis at 3 and 4 players (v4)            |     25.5% |     50.2% |
| Council of Secrets markers on one Location to claim it (v4)     |     25.0% |     49.8% |
| the Castle purges the Council where rivals have most Votes (v4) |     25.5% |     49.8% |

Against the league of v3 to v5, with v5 at 31.5% and 59.5% (40,000 games, ±0.5 points):

| variant                                                               | 4 players | 2 players |
| --------------------------------------------------------------------- | --------: | --------: |
| steal by worth counting twice, return the Bid for cards worth under 3 |     35.1% |     63.4% |
| replace the Kingdom Card worth least                                  |     31.7% |     59.5% |
| with spare cards in hand, keep the strongest out of the Regions       |      9.0% |     20.6% |
| Clash Markers resolve first the Region we lead most                   |     31.6% |     59.1% |
| Clash Markers resolve last the Region we lead most                    |     31.3% |     59.2% |

Against the league of v3 to v6, with v6 at 30.5% and 54.3% (20,000 games, ±0.7 points):

| variant                                                       | 4 players | 2 players |
| ------------------------------------------------------------- | --------: | --------: |
| bid closest to 7 Strength                                     |     33.0% |     51.6% |
| bid closest to 3 Strength                                     |     29.2% |     54.3% |
| bid stronger the more the best Kingdom Card on offer is worth |     26.4% |     47.2% |
| bid closest to 8 Strength at 3 and 4 players (40,000 games)   |     26.9% |           |

Against the league of v3 to v7, with v7 at 31.3% and 58.5% (20,000 games, ±0.7 points):

| variant                                                                                                            | 4 players | 2 players |
| ------------------------------------------------------------------------------------------------------------------ | --------: | --------: |
| Kingdom Cards' worth shrinks with the Rounds left                                                                  |     31.4% |     58.5% |
| the same, and return the Bid when nothing is worth more than 1                                                     |     31.6% |     59.1% |
| the same, and return the Bid when nothing is worth more than 2                                                     |     31.2% |     58.1% |
| the Herald away from Regions with rival Heralds (every league player is on the Battlefield, so this is the Castle) |     25.6% |     24.6% |

Against the league of v3 to v8, with v8 at 31.4% and 54.5% (20,000 games, ±0.7 points). Every league player's Herald goes to the Battlefield, and each variant moves to its Location once a rival's is there:

| variant                         | 4 players | 2 players |
| ------------------------------- | --------: | --------: |
| the Herald to the Castle        |     24.7% |     23.2% |
| the Herald to the Wilderness    |     25.3% |     26.4% |
| the Herald to the Harvest Field |     19.3% |     46.0% |
| the Herald to the Shrine        |     28.1% |     31.2% |
| the Herald to the Necropolis    |     35.6% |     41.8% |

The Necropolis won only while it was the one Herald away from the Battlefield. At 3 and 4 players it went into the league as a v9 (40,000 games). There it won 29.9% at 4 players and 37.9% at 3, and v8 won 30.5% and 40.7%.

Against the league of v3 to v8, with v8 at 31.4% and 54.5% (20,000 games, ±0.7 points):

| variant                                                      | 4 players | 2 players |
| ------------------------------------------------------------ | --------: | --------: |
| govern only cards of Strength 6 or less                      |     32.0% |     54.7% |
| govern only cards of Strength 7 or less (40,000 games)       |     32.2% |     55.5% |
| govern only cards of Strength 9 or less (40,000 games)       |     32.5% |     55.9% |
| the Shrine puts hand cards of Strength 3 or less on the Deck |     31.2% |     54.6% |
| the Shrine puts nothing on the Deck                          |     31.8% |     54.5% |

Against the league of v3 to v9, with v9 at 31.9% and 59.0% (20,000 games, ±0.7 points):

| variant                                                                         | 4 players | 2 players |
| ------------------------------------------------------------------------------- | --------: | --------: |
| keep Heirs and Champions in hand, and place them only when nothing else is left |      9.9% |     19.8% |
| bid a Champion whenever holding one, but in the last Round                      |     24.1% |     47.7% |

Against v10, with v10 at 24.9% and 50.2% (40,000 games, ±0.5 points), each variant never takes one of the Actions that only gain:

| variant                       |  4 players |  2 players |
| ----------------------------- | ---------: | ---------: |
| never the Council of Oaths    |       8.3% |      27.4% |
| never School of the Streets   |      20.6% |      45.4% |
| never School of the Stones    |      24.8% |      48.0% |
| never any one of the other 14 | 24.3–25.3% | 49.6–50.4% |

Against v11, with v11 at 24.7% and 50.1% (40,000 games, ±0.5 points), each variant never takes one of the 16 Actions that v11 takes most often when nothing else is left to do:

| variant                       |  4 players |  2 players |
| ----------------------------- | ---------: | ---------: |
| never Rally                   |      20.8% |      37.5% |
| never Rally (any two)         |      22.3% |      45.4% |
| never Salt Toughness          |      23.9% |      48.1% |
| never any one of the other 13 | 24.6–25.4% | 49.5–50.5% |

Against the league of v3 to v10, with v11 at 39.4%, 50.7% and 68.7% (40,000 games, ±0.5 points):

| variant                                                                       | 4 players | 3 players | 2 players |
| ----------------------------------------------------------------------------- | --------: | --------: | --------: |
| the strongest card by the Region below the Herald's, the next by the Herald's |     25.6% |     34.3% |     51.9% |
| Heirs and Champions by the Region below the Herald's, never by the Herald's   |     17.0% |     21.7% |     37.0% |
| half an even share of the Supporters left each year                           |     20.2% |     30.1% |     51.8% |
| 1.5 times an even share                                                       |     42.8% |     56.3% |     74.4% |
| twice an even share, which became v12                                         |     44.4% |     58.3% |     76.7% |
| 3 times an even share                                                         |     43.1% |     57.6% |     76.4% |
| 4 times an even share                                                         |     40.1% |     54.4% |     73.7% |
| every Supporter as soon as possible                                           |     37.8% |     52.2% |     71.4% |

Against the league of v3 to v11, with v12 at 41.4%, 56.0% and 71.7% (40,000 games, ±0.5 points), Supporters past 3 on the Herald's Region go to the Region below it instead. That variant won 35.4%, 50.6% and 67.4%.

In the same league, Bids aimed at 2, 4 and 5 more than the player count, against v12's 3:

| variant | 4 players | 3 players | 2 players |
| ------- | --------: | --------: | --------: |
| 2 more  |     40.4% |     54.8% |     71.0% |
| 4 more  |     36.6% |     56.4% |     71.6% |
| 5 more  |     27.2% |     48.8% |     71.4% |

Returning the Bid instead of taking a Kingdom Card made no difference. Three variants returned it when no Kingdom Card was worth more than 3, more than 4, or more than half the Bid's Strength. Each won within 0.4 points of v12, in the same league.

In the same league, v12 never Governed or Journeyed with a card stronger than 8. Caps of 6 and 7 lost 2.6 and 1.3 points at 4 players. A cap of 9 won 0.9 points at 4 players, 0.4 at 3 and 0.1 at 2 (100,000 games, ±0.3 points). It became v13. Against its own league, v13 won 0.6 points more than v12 at 4 players.

Against the league of v3 to v12, with v13 at 41.2%, 54.0% and 71.7% (40,000 games, ±0.5 points):

| variant                                        | 4 players | 3 players | 2 players |
| ---------------------------------------------- | --------: | --------: | --------: |
| claim the Castle over the Wilderness           |     39.8% |     52.0% |     68.4% |
| claim the Shrine over the Necropolis           |     29.6% |     39.3% |     54.7% |
| claim the Harvest Field over the Battlefield   |     40.6% |     54.0% |     72.0% |
| never buy from the Site of Power               |     25.3% |     35.7% |     54.5% |
| buy the cheapest card first                    |     43.4% |     56.4% |     73.7% |
| buy the strongest card first, which became v14 |     43.2% |     56.3% |     73.9% |
| buy the most Strength per Lore first           |     43.2% |     56.3% |     73.9% |

The cheapest and the strongest cards are often the same: every Faction's Champion costs 2 Lore.

v14 still picked at random in decisions no rule covered. Against the league of v3 to v13, with v14 at 40.9%, 54.1% and 70.0% (20,000 games, ±0.7 points), each variant gives one of them a rule:

| variant                                                              | 4 players | 3 players | 2 players |
| -------------------------------------------------------------------- | --------: | --------: | --------: |
| Out Beyond the Lights swaps the most Strength into the current Clash |     43.6% |     57.2% |     73.3% |
| Salt Toughness brings back the strongest card                        |     43.3% |     57.3% |     71.7% |
| the Wilderness Journeys the weakest card, never an Heir or Champion  |     41.6% |     54.2% |     70.2% |
| the Wilderness Journeys nothing                                      |     41.3% |     54.7% |     69.5% |
| Night Raids discards the weakest card                                |     41.3% |     54.7% |     70.4% |
| the Clash Markers put the Herald's Region first                      |     41.3% |     55.3% |     70.5% |
| the Clash Markers put the Herald's Region last                       |     40.8% |     54.3% |     69.4% |
| Sacrifice loses the weakest card in the Discard Pile                 |     41.4% |     54.6% |     70.1% |
| the Council of Secrets piles its markers on one Location             |     41.1% |     54.9% |     70.5% |
| Royal Seal always                                                    |     40.9% |     55.2% |     70.4% |
| Royal Seal never                                                     |     41.4% |     53.9% |     69.9% |
| Rumours in the Dark never                                            |     41.3% |     54.0% |     70.0% |
| Rumours in the Dark on every rival, never on itself                  |     41.1% |     55.0% |     70.2% |
| the Grand Tourney with the strongest card                            |     40.9% |     55.0% |     70.1% |
| the Grand Tourney with the weakest card                              |     40.9% |     54.1% |     70.3% |
| the Bringer's marker on the Council of Oaths                         |     41.9% |     54.6% |     70.9% |
| Kingdom Card markers on the Herald's Region, or the Battlefield      |     41.4% |     54.4% |     69.8% |
| Propaganda puts itself first                                         |     41.4% |     54.5% |     70.7% |

Only the first two won by more than the noise. Together they won 45.3%, 58.7% and 74.3% (40,000 games, ±0.5 points), and they became v15. Seven of them together won 46.1%, 59.7% and 74.2%: those two, the Wilderness Journey, Night Raids, the Herald's Region first, Sacrifice and the Council of Secrets. Without the Out Beyond the Lights rule, those seven lost 2.8 points at 4 players. Without Salt Toughness, they lost 2.2. Without any one of the other five, they lost at most 0.5 points.

Against the league of v3 to v14, with v15 at 44.8%, 57.2% and 74.3% (20,000 games, ±0.7 points), more rules for decisions v15 makes at random:

| variant                                                                   | 4 players | 3 players | 2 players |
| ------------------------------------------------------------------------- | --------: | --------: | --------: |
| False Orders swaps a rival's weaker card into the Herald's Region         |     44.5% |     56.6% |     74.6% |
| Clockwork Messengers gets back the strongest card for the weakest         |     45.3% |     57.9% |     74.9% |
| Witch Trial clears the Council with the most rival cards                  |     45.6% |     58.0% |     74.0% |
| Moonlit Foragers takes the Kingdom Card worth most, with the weakest card |     44.6% |     57.4% |     74.2% |
| River Runners takes the Kingdom Card worth most, with the weakest card    |     44.7% |     57.9% |     74.7% |
| Sacrifice draws the strongest card                                        |     45.4% |     57.8% |     74.3% |

Against the league of v3 to v15, with v16 at 43.4%, 55.4% and 70.8% (40,000 games, ±0.5 points), each variant stops placing Supporters once its estimate in the Herald's Region leads every rival's. The estimate counts its own cards, rivals' face-down cards at 4.5 and everyone's Supporters.

| variant                     | 4 players | 3 players | 2 players |
| --------------------------- | --------: | --------: | --------: |
| stop when ahead             |      7.3% |     10.4% |     19.6% |
| stop when more than 3 ahead |      9.7% |     13.5% |     22.3% |
| stop when more than 6 ahead |     29.4% |     38.2% |     49.8% |

Stopping when ahead did as badly as placing no Supporters at all. On v25, in its league (40,000 games), sending them where Medium trailed by least, else to the Herald's Region, won 19.6%, 26.8% and 33.3%. Sending them elsewhere only when already ahead in the Herald's Region won 19.8%, 26.9% and 33.1%. v25 won 45.7%, 56.6% and 70.7%.

In the same league, the strongest Ambush card by the Herald's Region, instead of the strongest card, won 38.5%, 51.5% and 66.3%. The strongest card stays in hand, to Ambush with.

On v16, `decisions.ts` found 83 of 222 Herald decisions clearly wrong at 4 players, more than any other step. Most were the Battlefield over the Necropolis, and the costliest were in the last Round. In the same league:

| variant                                                           | 4 players | 3 players | 2 players |
| ----------------------------------------------------------------- | --------: | --------: | --------: |
| the Herald to the Necropolis in the last Round                    |     42.8% |     55.1% |     68.7% |
| the Herald to a Region with no rival Herald in the last Round     |     42.8% |     55.1% |     68.7% |
| the Herald to the Necropolis once a rival's is on the Battlefield |     43.3% |     51.1% |     54.1% |

The last one raised Medium's average Influence at 4 players from 11.0 to 13.2, without winning more.

Hard, in one seat against Medium v16 at 4 players (200 games), picked differently from Medium at about half its decisions. Three swaps came up most and could become rules. Hard declined Out Beyond the Lights 201 times, out of 2,682 Day Action decisions. It Governed into the Council of Relics instead of Oaths 193 times, out of 1,384 Governing decisions. It claimed the Castle over the Wilderness 186 times, out of 1,444 claims. Against the league of v3 to v15, with v16 at 43.4%, 55.4% and 70.8% (40,000 games, ±0.5 points):

| variant                                                                          | 4 players | 3 players | 2 players |
| -------------------------------------------------------------------------------- | --------: | --------: | --------: |
| take Out Beyond the Lights only when a swap would help                           |     43.7% |     56.6% |     71.6% |
| Govern into the Council of Relics                                                |     18.3% |     28.2% |     44.0% |
| Govern into Relics once it has the most Votes in Oaths                           |     42.5% |     55.1% |     69.7% |
| claim the Castle over the Wilderness with a card of Votes and Strength 9 or less |     42.3% |     54.5% |     68.7% |

At 100,000 games (±0.3 points), the first won 43.5%, 56.4% and 71.5%, and v16 won 43.1%, 55.3% and 70.7%. It became v17.

In the last Round, Hard Governed into Relics 26 times out of 28, declined the Council of Oaths 39 times out of 44, and claimed the Castle over the Wilderness 69 times out of 98. Against the league of v3 to v16, with v17 at 43.1%, 54.7% and 72.3% (40,000 games, ±0.5 points), each of those as a last-Round rule won within 0.5 points of v17. So did ending the last Autumn without any Action, at 43.1%, 55.2% and 72.1%. Nothing in the last Autumn changes the score, so Hard's picks there are ties.

Hard bids lower than Medium. In Rounds 1 to 4 at 4 players (200 games), Hard's Bid averaged Strength 4.6 and Medium's 6.8. Hard bid a 0 in 17% of those Bids, and Medium never does. In the same league, bidding a 0 whenever one is in hand won 43.0%, 52.9% and 71.6%. Bidding one only in Rounds 1 and 2 won 43.5%, 54.1% and 72.0%.

Medium takes and steals Kingdom Cards by each card's worth: how many points a seat gains holding it from the start. v6 measured those on 10,000 games a card, ±1.2 points, and most cards came out between 4 and 5. So the ranking was mostly noise. On v17 at 2 players, `decisions.ts` found 53 of 144 Kingdom Card picks clearly wrong. v18 measured the worths again on v17, 100,000 games a card at each player count. Each card's game deals the same as a game without it, so the differences are paired, and the spread is clear. At 4 players, Merchants' Guild is worth 7.2 points, Midnight Court 6.9, Mysterious Benefactor 6.6, Swansong Horn 6.0 and White Watchtowers 5.9. Most cards are worth 2 to 3, and The Innkeeper 1.1. Midnight Court had measured −1.1. Against the league of v3 to v16, with v17 at 43.1%, 54.7% and 72.3% (40,000 games, ±0.5 points):

| worths used                           | 4 players | 3 players | 2 players |
| ------------------------------------- | --------: | --------: | --------: |
| the 4-player worths, which became v18 |     50.7% |     62.5% |     78.9% |
| the average over 4, 3 and 2 players   |     49.2% |     60.6% |     76.3% |
| each player count's own worths        |     50.7% |     60.7% |     73.7% |
| the 2-player worths                   |     46.4% |     57.4% |     73.7% |

Measured again on v18, most worths held. Swansong Horn fell from 6.0 to 2.9, and Emboldened Brigands from 4.6 to 2.8: once every rival values a card, they steal it. Against the league of v3 to v17, with v18 at 43.9%, 56.4% and 71.0%, those second worths won 41.1%, 53.9% and 69.6%. v18 still scored a steal 1 above a take. At 100,000 games (±0.3 points), v18 won 43.7%, 56.1% and 70.6%. Scoring a steal the same as a take won 45.6%, 57.2% and 71.1%, and it became v19. Scoring a steal 1 below a take won 44.7%, 56.4% and 70.3%. Scoring it 2 above won 43.7%, 56.2% and 70.5% (40,000 games).

Measured again on v25 at 4 players (100,000 games a card), the worths had moved further. Merchants' Guild rose from 7.2 to 8.5, White Watchtowers from 5.9 to 7.2 and Mustering Banner from 2.4 to 4.1. Midnight Court fell from 6.9 to 2.4, Swansong Horn from 6.0 to 2.1 and Adventuring Party from 2.5 to 0.1. Hidden Lanes and Abandoned Estate measured −1.2 and −1.3: holding them from the start lost games. Against the league of v3 to v24, with v25 at 45.7%, 56.6% and 70.7% (40,000 games, ±0.5 points), the v25 worths alone won 45.9%, 57.1% and 71.3%: within the noise. The average of the v17 and v25 worths won 48.0%, 59.0% and 72.6%. At 100,000 games (±0.3 points), with v25 at 45.5%, 56.4% and 70.5%:

| worths used                           | 4 players | 3 players | 2 players |
| ------------------------------------- | --------: | --------: | --------: |
| a quarter v25's, three quarters v17's |     48.1% |     58.7% |     72.3% |
| the average, which became v26         |     47.8% |     58.5% |     72.4% |
| three quarters v25's, a quarter v17's |     46.2% |     57.1% |     71.4% |

At a table of bots using the average, v25 won 1.5 points less than the average at 4 players, 1.4 at 3 and 2.5 at 2. Each measurement holds a card's worth against a table that values cards one way. A guess, untested: the average hedges between two tables, and the newest measurement overfits to v25's own table.

Measured a third time, on v26, the worths moved less: Adventuring Party fell to −1.2 and Hidden Lanes to −2.3. In v26's league, with v26 at 46.8%, 57.5% and 71.0% (40,000 games, ±0.5 points), the v26 worths alone won 45.6%, 56.5% and 70.5%. The average of all three measurements won 47.1%, 58.0% and 70.7%. Half the v26 worths and a quarter each of the others won 46.9%, 58.0% and 70.9%. Both are within the noise, so the worths have settled. At 2 players, the Herald's home had drifted too. On v23 the Shrine had lost 1.4 points to the Battlefield. In v26's league (40,000 games), the Castle won 69.8%, the Wilderness 71.4%, the Harvest Field 71.2%, the Shrine 73.3% and the Necropolis 70.0%, against v26's 71.0%. At 100,000 games (±0.3 points), the Shrine won 72.7% and v26 70.3%. At a table of bots that use the Shrine, v26 won 46.3% and the Shrine 50.0%. The Shrine at 2 players became v27. On v27 at 2 players, 2.5 times an even share of Supporters played exactly like 3, at 72.6%. 4 times won 71.8% (40,000 games). Bidding closest to Strength 5 won 71.4%. Bidding closest to 7 won 72.8% at 100,000 games, against v27's 72.5%: a tie.

With the Herald on the Shrine, the Region below is the Castle's and the Wilderness's. Placing the next strongest card by the Region above, the Harvest Field's and the Battlefield's, won 75.3% at 2 players in v27's league, 2.7 points more than v27 (40,000 games). At a table of bots that place that way, v27 won only 36.0%. That placement became v28 at 2 players. At 3 and 4 players it cycled like v24's placements: it won 50.7% and 59.9% in the league, 3.9 and 2.8 points more than v27. But at a table of bots that place that way, v27 won 34.9% at 4 players and 43.0% at 3, about 10 points over a fair share. v28's league holds v27 too, so its row is lower than v27's at every player count. On v28 at 2 players, the Shrine still beat every other Herald home. In v28's league, the Castle and the Wilderness each won 66.0%, the Harvest Field 60.7%, the Battlefield 60.3% and the Necropolis 68.7%, against v28's 71.8% (40,000 games). Against a table of v28 bots at 2 players, two rules were each worth less than a point: answering yes to optional effects, and the Necropolis rule. In the league, v28 without the yes rule won 44.1%, 55.1% and 71.6%: a tie. Without the Necropolis rule it won 38.3%, 48.0% and 70.9%. At 2 players, placing the strongest card above the Herald's Region and the next strongest on it won only 54.3%.

The Bid's target held on the new worths. Bidding one lower, 6 or 5 at 2 players, won 43.5%, 55.8% and 69.2%. Bidding one higher won 43.4%, 51.5% and 71.5%. Buying the cheapest card first won 46.7%, 58.2% and 71.2%, against v26's 46.8%, 57.5% and 71.0%: within the noise, as on v13. Journeying with the card with the most Lore won exactly what v26 won. The Supporters' share held too. At 3 and 4 players, 1.75 times an even share won 45.6% and 56.5%, and 2.5 times 46.1% and 58.6%. At 3 players and 100,000 games (±0.3 points), with v26 at 57.2%, 2.5 and 3 times both won 57.7%: within the noise of a difference.

Returning the Bid still makes no difference with the new worths. Against the league of v3 to v18, with v19 at 45.1%, 55.7% and 71.4% (40,000 games, ±0.5 points), three variants returned it. Returning it in the last Round won 44.6%, 55.4% and 71.0%. Returning it in the last Round unless a card is worth 4 won 44.3%, 55.4% and 71.3%. Returning it whenever no card is worth 2.5 won 45.6%, 55.9% and 71.5%.

Bidding by the new worths loses too. In the same league, three variants changed the Bid by the best card face up on the Great Road or the Kingdom Deck. Bidding 2 Strength higher when that card is worth 5 won 39.0%, 53.2% and 71.7%. Bidding higher or lower by its worth less 3 won 33.2%, 45.6% and 64.9%. Bidding the weakest card when it's worth under 3 won 45.0%, 55.8% and 72.0%.

Hard declined the Council of Oaths in 128 of 391 Autumns at 4 players (200 games). Medium should still take it every time. In the same league, never taking it won 19.9%, 27.2% and 43.3%. Taking it only in Rounds 1 and 2 won 28.8%, 38.2% and 54.6%.

Hard declined The Door in the Night in 92 of about 190 Clashes. In the same league, using it only when behind won 45.2%, 56.3% and 71.8%, within the noise of v19. Never using it won 43.7%, 54.3% and 70.1%. Declining its second marker, which lets the card Ambush from the Discard Pile, won 44.8%, 55.9% and 71.5%.

Hard also declined Ambushes and one-use Kingdom Cards that Medium spent when behind. Three variants spent them only when the gap was small. Behind by at most 5 won 45.7%, 56.9% and 71.6%. Behind by at most 10 won 45.0%, 56.2% and 71.5%. Behind by less than the strongest card in hand won 47.4%, 57.4% and 72.0%. At 100,000 games (±0.3 points), v19 won 44.6%, 55.7% and 71.0%, and the last variant won 47.1%, 57.0% and 71.5%. It became v20. Behind by at most the strongest card won 46.5%, 57.1% and 71.5%.

v20 still Ambushed with its strongest card. Ambushing with the weakest card that puts it ahead, and the strongest when none does, won 0.8, 1.3 and 0.8 points more than v20 at 40,000 games. At 100,000 games, with v20 at 45.0%, 55.4% and 69.0%, it won 45.4%, 56.2% and 69.6%. It became v21. Keeping 2 Strength to spare won 45.5%, 55.6% and 69.3%.

Against the league of v3 to v20, with v21 at 45.6%, 55.9% and 70.0% (40,000 games, ±0.5 points), spending a one-use Kingdom Card whenever behind, at any gap, won 45.0%, 55.3% and 70.0%.

Medium cashes Relics at random when the Council of Relics pays. In the same league, cashing the Relic with the most Votes every time won 45.8%, 55.9% and 70.1%. Never cashing one won 44.9%, 55.3% and 70.2%. Hard Governed into Relics instead of Oaths in 217 of 1,492 Governs at 4 players (200 games). Governing into Relics every time, and cashing them, won 23.6%, 31.0% and 45.0%.

The Bid's target was last tuned on v12. In the same league, v21 bid closest to 3 more than the player count. A target of 2 more won 43.5%, 53.6% and 70.2%. 4 more won 41.1%, 56.9% and 71.4%. A flat 6 won 43.5%, 55.9% and 71.4%. So 4 more helps at 2 and 3 players, and 8 is too high at 4. At 100,000 games (±0.3 points), with v21 at 55.4% and 69.9% at 3 and 2 players, a flat 7 won 56.7% and 70.3%. 4 more, at most 7, won 56.7% and 71.2%. It became v22. At 4 players it still aims for 7, as v21 did.

v12 had tuned the Supporters' share too. In the same league, with v22 at 43.3%, 55.3% and 68.8%, 1.5 times an even share won 40.3%, 51.0% and 64.2%. 3 times won 42.3%, 55.5% and 70.5%. At 2 players and 100,000 games, with v22 at 69.0%, 2.5 times won 70.0%, 3 times 70.2% and 4 times 68.7%. 3 times at 2 players became v23. Valuing a rival's face-down card at 3 or 6 Strength, instead of 4.5, when deciding to Ambush won within the noise: 42.9%, 55.3% and 68.4%, and 44.0%, 55.2% and 68.9%.

v13's cap still holds. Against the league of v3 to v22, with v23 at 43.2%, 54.3% and 71.4%, never Governing or Journeying with a card stronger than 8 won 43.1%, 54.0% and 70.7%. No cap at all won 40.4%, 49.0% and 64.8%. Bidding closest to 8 at 3 players won 47.5% there, against v23's 54.3%.

On v23 at 4 players (400 games, a decision in 20), `decisions.ts` found the Herald's Location clearly wrong at 139 of 436 decisions, most often the Battlefield where playouts chose the Necropolis. In the same league, sending the Herald to the Necropolis when the Discard Pile held at least 3, 5 or 8 cards, unless a rival's Herald was elsewhere, won 43.6% to 43.9% at 4 players, 54.4% to 54.7% at 3 and 70.2% to 71.2% at 2: within the noise. Playouts also skipped School of the Streets and Night Raids. Never taking School of the Streets won 39.0%, 49.8% and 68.2%. Taking it only with an Heir by a Region won 43.5%, 54.4% and 71.6%. Never taking Night Raids won 43.5%, 53.9% and 71.0%.

v20 and v21 Ambush from hand, so keeping the strongest card out of the Regions might pay now. It still doesn't. In the same league, placing the next three strongest and keeping the strongest in hand won 25.4%, 30.8% and 41.3%.

On v8, every Herald Location but the Necropolis lost to the Battlefield. That has changed. In the same league, Medium sent its Herald somewhere else when no rival's Herald was there:

| the Herald, when no rival's is there | 4 players | 3 players | 2 players |
| ------------------------------------ | --------: | --------: | --------: |
| the Battlefield (v23)                |     43.2% |     54.3% |     71.4% |
| the Castle                           |     44.3% |     54.8% |     68.8% |
| the Wilderness                       |     44.6% |     55.2% |     70.6% |
| the Harvest Field                    |     44.2% |     54.7% |     71.4% |
| the Shrine                           |     44.5% |     54.7% |     70.0% |
| the Necropolis                       |     43.7% |     54.0% |     70.0% |

Claiming the Harvest Field before the Battlefield won 43.9%, 54.0% and 71.1%. Every league player's Herald goes to the Battlefield, so a Herald elsewhere might win only by avoiding them. It doesn't. At a table where every other seat sent its Herald to the Wilderness, v23 won 1.5 points less than a Wilderness Herald at 4 players, 1.4 less at 3 and 1.3 less at 2. Where every other seat used the Shrine, v23 won 1.5, 2.3 and 2.5 points less than a Shrine Herald. At 100,000 games (±0.3 points), with v23 at 43.1% and 54.0%, the Wilderness won 44.1% and 54.6%, and the Shrine 44.1% and 54.4%. The Wilderness at 3 and 4 players became v24. At 2 players the Battlefield stays.

Chasing rival Heralds still pays. Against the league of v3 to v23, with v24 at 42.4%, 54.0% and 68.4% (40,000 games, ±0.5 points), a Herald that always went home won 32.5% at 4 players and 35.7% at 3. A Herald that kept away from Regions with rival Heralds won 33.7%, 36.4% and 34.7%.

Where the second and third cards go is a cycle. With its Herald on the Wilderness, v24 places its next strongest card by the Harvest Field and Battlefield, the Region below. Placing it by the Shrine and Necropolis instead won 47.7% at 4 players and 57.1% at 3 in the same league, 5.3 and 3.1 points more than v24. It lost 11.8 points at 2. But at a table of bots that place that way, v24 won 34.1% at 4 players and 40.5% at 3, and the new placement only 24.8% and 33.5%. Every league player before v24 puts its strongest card by the Battlefield. A reading that fits the data but isn't tested: the new placement wins by putting its weakest card there and its next strongest where they don't. Weighing only the Herald's Region, with the other two at random, cycled the same way: 46.8%, 57.3% and 62.0% in the league, then 32.2% and 39.5% at a table of the new placement, where v24 won 34.1% and 40.5%. Dropped from v24, the Herald step won 6.7 points at 4 players and 2.7 at 3 against a table of v24 bots (40,000 games). It lost 17.0 points at 2. In the league, the random Herald won 34.7% at 4 players and 42.2% at 3. A Herald that joined at most one rival's, else went home, then to the Battlefield, cycled too. It won 37.8% and 48.4% in the league, and 34.8% and 39.9% against a table of v24 bots. Joining at most two rivals won 41.2% and 54.0% in the league, and 29.3% and 33.5% against v24 bots.

On v24 at 4 players (400 games, a decision in 20), `decisions.ts` found the Herald clearly wrong at 161 of 405 decisions. In 85 of them, playouts chose the Battlefield over the Wilderness. Those playouts run among v24 bots, where the Herald rule cycles. Sending the Herald to the Battlefield in the last Round lost 0.3 points at 4 players and 0.9 at 3 in the league, and 1.0 and 1.1 against v24 bots.

A Herald that still chased rivals but picked its home at random didn't escape the cycle. In v26's league, with v26 at 46.8% and 57.5% (40,000 games), a home picked between the Wilderness and the Battlefield won 46.1% and 57.2%. A home picked among all six Locations won 46.3% and 57.2%. Against a table of v26 bots, both won 24.3% at 4 players, under a fair share. At 3 they won 32.5% and 32.8%. So the random Herald that beat v26 bots won by not chasing them.

The drops on v24 found three rules worth nothing. Without them, against the league with v24 at 42.4%, 54.0% and 68.4% (40,000 games, ±0.5 points), a bot won 43.2%, 54.7% and 68.5% when it rallied at random. It won 42.5%, 53.8% and 68.1% when it kept every card that Eliminates, and 42.2%, 53.7% and 68.0% when it replaced Kingdom Cards at random. A random Rally beating the two strongest cards was the surprise. In the same league, other Rally rules won:

| Rally (any two) brings back                        | 4 players | 3 players | 2 players |
| -------------------------------------------------- | --------: | --------: | --------: |
| the two strongest Active cards (v24)               |     42.4% |     54.0% |     68.4% |
| nothing                                            |     39.6% |     50.7% |     64.5% |
| the strongest card only                            |     42.6% |     53.3% |     67.2% |
| cards with Votes or Lore first, then the strongest |     45.6% |     56.2% |     70.1% |
| the two weakest Active cards                       |     46.6% |     57.7% |     70.5% |

At 100,000 games (±0.3 points), with v24 at 42.5%, 53.9% and 68.4%, the two weakest won 46.4%, 57.3% and 70.4%. Cards with Votes or Lore first, then the weakest, won 46.7%, 57.2% and 70.5%: no better. At a table of bots that rally the weakest, v24 won 2.4, 3.1 and 2.4 points less than they did. The two weakest became v25.

Part of the gain was a tie. v24 scored a Strength 0 card the same as stopping, and stopping came first, so it never rallied a 0. The Rally card itself is a Strength 0 Trader with 2 Votes and 2 Lore. Rallying the strongest with the 0s included won 44.4%, 54.8% and 69.7% in v25's league, where v24 won 42.4%, 53.0% and 69.1% and v25 45.7%, 56.6% and 70.7%. Why weak cards beat strong ones in hand isn't tested. One guess: a weak card in hand is the next one Medium Governs or Journeys with, and a strong card in the Discard Pile comes back at the Necropolis.

Two other rules pick the strongest card, so the weakest might beat them too. It doesn't. In v25's league, Salt Toughness bringing back the weakest card won 45.8%, 56.4% and 69.9%. Breaking a tie with the weakest card won 43.8%, 54.2% and 67.8%. Never breaking a tie won 39.3%, 49.0% and 63.9%. A strong card that Rallies itself is another matter. Never using Rally (self) won 39.7%, 48.2% and 59.9%: an Heir back in hand is worth far more than a weak card.

The drops on v25 found keeping cards worth nothing. That rule answers five optional effects with yes. Answering no to any one of them, in the same league, won 44.7% to 46.1% at 4 players, 55.5% to 56.6% at 3 and 70.1% to 70.7% at 2: no better than v25. Journeying with the strongest card up to Strength 9, instead of the weakest, won 44.7%, 55.2% and 69.7%.

Hard Retreated in 35 Clashes where Medium never does. Against the league of v3 to v19, with v20 at 45.1%, 55.6% and 69.2% (40,000 games, ±0.5 points), Medium Retreated whenever behind by at least its strongest card in hand. Pulling back the strongest card and the weakest both won 44.7%, 55.3% and 68.3%. Retreating in the last Round as well won 44.4%, 54.6% and 68.8%.

Hard declined Out Beyond the Lights in 94 Clashes where a swap would have helped. At 100,000 games (±0.3 points), with v20 at 45.0%, 55.4% and 69.0%, two variants were within the noise. Using it only when behind won 45.5%, 55.6% and 69.6%. Using it only when one swap could close the gap won 45.5%, 55.8% and 69.4%.

Hard stopped drawing at the Necropolis in 127 of 903 draws. In the same league, drawing only when the Discard Pile's average Strength was at least the Deck's won 42.9%, 52.5% and 65.8% (40,000 games).

Hard also declined to buy Wandering Embassy, Arch Agitant and Moonshine Cove. At 4 players in the same league, with v20 at 45.0% (100,000 games, ±0.3 points), one variant at a time never bought one of the 20 cards on the Sites of Power. Only five cards mattered. Never buying The Storyteller won 41.1%, Arch Agitant or The Mask Maker 42.0%, The Viceroy 42.4%, The Door in the Night 44.1% and Bringer of the Word 44.2%. Every other card came out between 45.0% and 45.6%, within the noise. Moonshine Cove was the highest. So buying the strongest card holds.

Hard also ended Action Steps without the Council of Secrets (37 times), Moonshine Cove (35) and False Orders (35). In the same league (40,000 games, ±0.5 points), never taking one of them changed nothing. Without the Council of Secrets, Medium won 45.1%, 55.3% and 69.3%. Without Moonshine Cove it won 45.5%, 55.4% and 69.6%, and without False Orders 45.3%, 55.2% and 69.8%.

Medium spends its one-use Tactics the first time it can. Holding School of the Stones, School of the Streets, Night Raids and School of the Storms until Round 3 won 42.9%, 54.7% and 69.0% in the same league. Holding them until the last Round won 41.8%, 53.7% and 68.1%.

Each row was measured when its version was new, against the league of the time. v6 played against a league with itself in it, so its row is lower than v5's.
