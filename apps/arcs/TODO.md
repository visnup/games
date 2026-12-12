# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`. Results a player would read go to `README.md`. Keep this file short: when an item is done, move it out in the same commit. When work turns up a deficiency, add it under **Known gaps** with the follow-up it needs.

## The goals

1. Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim.
2. Bots that are challenging, interesting and fun for people online. Hard isn't only the guide's simulator.

Other work waits unless it shortens the way to one of them.

The guide is done only when it argues it's near real play. The evidence is fixed: about 200 HRF campaigns at 3 and 4 players (`README.md`'s People columns). No more is coming soon.

**A Fate is done when Hard plays it as a good player would.** That drives each Fate's work, one Fate at a time. Five checks, each from evidence in hand:

- **Its numbers.** Its completion and wins with Hard in every seat sit inside people's interval, or the guide says why they can't.
- **Its fate-wins.** Hard wins some campaigns still holding it. `scripts/reality.ts` lists the Fates with none. People's numbers can't check this: HRF's post gives fate-wins only for the C Fates, pooled.
- **Its plan.** Hard chases the objective's sources a good player would, and uses its own cards and laws. The stage tally (`kind|` in `campaign.ts`) shows where its progress comes from.
- **Its advice.** A written guide's advice, where one exists, matches what Hard does, line by line.
- **Its look.** In three recorded campaigns, its moves read as aimed at its objective, or at a better plan.

The scorecard (plan step 1) prints each Fate's status. On 2026-12-10 eight Fates had no fate-wins with Hard in every seat at 3 and 4 players: six of the seven A Fates it held (all but the Partisan, at 0.1%; it never held the Steward), the Planet Breaker and the Peacekeeper. With `fated`, four: the Founder, the Magnate, the Partisan and the Planet Breaker. When all 24 are done, one Hard-in-every-seat run draws the guide's lead chart: every Fate's completion rate among Hard bots, with people's interval beside it.

The test, at 3 and 4 players only:

- **Each Fate.** Its completion and wins among bots sit inside people's interval, or the guide says why not.
- **The whole table.** Bots that matched people exactly would still miss. With 25 to 60 people a Fate, they'd rank-correlate about 0.7 to 0.85 with people's numbers, with a mean gap of 4 to 6 points for wins and 5 to 7 for completion. That's the pass line.
- **Today.** Hard in every seat: wins 0.49 and 7.0 points, completion 0.12 and 30 points (the 2026-12-10 baseline, before `raze`). Medium in every seat, with `raze`: wins 0.62 and 6.6, completion 0.10 and 30 (3,000 campaigns).
- **Where the gap is.** Wins nearly pass. Four Fates carry the miss under Hard: the Hegemon (+25 points), the Planet Breaker (+25), the Overlord (+17) and the Guardian (+11). Under Medium it's the Conspirator (+22). Completion fails everywhere: bots complete every A and B Fate less often than people, but Hard's Hegemon. A Fates' wins can't tell bots from people. People's eight sit within their own noise, and so do the bots'.

## Plan, in order

Ordered by how much of the gap a step closes for its core-hours. Costs are rough core-hours. A campaign with Hard in every seat costs 118 core-seconds. A `fated` run of 20,000 campaigns costs minutes. Medium scores as near to people as Hard does, so steps 1 to 5 run on `fated`. Hard's hours come after.

