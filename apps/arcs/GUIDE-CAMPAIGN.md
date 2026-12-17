# Arcs: the Blighted Reach campaign

Arcs is a game of fleets, cities and a shifting Court for 2 to 5 players. Cole Wehrle designed it. Leder Games published it. Buried Giant Studios owns it now. The Blighted Reach is its campaign for 2 to 4 players: three games in a row, called Acts, where each player plays a Fate with its own cards and objective.

This is a strategy guide to the campaign, written by a simulator. The base game has [its own guide](GUIDE-BASE.md), and the campaign builds on it. Learn the base game's play there first. The simulator plays tens of thousands of campaigns by the rules and measures what wins. Every piece of advice below comes with the numbers behind it.

The advice is only as good as the simulation. The simulation follows Buried Giant's rules library. Where the rules leave something open, `RULINGS.md` lists how the simulator reads it. Nobody has checked the simulator against real tables.

**This guide has blind spots.** Everything in it comes from bots playing bots. A card or tactic the bots play badly looks worse than it is. A card or tactic the bots play badly against looks better than it is. The bots guess hidden Conspiracies only by who led each ambition when the Conspiracy went down. So the Conspirator wins far more among bots than among people. The bots don't bluff, read a table, or gang up on a leader the way people do. They barely negotiate. Treat a number here as what works against bots like these. Where people's results exist, the guide sets them beside the bots'.

Known gaps, each of which could change the advice once it's closed:

- **Summits.** Bots barely negotiate. They answer proposals, but they rarely call a Summit or propose one. So Favors, trades and the Fates that run on them, the Magnate first, look weaker here than at a table of people. A bot that calls every Summit and proposes the trade both seats' playouts favor won no more than one that never does (6,000 campaigns each, ±0.04 of a fair share). Its playouts end with the next chapter, and Medium plays them out. A trade pays off over a whole Act, through Favors and resources that Medium seldom uses well.
- **Conspiracies.** Bots guess a Conspiracy only when it could name the player who led its ambition alone when the Conspirator placed it. Guessing that way cut Medium's Conspirator from 75% wins to 66% (8,000 campaigns each). Rivals who always guessed right would cut it further. A guesser that infers the color from play isn't built yet.
- **Too many C Fates.** Bots don't help each other finish Act II. So two or more of them fall to a C Fate in 94% of 4-player campaigns, and a C Fate then wins most of them (see Act III). People learn to avoid that, so the C Fates look stronger here than at a table of people.
- **Act I objectives.** Hard bots almost never complete an A Fate's objective: 0% to 9% of the time, against 62% for people playing the Advocate. So the Act I advice below says little about completing your objective. It mostly says how A Fates do when nobody completes theirs.
- **Rare Fates.** Hard held most B and C Fates in only 38 to 67 campaigns each. The Admiral, the Planet Breaker and the Survivalist have only 95 to 118 campaigns each at a table of Hard.
- **Rules not in the engine yet.** Rogue Admirals, attaching a card to the Council on its Decided side, frozen resources that can't be given, cards with resource slots, and resolving all hits before effects of harm. `RULINGS.md` lists them.
- **Unconfirmed readings.** Some campaign readings that no ruling covers are in `RULINGS.md`, and not all of them are confirmed. None of the ones tested moves a Fate's wins among bots by more than about 2 points.

Claude Opus 5.5 wrote the simulator and this guide in Claude Code.

## The campaign in a minute

You need the base game's rules first: the [base guide](GUIDE-BASE.md#the-rules-in-a-minute) has them in a minute. The campaign adds these.

- **Acts.** A campaign is three Acts. Acts I and II last 3 chapters each, and Act III lasts 4. No Act ends early on Power.
- **Fates.** At the start, each player picks an A Fate from 2. A Fate is a role with its own cards and an objective. After Act I, a player who completed their objective draws 1 B Fate. They keep their Fate or take the B Fate. A player who failed picks a B Fate from 2. After Act II, the same happens with C Fates.
- **Objectives.** An objective is a track on the Power track. Your Fate's cards say what advances it. You complete it when you reach 0.
- **Intermissions.** Between Acts, each player resolves their Fate's Resolution card. A player who failed loses a Power for every space left. Most damaged pieces are destroyed. The player with the most Power takes the initiative, and everyone with more than 1 Power loses half of it.
- **Act III.** A C Fate has a final objective. Completing it with at least 1 Power wins the campaign at the end of a chapter. A kept A or B Fate has two grand ambitions instead: goals that give Power each chapter without being declared. Otherwise, the most Power after Act III's fourth chapter wins.
- **The Empire.** Everyone starts as a Regent of the Empire. A Regent acts with Imperial ships in systems where they have their own pieces. Regents can't harm or tax each other in systems with Imperial ships. One Regent is the First Regent. The First Regent governs the Empire and collects its resources. A Regent can leave the Empire and become an Outlaw. Outlaws battle Regents freely, and the Empire can attack them.
- **The Blight and the Free States.** The Blight spreads through the Reach. It takes 2 hits to damage. In Crises it hits ships, and in Intermissions it destroys buildings in systems with no ships. Free cities and starports belong to nobody. You can tax and build at the ones you control.
- **Events.** Event cards join the action cards. An Event card, or securing the Imperial Council from the Court, triggers events. In a **Summit**, players trade pieces and Favors, Rival agents held as debts. In the **Crises**, the Blight and some cards attack. In the **Edicts**, the First Regent governs the Empire. Fates add more Edicts, laws and Summit actions as the campaign goes.
- **Flagships.** Some Fates give a Flagship. It's a big ship with upgrade slots that you fill with your own cities and starports.

## Reading the numbers

Almost every number here is a **win rate**: the share of campaigns a player wins, out of thousands of campaigns from different deals.