1. **The scorecard is `scripts/reality.ts`.** Run it on every campaign run. It takes people's counts from the pick rates in HRF's post (`PEOPLE`), about 700 seats. On 2026-12-10, Hard in every seat (the baseline) had 20 of 39 numbers past 2 standard errors, and `fated` in every seat 22 of 40. Chance alone gives about 2. `fated` never holds the Admiral, the Pirate or the Survivalist, so they need forced runs (step 2's selection bracket).
2. **Make the comparison fair** (1). Each item moves numbers without changing a bot.
   - HRF's rules: one switch for HRF's readings (any resource for Spread Empathy, the Guardian at 15, an unqualified ambition as undeclared, the Hegemon's second Banner count only for exactly one ambition won). Use it only for the scorecard. It should move the Pacifist most: `fated` completed it 31% under HRF's reading, and people 29%.
   - Selection: people choose a Fate and bots take a list's. Bracket it. Score each Fate once as the list picks it and once forced in one seat. People's number should sit at or above the forced one.
   - Skill: people's tables mix skills and bots' don't. Report Medium in every seat and Hard in every seat as the bracket. Add one mixed table (Hard in one seat, Medium in the rest) only if a Fate sits outside both.
   - Survivorship: HRF counted finished campaigns. Say so in the guide. Nothing here can correct it.
   - **A bug pass for choices drawn at random and leaked hidden state.** On 2026-12-10 the Pathfinder's Portal was both: the card has the player to the right pick a planet on the map, and the engine drew one at random. The search then saw it in every playout. Four ways to find more:
     - Random draws: every `rng()` in `campaign.ts` and `game.ts`, checked against the card text that causes it. A draw where the card says a player chooses is a bug. Found so far: the Pirate places its 4 Rumors, which fix the Haven (Pirate Act III Setup, F1208A). The engine draws them.
     - Hidden state: list every field `clone()` copies. Mark each public, one seat's, or nobody's. `redeal` must redraw every field a seat can't see, from what that seat has seen. Then a test: two campaigns that differ only in hidden state give the search the same picks on the same seed.
     - Setup cards step by step: done on 2026-12-10 for all 24 Fates (`HISTORY.md`). Still open: the Flagship board's back wasn't checked: its text isn't in `blightedreach.yml`.
     - Options nobody takes: done on 2026-12-11 (`HISTORY.md`). Medium now plays Song of Freedom, Call Spirits and Bodies, Happy Hosts, Blight Reapers and Blight Society. Still open: Feudal Courts' token, Outrage Spreads' type, the Believer's Doctrine flip, the Admiral's Foundries alone and Command Chaos's enlist, Rivals declaring Edenguard and Blightkin, and card abilities never offered. Measured and tied, so still random or declined: the Imperial Demand, Requisition, Anthem, Vow of Fairness, Dealmakers' Bargain.
     - Rules to measure, from card text and BGG's "Void Chronicler's Guide" threads (2026-12-11; the guides read only in search snippets, since BGG refuses fetches):
       - The Magnate: hoard toward the type nearest more than half, choose Edicts over Crises when a Monopoly would come its way, and refuse consent in Summits for a monopolized type. Its guide says to end each chapter with at least 3 Monopolies.
       - The Admiral: before other moves, move a fresh Imperial ship off a stack of 2 or more to the nearest planet with no fresh Imperial ship. Repair damaged Imperial ships. Switch to Escalation as First Regent.
       - The Believer's Doctrine: set it to the Ideal on the ambition the Believer leads alone, or else to the side its Faithful hand needs next.
       - Rivals of the Guardian and the Naturalist: declare Edenguard or Blightkin when they can tie for first, since a tie blocks the objective.
       - The Hegemon's Flagship goes where a Banner can stand: Loyal ships, no buildings, no Rival ships.
       - The Judge's anoint: give Judge's Chosen to the Rival closest behind a declared ambition's sole leader, never to the Power leader.
3. **The bots' structure** (2). From Fable's review on 2026-12-11, adopted by the user. Keep the hand-written steps, Medium's 40,000-campaign test and Hard's action-only search: searching every decision lost, and searching Fate decisions tied (`search.ts`'s `campaignExpert` comment). Win rates above people's are fine when the bot plays better. Wins from Rivals leaving a bot uncontested are a gap in the Rivals' play.
   1. A playout that throws scores 0 (`search.ts`'s `playout`). Under `spaces`, nearly every score is below 0, so a crashed option wins the race. Score it worst instead.
   2. A ledger: count each kind that `stop`, `rest` or the random fallback answers, by Fate, in a wrapper in `scripts/campaign.ts`. An allowlist holds kinds measured and declined. Every run prints the rest.
   3. A fork sweep: `fork.ts --kind all` forks at a random untaken kind. A third arm takes that kind for the rest of the Act. The kind × Fate table of win and completion deltas fills the take table.
   4. A Rival term in `spaces`: a weight times the spaces left for the Rival nearest completion, so the search denies with the battles, moves and secures it already races. Test it on the `act.ts` grid. The Warden (54% with `reclaim`, people 33%), the Magnate (94%, 40%) and the Hegemon should fall where Rivals had let them coast. Summit answers need the same term: Rivals accepted all 11,433 of the Magnate's proposals.
   5. Per-Fate step lists: `FATED`, `TRY` and `PLAYER` keyed by Fate (or "any"), and `fated()` dispatching on the seat's Fate. That deletes the 42 Fate guards, and no step can fire for another Fate. Steps shaped `fate === X ? first(d, kind)` become rows of one take table.
   6. `value` sees only the fewest and mean spaces left of Rivals. A Rival's-Fate feature goes with step 7's refit.
4. **Play the objectives** (2). This is the completion gap, A Fates first. The user adopted this plan on 2026-12-10, from a Fable review.
   - **Two players.** Hard stays the win-maximizer for online play. Completing an A Fate is worth +1.0 (±4.3) points to Hard (`HISTORY.md`), so Hard is right to skip objectives. A Fate-player plays its Fate the way people do: people pay wins for completion (the Advocate completes 62% and wins 23%). The guide's completion chart comes from the Fate-player, with its cost in wins beside each bar.
   - **The adoption rule.** A step joins `fated` when it moves the holder's completion toward people's, and the holder's wins stay inside people's interval for that Fate. Record its cost in wins in `HISTORY.md`. Fate-wins can't be the rule: HRF gives them only for the C Fates, pooled. Above 0 for every Fate stays a check.
   - **The ceiling test** (`spaces16`, `HISTORY.md`): the search completes the Advocate 73%, Steward 66%, Caretaker 49%, Partisan 48% and Believer 31%, at or above people's. The Admiral, Founder and Magnate stay near 0%. It races only card and action decisions.
   - **The five with a high ceiling:** mine the search's picks where they differ from `fated`'s, by kind, into `fated` or Fate-player steps. Then a fate-win label in `scripts/values.ts` (won while still holding the Fate held at that row), with `TRY` steps randomized per seat in the rows so every Fate has positive labels. Done (`HISTORY.md`): the fit learned too little about A Fates, and a search scored by it finished fewer than `spaces16`. So `spaces16` is the draft Fate-player. In every seat it finishes the Advocate, Partisan and Founder near or above people's, and the B Fates 15 to 58 points above.
   - **The Admiral and the Magnate, with a low ceiling:** HRF's rules match ours for both. The Magnate's gap was the Rivals': with every seat proposing and answering by `guard4`, it completes 46% (people 40%). The Admiral's is its own: with `escalate`, `navy` and `patrol` under the search it ends Act I with 5.7 of 13 spaces left. It takes few Trophies with Imperial ships. Next: a tally of which battles people's Admirals would take, from the battle options it passes up.
   - **Rivals or seat** (`act.ts --field`, 2026-12-10): a grid of seat (Medium, Fate-player) by Rivals (Medium, Fate-player, Hard) for each A Fate, 100 campaigns a cell. Rivals who play to win (Hard) cut the Steward from 64% to 35% (people 42%). Fate-player Rivals cut it only to 57%. Next: a weight on the Fate-player's spaces (`spaces16x10`), so it blocks and trades wins for completion as people do.
   - For each Fate: a stage tally of where its progress comes from and what blocks it, trial steps in `TRY` at 20,000 campaigns with the Fate forced, then `scripts/reality.ts`. The guide says "bots can't play this, and here's why" for a Fate past the ceiling.

   Where each Fate stands, with people's completion against `fated`'s:
   1. Started on every A Fate on 2026-12-10 (`HISTORY.md`, The Advocate and the sections after it). With each Fate forced, `fated` now completes the Advocate 12% (people 62%), the Steward 15% (42%), the Caretaker 14% (43%), the Partisan 7% (48%), the Believer 2% (24%), the Magnate 0.2% (40%), and the Founder and the Admiral 0% (37% and 27%). Each still needs a planner. The tallies point at these:
      - The Advocate: Recover is offered only 3.4 times a campaign, and Guild Overseers still blocks 29% of its Preludes. Declaring an ambition it places in didn't help.
      - The Believer: Teach needs an unattached Guild card of a city's planet type, which the Court has 0.17 times a decision. Building cities toward those types didn't help.
      - The Admiral: `escalate`, `navy` and `patrol` leave 8.1 spaces under Medium and 5.7 under the search. They're in `PLAYER`.
      - The Founder: leaving the Empire whenever it can completes it 7.4% and wins 31.5%, against people's 33%. That passes the new rule.
      - The Magnate: Summits with every seat proposing and guarding complete it 46%. `summon`, `propose` and `guard4` are in `PLAYER`. They cost Medium 40 times its time, so they're not in `fated`.
   2. Then kept A Fates in Act II. People complete them 48% to 100%. On 2026-12-11 Medium took the Fate decisions the default's `stop` refused, and new Act II steps went in (`HISTORY.md`). The Fate-player in every seat now completes the Founder 97%, the Advocate 74%, the Caretaker 59%, the Believer 42%, the Partisan 38%, the Admiral 17% and the Magnate 4%. The Magnate and the Admiral sit lowest. The Fate-player's `leave` had made the Admiral and the Steward leave the Empire. With that fixed and `levy`, `crown` and `staging` in, a kept Admiral completes 20% under the Fate-player, against people's 68%. Empire planets gave 16.8 of its 30 spaces before those steps, about 5.6 a chapter. Completing needs about 9 a chapter. With the Fate-player in every seat, it completes 13%, and planets still give only 17.1 spaces. The Empire's planets stay near 6 because Blight Crises deal about 2 hits a chapter to Imperial ships, as many as Requisition adds. Attacking the Blight cost more ships than it saved, and spreading away from Blight changed nothing. Spare fresh Imperial ships (stacked, on gates, or beside only damaged ones) would make up the 3 missing planets a chapter, but the Admiral is offered a spreading move only about once a chapter. Bringing Loyal ships to them cost wins, and so did keeping Imperial Officers. HRF's logs aren't in hand, and its public source has no Act II objectives. Rogue Admirals and Court Enforcers, the Void Chroniclers' capture tools, rarely reach the Court in time. Next for it: spread with Imperial Officers' moves while it holds them, and time the spreading for the chapter's last turns. The Magnate holds 1.3 Monopolies at Act II's end, Rivals hold 1.5, and hoarding its target type didn't help. Rivals' Monopolies come from the supply, not from the Magnate's trades. At chapter ends it's 1.3 resources short of its nearest Monopoly, with 2.5 empty slots. The Void Chroniclers' plan (declare for Merchant League, secure the Council, hold 3 of a type at the Edict) didn't help as two steps. Next for it: that plan as one turn, and the type in raids and Summit asks. Then the B Fates, and C completion (39% pooled against 20%). The Warden has `reclaim`. The Peacekeeper has `armory` and the Blight Speaker `nest`. The Planet Breaker completes 4% in every seat, against people's 28%. It has 4.3 of its 6 Fragments at Act II's end. Next for it: reach the far Fragments sooner, with Sycophants' placement and the Flagship's moves. The Pathfinder routing to planets where it can pay for a Clue completes 42% (people 48%) and wins 23.9% (people 24%).

5. **The Conspirator's plots** (1). With Rivals foiling (`unmask`), Medium's Conspirator wins 61%, and people's won 39%. Rivals that guess only right still leave it 46%. Hard scores 95% of its Conspiracies from ambitions nobody declares. Rivals declaring the box with the most Conspiracies (`expose`) changed nothing. Step 3.4's Rival term is the next try. Hard's Conspirator already sits near people's (33%).
6. **Realism that needs no new data** (2). Three checks, each a table in `HISTORY.md` and a line in the guide.
   - What the rules reward: for each Fate, the share of its progress by source, and which of its own cards the holder never uses (`campaign.ts`'s `kind|` tallies). A Fate card no bot ever plays is a gap to name. The Magnate's Summits and the Admiral's Foundries are known ones.
   - What people wrote: turn each written guide's advice into a checklist, and mark each line as what Hard does, what Hard avoids, or what the engine can't do. Two Void Chroniclers guides are in hand (the Planet Breaker, the Conspirator). The rest wait on the BGG token.
   - Whether the bots agree with themselves: the pick list against each Fate's wins when held, Medium's ranks against Hard's, forced runs against cloned picks, and `value`'s forecast against the result. Where two of our own methods disagree, the guide claims neither.
7. **Refit `value` on Hard's rows** (35). It should move Hard's A Fate completion and the Hegemon. Fit the baseline's 100,000 rows with the 1.27M `fated` rows, weighted up. Add a feature for Banners on the map and one for a Rival's kept Fate. Settle it three ways: held-out log loss on Hard rows by Fate (0.542 today), 960 campaigns of the new leaf in one seat against today's Hard in the rest, then the scorecard. Skip it if step 4's planners close the completion gap on `fated` and Hard keeps them.
8. **The Hard pass, bots frozen, at 3 and 4 players** (80). People's numbers have no 2-player campaigns, so the test needs none. Add `offered` to `Row` first. Rerun the every-seat table at 2,000 campaigns with `raze`. Force each Fate that's held under 200 times. Run the scorecard on all of it. The 2-player tables come later, for the guide alone.
9. **Word the guide by what passed.** A verdict table near the top: each Fate, people's interval, the bots' number, and pass, miss or "can't tell". A claim about a Fate that misses says "among bots" where it stands. So do the claims below under "Claims that are the bots' alone". Replace the old pick table. Print each table's commit beside its date.
10. **Court card worths per Fate** (40). It closes none of the gap, so it goes last. `gift.ts`'s method in a campaign, on `fated` first (20,000 campaigns a card group), by Fate held. Take only the pairs that move completion by 5 points to Hard, at 400 pairs each.
11. **After the guide.** The Magnate's Call to Order. The BGG token for the remaining Void Chroniclers guides ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Plan for online play

These run beside the guide's steps. Steps 3 and 4 above serve both goals: a bot that plays its objective and guesses Conspiracies reads as playing the game.

1. **Time the bots where they run.** Log `Date.now()` around `replay` in `convex/games.ts`'s `bots`, per decision and per batch. Play one campaign against three Hard bots on production and read `convex logs`. The target: 95% of waits under 5 seconds. Locally, on one busy core, a wait had a median of 1.2 s and a maximum of 4.5 s. If Convex misses the target, save each bot's picks as it makes them: today one `record` saves the whole batch at its end.
2. **A bot that throws must not stall the table.** `bots` saves nothing if `replay` throws. Check production logs for failed `bots` runs. Then catch the throw and fall back to `fated`'s pick. `search.ts` also swallows a playout's exception and scores it 0. Count those over 20 campaigns (`campbench.ts`).
3. **End-of-game analysis.** A "How you played" report, like fives' `review.ts` and `Review.tsx`, run in the browser's workers.
   - First, make the race reusable: `search` and `campaignSearch` return each option's mean and standard error, where today they return a pick.
   - Base games first. `src/review.ts` replays the log and races `expert`'s top 8 at each of the person's action decisions, on 64 redeals to the chapter's end. That's about 34 ms a decision and 90 decisions a person. Flag a pick the race dropped. Play flagged picks again on 256 redeals. Show the five that cost the most Power, in `describe.ts`'s words, beside the Hint's pick.
   - Then campaigns, after the `value` refit. The unit is points of campaign win chance. Use 64 redeals. A campaign costs about 80 core-seconds that way, across the workers. Fate picks and Summit answers get the pick table's line in place of a race.
   - The report judges a person by the bots' values. For a Fate that misses the reality test, it says so beside the verdict.
   - Check the review on bots before people see it. Hard's own games should flag almost nothing. Medium's flagged losses should add up to about its deficit against Hard.
4. **Summits with a person at the table.** Bots never call a Summit or propose. Turn `summon` and `propose` on for tables with a person: they tied in strength, and a person gets someone to deal with. Time one proposal first. `answer` scores by Power less 2 a space. Move it to `value` after the refit.
5. **Levels.** The lobby offers Medium and Hard, and seats two Hard bots by default. Hard wins 2.9× a fair share against Medium in campaigns. Count finished online games by who won (a Convex query). If people rarely beat Hard, default to Medium, and add a level between: `fated` with the search on a share of its decisions, measured against both.
6. **Legibility.** Medium moves ships out and back in 12.8% of its turns with moves. Every bot picks Fates by one list, so each table sees the same Fates. Hard leaves objectives unfinished, and to a person that reads as ignoring its Fate. First step: watch three recorded campaigns online and list each move that looks random. Then pick Fates in proportion to their edge, and check the cost with `campaign.ts`.

## Claims that are the bots' alone

Until a step above backs one, the guide says "among bots" beside it.

- **"Completing an A Fate is worth little."** Bots almost never complete one, and the forked test hands a seat its objective without the board. People complete A Fates 24% to 62% of the time. Nothing in people's numbers says what that won them.
- **"Stay in the Empire, even as the Founder."** People completed the Founder 37% of the time and won 33%, above a fair share. Both sit inside their noise.
- **The order of the A Fates.** The list runs from +2.0 to −1.7 points. People's eight don't differ beyond noise either. The guide can say "the A Fates don't differ" and drop the order.
- **"A Favor is worth 0.3 points", and the Magnate.** Bots don't negotiate.
- **The Planet Breaker, the Overlord and the Guardian.** Bots win with them by ignoring them. People won 7%, 13% and 13%.
- **The Survivalist.** It's last on the bots' C list. People won 30% with it, second among C Fates.
- **Hard against Medium.** "The Fate matters less than playing well" compares a strong bot with weak ones.

Two claims agree with people, and the guide can say so. The B list's bottom two are people's bottom two (the Planet Breaker and the Pirate), and its top three are in people's top four. The Conspirator leads the C Fates on both sides.

## Known gaps

Each needs a follow-up. Most are also known gaps in `README.md`.

- **Act I: bots almost never complete an A Fate. This is the biggest gap.** Every seat plays an A Fate, and Act I decides who keeps it and who falls to the B Fates. People complete the A Fates 24% to 62% of the time. `fated` completes them 0% to 8%, and Hard 0% to 10%. Kept A Fates complete Act II 13% to 40% among `fated` bots, against people's 48% to 100%. The rest of the completion gap is smaller per seat: B Fates 0% to 18% against 14% to 48%, and C Fates 17% pooled against 39%. Plan step 4, A Fates first.
  - Plan step 4 lists where each A Fate stands and what blocks it.
- **People's numbers are thin.** About 200 campaigns, 25 to 60 a Fate, on HRF's rules, finished campaigns only, with Fates people chose. No C Fate has a completion number. Plan steps 1 and 2 are the whole remedy.
- **`raze` may overshoot.** Among `fated` bots at 3 and 4 players the Hegemon now completes 11% (people 31%) and wins 28% (people 31%). Check it under Hard in plan step 8. Don't tune a step to hit people's number: a step joins `fated` when it wins for the bots that play it.
- **Conspiracies.** Rivals never foil. Plan step 5. With a kept Hegemon at the table, Hard's Conspirator won 27%, and 43% without one. Quote both.
- **`value` misjudges a table of Hard.** It learned from `fated` games. On 2,160 Hard campaigns it gave the Conspirator 61% at Act III's start, and holders won 35%. It gave the Hegemon 38% at its pick, and holders won 60%. Its 75% to 85% predictions won 61% to 71%. Plan step 7.
- **The pick list is Medium's.** `picks.ts` plays `fated` in every seat, and Hard picks by its list. At a table of Hard at 4 players the Pathfinder (25%) and the Planet Breaker (25%) beat the Warden (15%) and the Blight Speaker (14%), the reverse of the list. Plan steps 6 and 8.
- **Completion worth.** The fork gives a seat its objective without the board that earns it. Under Hard against Medium it also sits at the win ceiling (84% to 97%). First step: give `worth.ts` a `--field`, and run the A Fates pooled at 400 pairs with Hard in every seat (about 20). Run it only if step 4 leaves the claim standing.
- **Fates the bots can't play.** The Naturalist, Gate Wraith and Judge complete 0% to 10% with Hard in every seat. People won 19%, 12% and 9% with them, and the bots 12%, 10% and 11%, so their wins pass. The Peacekeeper, Pirate and Planet Breaker complete 0% to 6%, where people complete 14% to 28%. Plan step 4's method, after the A Fates.
- **The Planet Breaker.** With the learned leaf, Hard prefers Power to the plan. Racing the planner as a plan (`searchvp16`) committed in 1.5% of campaigns. A bot that commits should win less, as people do: the planner cut Medium's wins from 27% to 21%. Retry after plan step 7.
- **Denial that changed nothing.** Golem raids (`rob`) and Fragment battles (`storm`) are out (`HISTORY.md`, Denial). Seats and Bunkers are contested already.
- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. Online plan step 5, then score trades by `value`.
- **README tables from mixed commits.** The Hard-against-Medium Fate tables ran on 2026-12-09, before the new `value`, the Loyal Empaths fix and `raze`. The pick advice shows the table before `raze`. Plan steps 8 and 9 replace them.
- **Engine gaps.** The Judge's Chosen doesn't use the Judge's Flagship board or take hits on it. The Portal never opens in forced games, since a forced Pathfinder always completes. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. `CLAUDE.md`'s "Not in the engine yet" lists the rules still missing. First step for each: count how often the case arises in 1,500 `fated` campaigns, and fix only what bots reach.
- **Random play rarely completes Act I.** The unit tests cover what random games don't.

## Later, after the guide

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing". Measure it against one.
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`), and state the exception with its number.
- **"Arcs has few written guides."** Check the claim, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court or the map beyond counts. Court ideas not yet tried: more redeals for Court decisions, features for how well a card fits the board, denial, and a Court model of its own.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Medium's Rebel did better adopted in `battle` than as a step before it, unexplained. Fire Rifles tied or lost every way tried.
- **Online.** Put more decisions on the play area where they take effect, as moves, battles and Court cards are.