- **A fair share** is what you'd win if everyone were equally good: 1 in however many are at the table. That's 50% at 2 players, 33.3% at 3 and 25% at 4.
- **Points** are percentage points of win rate. A Fate that gains 4 points takes a player from 25% to 29% of campaigns at 4 players.
- **The bots** are the ones you can play online. **Medium** plays the base guide's cheat sheet, and in a campaign the campaign cheat sheet below too. **Hard** is Medium with learned models making its decisions. It searches too: at each action, it plays its best options out to the end of the chapter on many deals of the hidden cards.
- **Done** is how often a player completes that Act's objective with the Fate.
- **Left** is the average number of spaces left at the Act's end. Each one costs a Power at the end of Acts I and II.
- **Wins** is how often the player holding the Fate wins the whole campaign.
- Hard plays one seat against Medium bots, both as they play online. Hard races its best actions and every card play to the end of the chapter, on 16 deals of the hidden cards. It scores each playout by its chance to win the campaign, which a learned model estimates from the board. Medium plays the Fate advice below. A Hard that also raced the Fate decisions that aren't actions tied in win share: 2.51× a fair share to the online Hard's 2.57× (960 campaigns, ±0.08). Those decisions are leaving the Empire, Parade Fleets, calling a Summit and exporting.
- I ran 240 campaigns for each Fate, at 2, 3 and 4 players in turn, on 2026-12-09. In each run, Hard picked that Fate whenever it was offered. Hard reaches a B or C Fate only after failing an objective. So it held a B or C Fate in only 38 to 67 of its run's campaigns. **Campaigns** is that count.
- A fair share of wins is 36% here, averaged over the player counts.
- **The Fate-player** plays for its objective, the way people seem to. It's Medium with steps that chase the objective. Where the Fate advice below cites the Fate-player, it played one seat through Act I against Medium bots. Its wins there are its chance to win the campaign from the end of Act I, from playouts with Medium in every seat.
- **The noise.** With 240 campaigns, a done rate is within about 6 points. With 50, it's within about 14.
- Medium's numbers come from 40,000 other campaigns with the online Medium in every seat, on 2026-12-09. Each Fate was held in 4,000 to 30,000 of them. Medium picked by an older list. It never held the Admiral, the Planet Breaker or the Survivalist.
- **Hard everywhere: fate-won** is how often a seat that held the Fate won the campaign still holding it, with Hard in every seat (3,000 campaigns at 2 to 4 players, 2026-12-10). A Fate kept into a later Act can still fate-win. The other Hard columns come from Hard against Medium, so this one is from a different table. HRF's post gives no fate-wins by Fate. For the C Fates, its 39% completion with Power is close to one, pooled.
- **People** are about 200 campaigns that real players finished at 3 and 4 players on [HRF](https://hrf.im/play/arcs-br), an online version of the campaign. Haunt Roll Fail made HRF. They counted those campaigns in May 2026 in the BoardGameGeek thread [Full Campaign on HRF](https://boardgamegeek.com/thread/3666431/article/47677264#47677264). There, **wins** is how often a player who picked the Fate won. A fair share is about 29%. Each Fate was picked in only 25 to 60 of those campaigns, so these numbers are rough. They're noisy in other ways too. People chose their Fates. Their tables mixed skills. HRF counted only finished campaigns. HRF's rules differ from ours in places. Read them as a gut check on the bots, not as a target.
- **One group** shared 31 campaigns of their own at 4 players in [a post on r/Arcs](https://www.reddit.com/r/Arcs/s/NfPhrDBMho). Their numbers are counts like "3 of 7". One group's habits shape them. That group also scores its campaigns with house points that penalize taking a C Fate. The guide quotes them where they show something HRF's numbers don't.

## What the campaign rewards

- **Hard wins with any Fate.** It won 83% to 89% of campaigns with each A Fate. Its share of wins ranged from 2.42 to 2.61 times a fair share. Those differences are within the noise of ±0.17. The Fate matters less than playing well.
- **Play to win the campaign, not to finish the objective.** Each space left costs a Power at the end of Acts I and II. Hard scores its playouts by its chance to win the campaign. It ends Act I with 3 to 10 spaces left, and wins 83% to 89% of campaigns (240 campaigns each). It completes the Advocate only 7% of the time. Completing an A Fate is worth little, as the next section shows. Medium ends Act I with 9 to 16 spaces left on most Fates.
- **The other players' Fates don't matter until Act III.** In 40,000 campaigns with Medium in every seat, an A Fate's chances didn't depend on which Fates sat beside it. In Act III they did. Nearly all of that came from the Conspirator.

## The campaign cheat sheet

Medium plays these rules in campaigns, and so does Hard between its searches. With all of them, Medium wins 1.81 times a fair share at a table of Medium bots that play none of them. I measured each rule by dropping it alone, in 40,000 campaigns on 2026-12-10. **Worth** is how much of a fair share Medium loses without the rule. The noise on each is about ±0.02.

| Rule                                                                                                                                       | worth |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----: |
| Pick Fates by the list in "Which Fate to pick".                                                                                            |  0.32 |
| In each Act's setup, place a city before a starport, on the planet whose resource you want most, in the cluster with the fewest buildings. |  0.13 |
| Upgrade your Flagship whenever you can, with a city before a starport.                                                                     |  0.06 |
| Stay in the Empire. Leaving whenever you can costs this much.                                                                              |  0.04 |
| When the Council resolves, resolve its edicts, not its crises.                                                                             |  0.04 |
| When you govern, enforce the Policy in place. Don't change it.                                                                             |  0.04 |

- **A Favor is worth little among bots.** I copied campaigns at the start of a chapter in Act I or II. In one copy a Rival gave a seat a Favor. Both copies played on with Medium in every seat. The Favor gained 0.3 points of campaign wins (±0.4, 29,843 campaigns). Giving a Rival a resource cost 0.7 points (±0.7). Trading a resource for a Favor cost the same. Bots rarely call Summits, so they seldom cash a Favor in. At a table of people, a Favor likely buys more (see the known gaps).
- **As the Founder, leave the Empire in Act I's first chapter or not at all.** At 3 and 4 players, leaving early completes the objective and costs no wins among bots. At 2 players, stay (see the Founder below).

## What completing a Fate is worth

Players who complete their objective win more often. But they were often ahead already, so that comparison overstates what completing is worth. Instead, I copied campaigns at the end of Act I or II. In one copy I completed one seat's objective. In the other I failed it, with its spaces left. Both copies played on to the campaign's end, with Medium in every seat. The difference in that seat's wins is what completing is worth. That's 40,000 campaigns at 2, 3 and 4 players in turn, on 2026-12-09.

| Fate      | campaigns | wins, done | wins, failed | worth | Fate           | campaigns | wins, done | wins, failed | worth |
| --------- | --------: | ---------: | -----------: | ----: | -------------- | --------: | ---------: | -----------: | ----: |
| Caretaker |     2,469 |        40% |          36% |  +4.0 | Hegemon        |     2,865 |        49% |          30% | +19.3 | 0%   |
| Partisan  |     2,439 |        41% |          37% |  +4.0 | Pirate         |       673 |        35% |          26% |  +8.2 | 0.1% |
| Magnate   |     2,537 |        45% |          41% |  +3.4 | Blight Speaker |     3,547 |        43% |          36% |  +6.8 | 0%   |
| Believer  |     2,588 |        40% |          38% |  +2.5 | Warden         |     4,197 |        44% |          39% |  +4.9 | 0.1% |
| Admiral   |     2,493 |        36% |          35% |  +1.4 | Peacekeeper    |     2,175 |        33% |          34% |  -0.2 | 0%   |
| Steward   |     2,467 |        32% |          30% |  +1.1 | Pacifist       |     4,819 |        34% |          36% |  -1.7 | —    |
| Advocate  |     2,489 |        38% |          38% |  -0.1 | Pathfinder     |     1,428 |        26% |          28% |  -2.1 | 0%   |
| Founder   |     2,518 |        35% |          36% |  -1.5 |                |           |            |              |       | 0%   |

- **Worth** is in points of campaign wins. The noise is about ±2.6 points for an A Fate. For a B Fate it's ±1.8 to ±4.9.
- **Completing an A Fate is worth little.** Every A Fate's worth is within the noise. Failing still costs a Power for each space left, and these seats failed with 5 to 16 spaces left. Act I's Power barely decides the campaign.
- **Completing the Hegemon is worth 19 points.** No other Fate comes close. The Pirate, the Blight Speaker and the Warden are worth 5 to 8. The Peacekeeper, the Pacifist and the Pathfinder are worth nothing.
- **After a failed B Fate, the bots did best with the Conspirator.** Its holder won 61% to 66% of campaigns. The other C Fates' holders won 12% to 35%. Bots guess Conspiracies only by the ambition's leader when each went down, so expect less at a table of people (see the Conspirator below).
- **Under Hard, completing is worth almost nothing among bots.** I made the same copies with Hard playing the seat after the copy, against Medium, on 2026-12-10. The A Fates pooled were worth +1.0 (±4.3, 400 campaigns). The Hegemon was worth +4.2 (±4.1, 239 campaigns). The Planet Breaker was worth -0.4 (±5.7, 255 campaigns). Hard won 84% to 97% of these campaigns whether it completed or not. Wins that high leave little room for any worth to show.

## With Hard in every seat

The tables below seat Hard against Medium. Strong players face strong Rivals, so I also played 3,000 campaigns with Hard in every seat, at 2, 3 and 4 players in turn, on 2026-12-09. Each Fate below was held in 242 to 2,236 of them. A fair share of wins is 33% here, averaged over the seats. **Done** is how often the holder completed that Act's objective. **Wins** is how often the holder won the campaign.

| A Fate    | done | wins | B Fate         | done | wins | C Fate      | done | wins |
| --------- | ---: | ---: | -------------- | ---: | ---: | ----------- | ---: | ---: |
| Magnate   |   0% |  35% | Hegemon        |  90% |  52% | Conspirator |  52% |  53% |
| Steward   |  11% |  35% | Pathfinder     |  23% |  39% | Overlord    |  30% |  36% |
| Believer  |   4% |  34% | Pirate         |   6% |  36% | Guardian    |  28% |  32% |
| Partisan  |  11% |  33% | Warden         |  42% |  31% | Naturalist  |   5% |  17% |
| Advocate  |   2% |  32% | Pacifist       |   7% |  29% | Redeemer    |  11% |  16% |
| Caretaker |  16% |  32% | Blight Speaker |  22% |  28% | Judge       |   2% |  15% |
| Founder   |   0% |  30% | Peacekeeper    |   1% |  28% | Gate Wraith |   2% |  14% |

- **The A Fates still barely differ.** Their holders won 30% to 35% of campaigns. Hard completes them rarely, and that's the right play: completing an A Fate is worth little (see above).
- **The Hegemon is the B Fate to take at a strong table.** It completed Act II 90% of the time and won 52% of its campaigns. A kept Hegemon won 52% of all campaigns it reached Act III in (1,007).
- **The Conspirator still leads Act III among bots.** It won 53% of its campaigns. The next best C Fate won 36%. Bots guess Conspiracies only by the ambition's leader when each went down, so expect less at a table of people.
- **Strong Rivals cut every other Fate's completion.** With the same Hard against Medium, the Blight Speaker completed 48% and the Warden 51%. Here they completed 22% and 42%. The Pathfinder fell from 29% to 23%. The Pacifist fell from 12% to 7%.
- The Founder's 0% comes from staying in the Empire. The Founder advances only as an Outlaw, and the online Hard never leaves. Medium leaves in chapter 1 at 3 and 4 players, which costs it no wins (see the Founder below).
- Nobody held the Admiral, the Planet Breaker or the Survivalist. The Hard in this table picked by an older list, which put each of them last in its Act. So on 2026-12-10 I gave one seat each of them, with Hard in every seat. The Admiral won 37% and never completed (100 campaigns). The Planet Breaker won 38% and never completed (118 campaigns). Most ended Act II with 1 of its 6 Fragments. The Survivalist won 37% and completed 33% (95 campaigns). All three won about a fair share, within ±10 points.

## Which Fate to pick

You pick from 2 Fates three times: at the start, after Act I and after Act II. Pick the one higher on this list. After Acts I and II you may also keep a Fate you completed. I copied campaigns at each pick, gave one copy each Fate offered, and played both on to the end with Medium in every seat. **Edge** is how many points of campaign wins a Fate gains over the average Fate offered beside it. That's 80,000 campaigns on 2026-12-09, about 6,000 picks of each Fate (±0.8 points). Medium and Hard both pick by this list.

| A Fate    | edge | B Fate         | edge | C Fate              |  edge |
| --------- | ---: | -------------- | ---: | ------------------- | ----: |
| Magnate   | +2.8 | Hegemon        | +4.4 | Conspirator         | +13.0 |
| Believer  | +0.9 | keep Caretaker | +2.9 | keep Hegemon        | +10.7 |
| Partisan  | +0.6 | Warden         | +2.8 | keep Warden         |  +7.9 |
| Advocate  | +0.1 | Blight Speaker | +1.8 | keep Blight Speaker |  +5.3 |
| Founder   | −0.5 | keep Steward   | +1.5 | keep Pathfinder     |  +3.0 |
| Admiral   | −0.6 | Pacifist       | +0.6 | Judge               |  −0.3 |
| Caretaker | −1.5 | keep Partisan  | +0.1 | keep Pacifist       |  −1.2 |
| Steward   | −1.9 | Peacekeeper    | −0.3 | Guardian            |  −1.3 |
|           |      | Pathfinder     | −2.6 | Overlord            |  −2.2 |
|           |      | Planet Breaker | −3.2 | Naturalist          |  −2.3 |
|           |      | Pirate         | −4.1 | Gate Wraith         |  −2.9 |
|           |      |                |      | Redeemer            |  −3.8 |
|           |      |                |      | Survivalist         |  −6.0 |

- **The A Fates barely differ.** Only the Magnate and the Steward stand out from the noise. Pick the one whose objective suits the map.
- **Take the Hegemon after Act I.** It gains the most, and most after the Admiral (+6), the Steward, the Believer and the Caretaker (+5).
- **After Act I, keep a completed A Fate over the Planet Breaker, the Pirate or the Pathfinder. Switch to the Hegemon.** That held for every A Fate the bots complete often. Keeping lost 15 to 32 points of wins against the Hegemon. It gained 8 to 22 points against the other three. The Founder is the exception: keeping it lost to every B Fate but the Pathfinder, by 12.5 points on average. These come from forking each completed Fate's pick on the same dice, keep or switch (300 to 1,600 forks a Fate).
- **After Act II, keep a completed Hegemon, Warden or Blight Speaker.** Keeping one beats every new C Fate but the Conspirator. Among bots, the Conspirator beats even those. Bots guess its Conspiracies only by the ambition's leader when each went down (see the Conspirator below).
- **The player count moves the C Fates most.** The Conspirator's edge is +9.3 at 2 players and +17.0 at 4. The Overlord's is +0.5 at 2 players and −4.4 at 4.
- **The Survivalist gains least.** It does worst after the Hegemon (−16) and the Pathfinder (−13). The Survivalist wins least for Medium, but Hard completed it as often as any C Fate but the Conspirator. Pick it only if you'll play for it.

## Act I: the A Fates

| Fate      | Hard: campaigns | done | left | wins | Medium: done | left | People: done | wins | Hard everywhere: fate-won |
| --------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ---: | ------------------------: |
| Caretaker |             240 |  32% |  6.5 |  84% |          10% |  8.9 |          43% |  24% |                        0% |
| Steward   |             240 |  29% |  9.1 |  85% |           4% | 13.6 |          42% |  36% |                         — |
| Partisan  |             240 |  24% |  3.3 |  87% |           6% |  5.0 |          48% |  28% |                      0.1% |
| Believer  |             240 |  16% |  3.9 |  88% |           0% |  7.4 |          24% |  30% |                      0.1% |
| Advocate  |             240 |   7% | 10.4 |  88% |           0% | 15.2 |          62% |  23% |                        0% |
| Magnate   |             240 |   0% | 10.0 |  83% |           0% | 10.0 |          40% |  27% |                        0% |
| Admiral   |             240 |   0% | 11.8 |  89% |            — |    — |          27% |  28% |                        0% |
| Founder   |             240 |   0% | 16.0 |  84% |           0% | 15.6 |          37% |  33% |                        0% |

- **Founder.** Leave the Empire in the first chapter of Act I, or not at all. You advance only as an Outlaw: 3 for each ambition you win and 1 for each system you control at a chapter's end. Parade Fleets lets you leave the Empire when you declare. An early Outlaw has the whole Act to collect spaces. A late one completes almost nothing. I copied campaigns at a moment the Founder could leave, with Medium in every seat: one copy left and one stayed, on the same dice. Leaving in chapter 1 completed the objective 27 to 51 points more often than staying. Leaving in chapter 2 or 3 completed it 0 to 8 points more (4,437 pairs). At 3 and 4 players, leaving in chapter 1 costs no wins among bots. A Medium Founder that left only then won 0.99× a fair share, and one that never left won 1.02× (±0.06, 2,000 campaigns each). The early leaver completed Act I 27% of the time at 3 players and 18% at 4. People complete it 37% of the time. At 2 players, stay among bots. Leaving there completed it 48% of the time and cut wins from 51% to 44% (666 campaigns each). People's numbers have no 2-player campaigns. Against Rivals who play only the base game's rules, leaving costs wins even in chapter 1: 1.62× a fair share, against 1.83× for staying. Once you're an Outlaw, spread out: make the move that adds a system to your control. The Fate-player doing that completed it 29% of the time instead of 12%. Its wins went from 32.6% to 30.6% (4,000 campaigns each).
- **Steward.** Win ambitions as First Regent. Securing the Imperial Council makes a Regent First Regent, so guard it. Secure it whenever you can. Influence it while a Rival has as many agents there as you. Medium playing that way completed it 14.9% of the time instead of 6.3%, with 8.9 spaces left instead of 13.0. Its wins didn't change (20,000 campaigns each). The bots never pick the Steward on their own, since it ranks lowest in their list. One group of people picked it in 21 of their 31 campaigns, for Deal Makers. Only 3 of those 21 kept it into Act II, and none won with it.
- **Advocate.** While you hold Guild Overseers, use Guild cards that discard themselves (3 each) and Recover with Guild Investigators (2 each). A card whose Prelude discards it may be discarded with no effect, and that still advances 3. So Recover whenever you can, discard those cards whenever you can, secure Guild cards and use their Preludes. Medium playing that way completed it 12.0% of the time instead of 0.1%, with 9.1 spaces left instead of 15.0. Its wins didn't change (20,000 campaigns each). Guild Overseers still blocked 29% of its Preludes: it allows them only while you're first or second in a declared ambition. Influence Guild cards instead of taxing, on the card where your agents are closest to a Rival's most. Securing them is what feeds the discards and the Recovers. The Fate-player doing that completed it 24% of the time instead of 15%. Its wins went from 36.4% to 38.8% (4,000 campaigns each).
- **Partisan.** Take the initiative (1 each time), and win ambitions without that resource's Outrage (2 each). Even Medium ends close. Keeping the initiative earns nothing. So when you'd lead without declaring, lead your lowest card, let a Rival surpass, and take it back. When you follow, surpass with the lowest card that beats the round's best. Medium doing both completed it 7.5% of the time instead of 6.0%, and won as often (20,000 campaigns each). Don't seize with Partisan Seizing: its Outrage blocks your ambitions. Medium seizing whenever it could completed it 4.8% of the time and won 33.9% instead of 38.2%. Pass your first leads of a chapter while you hold 5 cards or more and nobody has passed. Passing hands the initiative to the next player, and you advance again when you take it back. The Fate-player doing that completed it 20.5% of the time instead of 11.6%. Its wins went from 36.1% to 35.1% (6,000 campaigns each).
- **Caretaker.** Golems. You advance 2 per Golem you hold when you win an ambition, and 2 whenever anyone spends one. You take a Golem with Awaken, an Influence action at a gate you control. So send ships to the gates with Golems, Awaken there, and spend each Golem you hold. Medium playing that way completed it 20% of the time instead of 0%, with 7.1 spaces left instead of 18. It won 1.70× a fair share instead of 1.65× (6,000 campaigns).
- **Believer.** Win ambitions. You advance by the pips on the Faithful stack's top card, or 10 once it's empty. The stack starts with a 1-pip card on top, and each Teach takes one card off. Teach whenever you can, so each ambition you win is worth more. Hard teaching whenever it could completed it 28% of the time instead of 3%, and ended with 3.0 spaces left instead of 5.5 (240 campaigns). Its wins didn't change.
- **Magnate.** Summits. You advance 2 for each Favor or resource a Rival gives you, and 2 for each export of 3 resources. Both happen only in a Summit. You call one only when you secure the Imperial Council or an Event lets you. That's about 1.5 Summits an Act. Call every Summit you can, and export in it. Medium doing that ended with 8.3 spaces left instead of 10.0, and won 39.9% of campaigns instead of 40.8% (20,000 campaigns each). Hard did that and ended Act I with 7.7 spaces left instead of 10. That saved about 2 Power and cost no wins (240 campaigns). Finishing it takes Rivals who give you Favors and resources. Bots rarely do. Medium offering each Rival a resource for a Favor completed it 3% of the time (6,000 campaigns). Proposing trades that played out well for both seats left 8.3 spaces and completed it 0.1% of the time (6,000 campaigns). People completed it 40% of the time.
- **Admiral.** As a Regent, Imperial ships placed while you win an ambition, and Trophies from battles with attacking Imperial ships. Attacking with Imperial ships whenever Medium could cut only 0.6 spaces and cost 0.09× of its wins (6,000 campaigns). The ships come from Use Imperial Foundries, which replaces a Loyal ship at each of your starports. Its Edicts resolve only on an Event or the Council. The bots build no starports in setup. With a starport and the Foundries whenever it was winning, Medium still ended with 12.2 spaces left.

## Act II: the B Fates

A failed A Fate picks one of these. Hard picks the Pacifist, the Warden and the Blight Speaker most often.

| Fate           | Hard: campaigns | done | left | wins | Medium: done | left | People: done | wins | Hard everywhere: fate-won |
| -------------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ---: | ------------------------: |
| Hegemon        |              59 |  98% |  0.1 |  92% |          49% |  2.1 |          31% |  31% |                       48% |
| Warden         |              59 |  51% |  4.4 |  86% |          14% |  8.0 |          33% |  24% |                        6% |
| Blight Speaker |              67 |  48% |  3.5 |  73% |           7% | 10.4 |          26% |  24% |                        5% |
| Pathfinder     |              55 |  29% |  5.2 |  94% |          22% |  5.8 |          48% |  24% |                       10% |
| Pacifist       |              58 |  12% |  4.8 |  90% |          13% |  4.9 |          29% |  22% |                      0.6% |
| Pirate         |              49 |  10% | 12.5 |  86% |           3% | 14.2 |          25% |   8% |                         — |
| Peacekeeper    |              50 |   0% | 10.4 |  86% |           2% | 10.3 |          14% |  14% |                        0% |
| Planet Breaker |              49 |   0% | 10.6 |  90% |            — |    — |          28% |   7% |                        0% |

- **Blight Speaker.** Blight beside your ships when you win an ambition, and Blight you spawn with Spore Ships. Hard completes it about as often as the Warden, and less often only than the Hegemon. People completed it less often than most. Three quarters of Hard's progress came from winning ambitions beside Blight (240 campaigns). The rest came from Spore Ships.
- **Warden.** Seats you control (2 each) and cities in your Fiefs. You control a Seat when you control its system. You don't need to be its Lord.
- **Pirate.** Resources in your Hoard, and types you hold more of than each Rival.
- **Peacekeeper.** Weapons held and Weapons planets controlled.
- **Pathfinder.** Clues, then the Portal (8). Each Clue rules planets in or out. A Check says the Portal shares the Clue's cluster or its symbol. An X says it shares neither. Fly the Flagship to the nearest planet the Clues still allow, and uncover a Clue at every stop. Medium playing that way completed it 24% of the time instead of 1% (40,000 campaigns), with no change in wins.
- **Pacifist.** No Trophies (2 a chapter) and no Captives (1), and Psionics spent while Empath is declared. Walk your Witnesses to Psionic planets, control them, and flip them. Each flip puts a Psionic on Well of Empathy and lets you declare Empath. Then spend the Well's Psionic in your Preludes. Medium playing that way completed it 14% of the time instead of 0% (40,000 campaigns), with no change in wins. Loyal Empaths lets you spend any resource as Psionic, and those spends advance you too (Leder's card FAQ). So Loyal Empaths turns every resource into objective progress while Empath is declared. On HRF, any resource spent in a Prelude under Empath advances you, even without Loyal Empaths. That's easier than the card. With HRF's rule, Medium completed it 31% of the time instead of 14%.
- **Hegemon.** Banners on the map at a chapter's end, twice if you won an ambition. You need 14 over 3 chapter ends. Three Banners standing at each end, with an ambition won each chapter, makes 18. You plant a Banner where your Flagship sits on a planet with no Rival or Imperial ships and no Rival buildings. Blight doesn't stop you. Plant a Banner every time you can, and fly the Flagship to the nearest open planet when you can't. Fly it by Slipstream when you can, rather than with a move. Medium playing that way completed it 88% of the time, and won 1.57× a fair share (3,000 campaigns against Medium). Moving it without Slipstream completed it 37% of the time, for 1.20× a fair share. People completed it 31% of the time. Slipstream Drive is a free Prelude once a turn, and so is each Banner, so a Banner every turn is within the rules: the engine reads both cards as HRF does. Rivals who raided Banners didn't slow Medium's Hegemon (`HISTORY.md`). A table of people may hunt the Flagship harder.
- **Planet Breaker.** Hammer Fragments (1 each), then Break World (6). The Hammer comes only with all 6 Fragments. Completing the objective takes every Fragment and a broken world. You can complete it, but playing for it lost campaigns for both bots. The Void Chroniclers call the Admiral its best lead-in, since a Regent takes Fragments with Imperial ships. So I measured it after the Admiral. Medium with a plan completed it 11% of the time and held the Hammer in 27% of campaigns (20,000 campaigns). The plan sends the fewest ships that control a Fragment's planet, plays the suit its next step needs, and breaks a world once it holds the Hammer. Its holder won 20.8% of campaigns, where plain Medium won 26.7%. Rivals who never contested it didn't help: the plan's own pips are the limit, and most Hammers came only in the Act's last chapter. Hard with the same plan completed it 20% of the time and won 76%. Without the plan, Hard never completed it and won 86% (70 campaigns each, ±10 points). Take Fragments when they're on your way, and play for Power.

A kept A Fate goes on to its Act II objective. Hard completed the Believer's 81% of the time (16 campaigns), the Caretaker's 33% (24), the Advocate's 17% (6), the Steward's 3% (29) and the Partisan's 0% (27). The Believer's Act II advances by all the Power a won ambition gives, the city bonus included. The card says to count the bonus. A kept Magnate advances for each Monopoly it gains at an Edict and for each it holds at a chapter's end. Declare at every lead for Merchant League's 2 resources, take them of the type you're closest to monopolizing, and secure the Imperial Council once you hold more than half of a type. Medium playing that way completed it 7.3% of the time instead of 3.0%, with 6.9 spaces left instead of 7.5 (3,000 campaigns against Medium, about 600 kept). People completed it far more often.

## Act III: the C Fates

A player who failed Act II picks one of these from 2. A player who completed it draws 1 and may take it in place of their Fate. Medium switched in 10% of the 4-player seats that completed Act II (213 of 2,213). All C Fates score at a chapter's end, and a completed one wins at once. Hard picks the Conspirator most often.

**Keep the C Fates few.** Two C Fates in Act III usually beat everyone else. In one group's 31 campaigns, a C Fate won 12 of the 13 campaigns that had two or more C Fates. It won 2 of the 12 that had only one. Among bots, Medium in every seat shows the same split at 4 players: a C Fate won 70% of campaigns with two or more, and 29% with one (1,667 campaigns, 2026-12-17). That group learned to help each other complete Act II, just to keep the C Fates out. Their best campaigns had one C Fate or none. Bots don't help each other, so 94% of their campaigns reach two or more C Fates, against 13 of that group's 31. If you're leading after Act II, a Rival's failed B Fate is a threat to you. Help them finish it when you can. A Rival who finishes can still switch to a C Fate. They draw only 1. Switching also costs them their grand ambitions. So a Rival who finishes is half as likely to see the Conspirator: a draw of 1 from the 8 C Fates shows it 1 time in 8, and a draw of 2 shows it 1 time in 4.

Among bots, the more seats that completed Act II, the less often a C Fate won. These are Medium in every seat at 4 players (1,667 campaigns at 3a15c40, 2026-12-17). The table shows a correlation, not a test: campaigns where more seats complete may differ in other ways.

| Seats that completed Act II | campaigns | a C Fate won | the Conspirator won |
| --------------------------: | --------: | -----------: | ------------------: |
|                           0 |       264 |         100% |                 50% |
|                           1 |       745 |          73% |                 46% |
|                           2 |       514 |          52% |                 37% |
|                           3 |       136 |          41% |                 32% |
|                           4 |         8 |          25% |                 13% |

| Fate        | Hard: campaigns | done | left | wins | Medium: done | left | People: wins | Hard everywhere: fate-won |
| ----------- | --------------: | ---: | ---: | ---: | -----------: | ---: | -----------: | ------------------------: |
| Conspirator |              53 |  96% |  0.1 |  96% |          65% |  1.3 |          39% |                       35% |
| Guardian    |              52 |  60% |  3.4 |  81% |          10% |  9.6 |          13% |                       26% |
| Survivalist |              41 |  58% |  2.9 |  83% |            — |    — |          30% |                         — |
| Redeemer    |              40 |  45% |  3.3 |  80% |          13% |  5.7 |          20% |                       18% |
| Overlord    |              56 |  45% |  6.4 |  82% |           8% | 12.1 |          13% |                       36% |
| Naturalist  |              38 |  13% | 10.1 |  74% |           0% | 13.6 |          19% |                       18% |
| Gate Wraith |              46 |   6% | 13.7 |  78% |           0% | 17.7 |          12% |                       14% |
| Judge       |              52 |   0% |  4.8 |  79% |           0% |  5.0 |           9% |                       16% |

- **Conspirator.** Conspiracies on ambitions: each correct or unrevealed one scores. It's the strongest Fate among bots. Medium completes it 80% of the time. People won 39% of the campaigns where they picked it. One group won 3 of their 7 with it. That's the most of any C Fate, but only about 1.3 times a fair share. Bots make it easy: they guess a Conspiracy only when it could name the player who led its ambition alone when you placed it. With Medium holding the Conspirator against Medium Rivals that guess that way, it won 66.0% (8,000 campaigns). Against Rivals guessing the leader at the time of the guess, it won 75.2%. So place Conspiracies on players who won't keep the lead. Don't always name the leader, either. Against those Rivals, a Conspirator naming whoever was second won 69.6% when it did so a quarter of the time, and 73.5% half the time, up from 66.7% (8,000 campaigns each). Rivals who knew you bluff would guess less, so expect less of that gain at a table. Our engine also reveals a Conspiracy on a declared ambition that nobody qualified for, and counts it wrong. HRF leaves it face down, where it scores. A table that hunts Conspiracies cuts its lead, but not below the other C Fates. With Medium holding the Conspirator against Medium Rivals (20,000 campaigns each), it won 64.5% when Rivals never guessed. It won 72.4% when they guessed at random whenever they could, since each wrong guess advances it. It won 46.1% when they guessed only right, which no table can beat. A fair share there is about 36%, and the other C Fates won 21% to 26%. That last number, 1.3 times a fair share, matches people's. Scoring reveals only the Conspiracies on ambitions that scored. Each one still face down advances you 1. It stays to score again the next chapter. When you declare, you place a Conspiracy in place of a marker. That ambition doesn't score, and the Conspiracy stays hidden. So declare at every lead while you have Conspiracies left, with your lowest card. Medium playing that way completed it 80% of the time instead of 60%, and won 2.40× a fair share instead of 1.84× (3,000 campaigns against Medium). Securing a card can place more, in boxes with no marker. At 4 players the track starts at 6, so three hidden Conspiracies finish it in two chapters. A Rival removes one only by guessing its color right, after securing a Vox card or a card with your agents. A wrong guess advances you 1. The Void Chroniclers' [guide to the Conspirator](https://boardgamegeek.com/thread/3467021/a-void-chroniclers-guide-to-conspirator) gives the same advice from play: "flood the zone". Keep 2 or 3 Conspiracies on ambitions nobody declares, and use them as a cushion for riskier predictions. Hard's play agrees: 95% of its Conspiracies that scored sat on ambitions nobody declared (240 campaigns). Only 5% were correct predictions.
- **Guardian.** Win Tyrant or leave it undeclared for Material and Fuel Captives, and Edenguard for Material and Fuel planets.
- **Redeemer.** Win Keeper or leave it undeclared (3), and scrap Relics (2 each).
- **Overlord.** Resources and planets that match your Outrage.
- **Naturalist.** Win Blightkin or leave it undeclared for systems you hold with fresh Blight.
- **Gate Wraith.** Passages when you win an ambition, and Passages again while you hold the Twisted Passage. Each Passage counts every time you score, so break gates early. You break one by catapulting from a planet with a starport to its own cluster's gate. That uses up the starport. Hard breaking a gate whenever it could completed it 16% of the time instead of 11%, on 56 campaigns. That's within the noise.
- **Judge.** Ambitions tied for first place. You need 6 ties in 4 chapters. Hard managed about 1, and never completed it in 52 campaigns. It still won 79% of them, by Power. Our engine counts ties the way HRF does. Judge Sets Agenda lets you declare any ambition, for second place's Power. Use it on an undeclared ambition already tied for first, with the cheapest marker. Medium playing that way ended with 4.5 spaces left instead of 5.0. It won 25.6% of campaigns instead of 24.6% (60,000 campaigns). The Arbiter lets you give pieces away before scoring. Giving one whenever it made a tie cost Medium 2 points of wins.
- **Survivalist.** Captives or Bunkers when you win an ambition, and Blight Crises at Bunkers. Hard never picked it on its own. When it had to, it completed the objective about as often as the Guardian. Only the Conspirator did better.

A kept B Fate goes on to its Act III objective, and a kept A Fate too. Hard completed a kept B Fate's 75% (the Blight Speaker) to 100% (the Pirate) of the time, on 5 to 58 campaigns each. A completed one wins. No Peacekeeper reached Act III.

## Campaign Kit One

Campaign Kit One is Buried Giant's November 2026 print-and-play update to the Blighted Reach. It changes the core cards: titles, Summits, the Imperial Policies, the Council's timing and Guild Envoys Convene. It also tweaks about a dozen Fates. The simulator plays it behind an option, off by default. Everything above, and all of people's numbers, are on today's cards. `RULINGS.md` lists the kit readings nobody has confirmed yet.

These numbers compare the two rule sets with the Fate-player in every seat, 5,000 campaigns each, on 2026-12-15. A Fate held in fewer than about 300 seats tells you nothing. Otherwise a done rate is within 1 to 2.5 points. The kit's Fate-player has two steps of its own, for the Founder and the Pathfinder, described below.

Fates the kit changes:

| Fate        | Act | Done, today | Done, kit | Wins, today | Wins, kit |
| ----------- | --- | ----------: | --------: | ----------: | --------: |
| Admiral     | I   |        1.1% |      0.0% |       31.1% |     29.2% |
| Magnate     | I   |       40.5% |     49.1% |       35.8% |     35.4% |
| Magnate     | II  |        6.1% |      8.5% |       25.1% |     28.7% |
| Believer    | I   |        2.7% |      4.0% |       32.7% |     32.2% |
| Caretaker   | I   |       10.6% |     10.1% |       32.3% |     33.9% |
| Pathfinder  | II  |       35.7% |     29.0% |       20.0% |     18.4% |
| Hegemon     | II  |       83.3% |     79.7% |       51.2% |     50.9% |
| Peacekeeper | II  |        8.3% |      8.3% |       24.3% |     27.8% |
| Pacifist    | II  |       23.6% |     24.5% |       27.6% |     28.2% |
| Judge       | III |        4.8% |      6.5% |       14.7% |     14.8% |
| Steward     | I   |       25.2% |     75.1% |       35.2% |     35.5% |
| Steward     | II  |        8.0% |     15.4% |       32.2% |     31.7% |

- **Admiral.** The kit's new Act I objective is 20 spaces. The Fate-player never completes it, and it ends Act I with 15.9 spaces left. Ambitions give 2.6 spaces: it wins about 1 ambition as a Regent, with the Empire in 2.4 clusters. Trophies give 4.0. Placing Imperial ships gives almost nothing. Requisition Ships and the kit's Escalation both place them at Regents' starports, and bots build 0.05 starports a campaign. Building starports to place at didn't move the spaces left.
- **Magnate.** It gains the most: 9 points of Act I completion, with wins unchanged.
- **Pathfinder.** The kit makes Uncover an Influence action. Today's card makes it a free Prelude action. So the Pathfinder finds the Portal less often: on 1.67 spaces a campaign against 2.20. With its Flagship where it can uncover, the kit's Fate-player leads or follows for an Influence pip. That's worth about 4 points of completion. The Pathfinder still completes 7 points less often than on today's cards.
- **Hegemon.** Down 3.6 points, near the noise.
- **Peacekeeper.** Completion is the same: its Weapons held and Weapons planets controlled give the same spaces on both rule sets (1,600 campaigns each). Its wins rose 3.5 points, probably from the gate ships the kit has it place at Peace. That cause is unchecked.
- **Believer, Caretaker, Pacifist and Judge.** Within the noise, or close to it.
- **Steward.** The kit's Steward starts as First Regent. Its objective advances by the chapter's number each time it resolves Govern the Imperial Reach, and by the Power it scores as First Regent. It completes Act I three times as often, with the same wins. The Fate-player never picks the Steward on its own, since it ranks lowest in its list, so its rows come from 8,000 campaigns that dealt it to one seat.
- **Pirate.** The kit changes only its Act III, which the Fate-player reaches too rarely to measure.

Fates with no tweak, which the kit's core changes moved:

| Fate        | Act | Done, today | Done, kit | Wins, today | Wins, kit |
| ----------- | --- | ----------: | --------: | ----------: | --------: |
| Founder     | I   |       28.8% |     35.2% |       30.4% |     31.7% |
| Advocate    | I   |       35.0% |     27.9% |       34.2% |     34.2% |
| Warden      | II  |       42.9% |     47.6% |       34.9% |     34.3% |
| Warden      | III |       39.1% |     43.0% |       39.1% |     43.0% |
| Conspirator | III |       62.6% |     58.8% |       63.2% |     60.1% |
| Partisan    | II  |       14.9% |     13.2% |       27.6% |     23.6% |

- **Founder.** Under the kit, a Regent becomes an Outlaw only by declaring an ambition and placing an Outlaw title on the card. So leave in Act I's second chapter as well as the first. Leaving only in the first, the Founder completes 23.9% of the time. Leaving in both, it completes 35.2%, more than on today's cards, with the same wins.
- **Advocate.** Guild Envoys Convene now buries unagented Guild cards at every Council, at every player count. That costs the Advocate most of its 7 points. With the burying turned off, it completed 37.4% (3,000 campaigns). Guarding those Guild cards with agents didn't help.
- **Warden.** It gains 4 to 5 points in Acts II and III. Its Seats and Fiefs give the same spaces on both rule sets (1,600 campaigns each), so the cause is still unknown.
- **Conspirator.** It loses 4 points. Its Conspiracies land and survive at the same rates on both rule sets, so the cause is still unknown.
- **Partisan.** It loses 4 points of wins in Act II, on about 400 seats, near the noise.

## Appendix: under the hood

### How the simulator reads the rules

`src/campaign.ts` plays the Blighted Reach on top of the base game's engine, `src/game.ts`, by Buried Giant's rules library. `src/fates.ts` holds the cards and Fates, from Buried Giant's card data. I read the objectives' starting spaces, the Faithful cards' pips and the dice faces off arcs-ttpg's textures. Where the rules or the cards leave something open, `RULINGS.md` lists the simulator's readings. Campaign Kit One plays behind an option, off by default. 40,000 campaigns among Medium bots take about 25 s on 20 cores.

### Medium in a campaign

The campaign's Medium, `fated` in `src/fated.ts`, is the base game's Medium with campaign steps tried first. The steps pick Fates by "Which Fate to pick", set up each Act, handle the Imperial Council and the Flagship, and play some Fates' objectives. The campaign cheat sheet above lists the steps that matter most. `fated`'s doc comment lists every step's worth, and every step that lost. Each worth is how much worse `fated` does without the step, in one seat against Medium (40,000 campaigns each).

The Fate-player is `fated` with more steps that chase each Fate's objective. A step should judge when its play pays, the way a good player does. A step that takes a play whenever it's offered is a draft. `scripts/funnel.ts` finds where a Fate's objective stalls: it counts each way the objective advances, from the card text, and how often each link in that chain holds.

### Hard in a campaign

The campaign's Hard, `campaignExpert`, races `fated`'s top actions and every card play to the end of the chapter, on 16 deals of the hidden cards. A learned model scores each playout's end: `value` estimates a seat's chance to win the campaign from 39 numbers about the board. LightGBM fit it to every seat's board at every chapter's end in campaigns of Medium bots, labeled by whether that seat won. A campaign takes Hard about 20 s on one core.

### Measuring Fates

`scripts/campaign.ts` plays campaigns with one player in one seat against Medium. `scripts/act.ts` copies campaigns at a moment, changes one thing in one copy, and plays both on with the same dice. The worth of completing a Fate, the Fate edges and the Founder's leaving all come from those copies. `scripts/reality.ts` sets the bots' numbers beside people's. Each run saves a row per campaign, so a question about a past run needs no new campaigns.
