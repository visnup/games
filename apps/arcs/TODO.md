# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`. Results a player would read go to `README.md`. Keep this file short. When work turns up a deficiency, add it under **Known gaps** with the follow-up it needs.

Prune it whenever you touch it:

- Delete an item once it's done, in the same commit. Check first that `HISTORY.md` has its results. Add them if it doesn't.
- Delete the done part of an open item too. Keep its "Next" and what's still open.
- Results belong in `HISTORY.md`. An open item keeps one current number that says why it's open. It points to `HISTORY.md` for the rest.
- Replace a stale number. Don't keep a trail of old ones.
- Delete a deadline once it passes. Fold its remaining work into the plan.
- Delete a known gap that has no follow-up.
- After deleting a numbered step, grep for "step N" and "rung N" here and in `scripts/`. Fix each reference.

## The goals

1. Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim.
2. Bots that are challenging, interesting and fun for people online. Hard isn't only the guide's simulator.
3. Since 2026-12-12: sophisticated bots. Each Fate's plays are steps that judge when a play pays, the way a good player does. A step that takes a play whenever it's offered is a draft. The Founder's `leave` is the model: leaving completes the objective, and leaving every time costs wins. The step should leave only when leaving pays. The guide explains each trigger in a player's words.

Other work waits unless it shortens the way to one of them.

People's numbers are a gut check, never a target. They're about 200 HRF campaigns at 3 and 4 players (`README.md`'s People columns), 25 to 60 a Fate. They're noisy. People chose their Fates. Their tables mixed skills. HRF counted only finished campaigns. HRF's rules differ from ours in places. A bot tuned to hit them would fit that noise. A gap to people past their noise is a reason to look for a play the bots miss. Closing the gap isn't the goal. No more human data is coming soon.

**A Fate is done when Hard plays it as a good player would.** That drives each Fate's work, one Fate at a time. Five checks, each from evidence in hand:

- **Its engine.** `scripts/funnel.ts` shows no source with a dead link and a large capacity, or the guide says why bots can't run that engine.
- **Its fate-wins.** Hard wins some campaigns still holding it. `scripts/reality.ts` lists the Fates with none. People's numbers can't check this: HRF's post gives fate-wins only for the C Fates, pooled.
- **Its plan.** Hard chases the objective's sources a good player would, and uses its own cards and laws. The stage tally (`kind|` in `campaign.ts`) shows where its progress comes from.
- **Its advice.** A written guide's advice, where one exists, matches what Hard does, line by line.
- **Its look.** In three recorded campaigns, its moves read as aimed at its objective, or at a better plan.

The scorecard (plan step 1) prints each Fate's status. On 2026-12-10 eight Fates had no fate-wins with Hard in every seat at 3 and 4 players: six of the seven A Fates it held (all but the Partisan, at 0.1%; it never held the Steward), the Planet Breaker and the Peacekeeper. With `fated`, four: the Founder, the Magnate, the Partisan and the Planet Breaker. When all 24 are done, one Hard-in-every-seat run draws the guide's lead chart: every Fate's completion rate among Hard bots, with people's interval beside it.

The gut check against people, at 3 and 4 players only:

- **How much a gap can say.** Bots that matched people exactly would still differ. With 25 to 60 people a Fate, they'd rank-correlate about 0.7 to 0.85 with people's numbers. The mean gap would be 4 to 6 points for wins and 5 to 7 for completion. A smaller gap says nothing.
- **Today.** Hard in every seat: wins 0.49 and 7.0 points, completion 0.12 and 30 points (the 2026-12-10 baseline, before `raze`). Medium in every seat, with `raze`: wins 0.62 and 6.6, completion 0.10 and 30 (3,000 campaigns).
- **Where the gap is.** Wins nearly pass. Four Fates carry the miss under Hard: the Hegemon (+25 points), the Planet Breaker (+25), the Overlord (+17) and the Guardian (+11). Under Medium it's the Conspirator (+22). Completion fails everywhere: bots complete every A and B Fate less often than people, but Hard's Hegemon. A Fates' wins can't tell bots from people. People's eight sit within their own noise, and so do the bots'.

## Now: each Fate's engine, from the funnel

`scripts/funnel.ts` finds where a Fate's engine breaks (`CLAUDE.md`, `HISTORY.md`).

1. **Each Fate's engine, from the funnel (`HISTORY.md`).** Write each as grouped steps, A/B at 4,000 campaigns a side, biggest grant first. The B and C Fates with the largest grants:
   - The Pirate, Act II: steal and never spend from the Hoard. 5 resources on the Hoard took it from 2.5% to 87.7%.
   - The Planet Breaker, Act II: take the Fragments early to get the Hammer sooner. The Hammer from the first turn took it from 22% to 76.5%.
   - The Pathfinder, Act II: keep resources that pay for Clues where it's heading. Both grants took it from 29.9% to 91.2%. `lean` routes now, at 35.9% complete. Keeping resources is untried.
   - The Peacekeeper, Act II: take Weapons from the start. Weapons on Arsenal Keepers took it from 14.4% to 53.4%.
   - The Warden, Act II: claim a Fief every chapter. A Seat in every cluster with its city took it from 37.6% to 63.8%.
   - The Guardian, Act III: hold Material and Fuel planets. Ships on them took it from 20% to 32.9%.
   - The Naturalist, the Gate Wraith and the Judge stay under 7% with every grant tried. Their sheets need sub-links first.

   The A Fates:
   - The Advocate: one of those Guild cards is in reach at 93% of its turns, and it holds one at 17%. Spend influence on them first: secure them from the Court row and from under cards, Recover them under a card it can secure, discard, Recover again.
   - The Believer: Teach 4 times early. A matching Guild card is in the Court at 16% of its influences. It builds 1.5 times an Act I, so choosing where it builds (`pulpit`) changed nothing.
   - The Admiral: be winning an ambition when an Edict comes. It leads one at only 32% of Edicts.
   - The Caretaker: take Golems early and hold them through chapter ends.
   - The Magnate: hold 3 resources going into each Summit it calls.
2. **Codify Campaign Kit One now** (large). The user put it ahead of the A Fates' work on 2026-12-14. Put its core cards and Fate tweaks in behind a campaign option, off by default. Today's cards stay the default. First passes at the immediate differences: `fated` in every seat on both rule sets, each Fate's wins and completion side by side, then the funnel for each changed Fate. Making the option the default waits on the next kit that updates the Fates.
3. **The A Fates' Act II, from their sheets:**
   - The Partisan: hold more Guild cards of an Outrage suit than each Rival. The grant took it from 7.4% complete to 68.4%. `rally` reached 28% of chances against the grant's 100%.
   - The Steward: fill the Imperial Trust. A resource of each type there took it from 5.6% to 53.3%. `tribute` set Escalation, and the Trust still held a resource at only 56% of chapter ends.
   - Build the Largest Collection counts only base lore cards (ids starting "L"). The Golem Hearth and other Fate lore don't count. The card says "lore cards". This reading needs the user's ruling.
   - The Magnate's two sources hold about half its start spaces. Its sheet is missing a source, or it needs every link to hold.

## Plan, in order

Ordered by how much of the gap a step closes for its core-hours. Costs are rough core-hours. A campaign with Hard in every seat costs 118 core-seconds. A `fated` run of 20,000 campaigns costs minutes. Medium scores as near to people as Hard does, so steps 1 to 5 run on `fated`. Hard's hours come after.

1. **The scorecard is `scripts/reality.ts`.** Run it on every campaign run. It takes people's counts from the pick rates in HRF's post (`PEOPLE`), about 700 seats. On 2026-12-10, Hard in every seat (the baseline) had 20 of 39 numbers past 2 standard errors, and `fated` in every seat 22 of 40. Chance alone gives about 2. `fated` never holds the Admiral, the Pirate or the Survivalist, so they need forced runs (the selection bracket, `HISTORY.md`).
2. **Make the comparison fair** (1). Each item moves numbers without changing a bot. HRF's rules and selection are done (`HISTORY.md`): neither explains the gap.
   - Skill: people's tables mix skills and bots' don't. Report Medium in every seat and Hard in every seat as the bracket. Add one mixed table (Hard in one seat, Medium in the rest) only if a Fate sits outside both.
   - Survivorship: HRF counted finished campaigns. Say so in the guide. Nothing here can correct it.
   - **A bug pass for choices drawn at random and leaked hidden state.** Four ways to find them (`HISTORY.md` has the Pathfinder's Portal, the first found):
     - Random draws: every `rng()` in `campaign.ts` and `game.ts`, checked against the card text that causes it. A draw where the card says a player chooses is a bug.
     - Hidden state: list every field `clone()` copies. Mark each public, one seat's, or nobody's. `redeal` must redraw every field a seat can't see, from what that seat has seen. Then a test: two campaigns that differ only in hidden state give the search the same picks on the same seed.
     - Setup cards: the Flagship board's back wasn't checked. Its text isn't in `blightedreach.yml`.
     - Options nobody takes, still open: Feudal Courts' token, Outrage Spreads' type, the Believer's Doctrine flip, the Admiral's Foundries alone and Command Chaos's enlist, Rivals declaring Edenguard and Blightkin, and card abilities never offered. Measured and tied, so still random or declined: the Imperial Demand, Requisition, Anthem, Vow of Fairness, Dealmakers' Bargain.
     - Rules to measure, from card text and BGG's "Void Chronicler's Guide" threads (2026-12-11; the guides read only in search snippets, since BGG refuses fetches):
       - The Magnate: hoard toward the type nearest more than half, choose Edicts over Crises when a Monopoly would come its way, and refuse consent in Summits for a monopolized type. Its guide says to end each chapter with at least 3 Monopolies.
       - The Admiral: before other moves, move a fresh Imperial ship off a stack of 2 or more to the nearest planet with no fresh Imperial ship. Repair damaged Imperial ships. Switch to Escalation as First Regent.
       - The Believer's Doctrine: set it to the Ideal on the ambition the Believer leads alone, or else to the side its Faithful hand needs next.
       - Rivals of the Guardian and the Naturalist: declare Edenguard or Blightkin when they can tie for first, since a tie blocks the objective.
       - The Hegemon's Flagship goes where a Banner can stand: Loyal ships, no buildings, no Rival ships.
       - The Judge's anoint: give Judge's Chosen to the Rival closest behind a declared ambition's sole leader, never to the Power leader.
3. **The bots' structure** (2). From Fable's review on 2026-12-11, adopted by the user. Keep the hand-written steps, Medium's 40,000-campaign test and Hard's action-only search: searching every decision lost, and searching Fate decisions tied (`search.ts`'s `campaignExpert` comment). Win rates above people's are fine when the bot plays better. Wins from Rivals leaving a bot uncontested are a gap in the Rivals' play.
   1. The ledger (`scripts/ledger.ts`): run it after each new step, and print its count in `campaign.ts`.
   2. A Rival term for Hard: `deny` (`search.ts`) adds a weight per space left for the Rival nearest completion. Hard Rivals cut a Medium Warden from 24% to 12% complete at 2 points a space (203 campaigns). Medium Rivals denying the Warden (`contest`) cut it from 54% to 25% and tied. `deny16x2` against `search16` was too noisy to call (`HISTORY.md`). Next: the Magnate and Hegemon. Summit answers need the same term: Rivals accepted all 11,433 of the Magnate's proposals.
   3. `value` sees only the fewest and mean spaces left of Rivals. A Rival's-Fate feature goes with step 7's refit.
4. **Play the objectives** (2). This is the completion gap, A Fates first. The user adopted this plan on 2026-12-10, from a Fable review.
   - **The adoption rule.** A step stays only if its holder's wins don't fall past the noise. A step that completes more and costs wins needs a trigger: find when the play pays, and take it only then (goal 3). Record completion and wins in `HISTORY.md`.
   - **The five with a high ceiling** (the Advocate, Steward, Caretaker, Partisan and Believer, which `spaces16` completes at or above people's; `HISTORY.md`): `scripts/differ.ts` mines where `spaces16` parts from the Fate-player. Next: the Believer, Caretaker and Admiral, whose departures were each under 2% of decisions and whose trials lost. Run `sources.ts` with `spaces16+player` beside `player` for each, and compare where their spaces come from. `spaces16` plays Medium in Act III, so the differ can't help the C Fates.
   - **The Admiral and the Magnate, with a low ceiling:** HRF's rules match ours for both. The Magnate's gap was the Rivals': with every seat proposing and answering by `guard4`, it completes 46% (people 40%). The Admiral's is its own: with `escalate`, `navy` and `patrol` under the search it ends Act I with 5.7 of 13 spaces left. It takes every Imperial battle it is offered, about 6 a campaign (2026-12-12). Next: more chances to battle, such as leading aggression when Imperial ships sit beside Blight.
   - **Rivals or seat** (`act.ts --field`, 2026-12-10): a grid of seat (Medium, Fate-player) by Rivals (Medium, Fate-player, Hard) for each A Fate, 100 campaigns a cell. Rivals who play to win (Hard) cut the Steward from 64% to 35% (people 42%). Fate-player Rivals cut it only to 57%. Next: a weight on the Fate-player's spaces (`spaces16x10`), so it blocks and trades wins for completion as people do.
   - For each Fate: a stage tally of where its progress comes from and what blocks it, trial steps in `TRY` at 20,000 campaigns with the Fate forced, then `scripts/reality.ts`. The guide says "bots can't play this, and here's why" for a Fate past the ceiling.

   Where each Fate stands, with people's completion against `fated`'s:
   1. Started on every A Fate on 2026-12-10 (`HISTORY.md`, The Advocate and the sections after it). With each Fate forced, `fated` now completes the Advocate 12% (people 62%), the Steward 15% (42%), the Caretaker 14% (43%), the Partisan 7% (48%), the Believer 2% (24%), the Magnate 0.2% (40%), and the Founder and the Admiral 0% (37% and 27%). Each still needs a planner. The tallies point at these:
      - The Advocate: Recover is offered only 3.4 times a campaign, and Guild Overseers still blocks 29% of its Preludes. Declaring an ambition it places in didn't help.
      - The Believer: Teach needs an unattached Guild card of a city's planet type, which the Court has 0.17 times a decision. Building cities toward those types didn't help.
      - The Admiral: `escalate`, `navy` and `patrol` leave 8.1 spaces under Medium and 5.7 under the search. They're in `PLAYER`.
      - The Founder: leaving the Empire whenever it can completes it 7.4% and wins 31.5%.
      - The Magnate: Summits with every seat proposing and guarding complete it 46%. `summon`, `propose` and `guard4` are in `PLAYER`. They cost Medium 40 times its time, so they're not in `fated`.
   2. Then kept A Fates in Act II. People complete them 48% to 100%. On 2026-12-11 Medium took the Fate decisions the default's `stop` refused, and new Act II steps went in (`HISTORY.md`). The Fate-player in every seat now completes the Founder 97%, the Advocate 74%, the Caretaker 59%, the Believer 42%, the Partisan 38%, the Admiral 17% and the Magnate 4%. The Magnate and the Admiral sit lowest. The Fate-player's `leave` had made the Admiral and the Steward leave the Empire. With that fixed and `levy`, `crown` and `staging` in, a kept Admiral completes 20% under the Fate-player, against people's 68%. Empire planets gave 16.8 of its 30 spaces before those steps, about 5.6 a chapter. Completing needs about 9 a chapter. With the Fate-player in every seat, it completes 13%, and planets still give only 17.1 spaces. The Empire's planets stay near 6 because Blight Crises deal about 2 hits a chapter to Imperial ships, as many as Requisition adds. Attacking the Blight cost more ships than it saved, and spreading away from Blight changed nothing. Spare fresh Imperial ships (stacked, on gates, or beside only damaged ones) would make up the 3 missing planets a chapter, but the Admiral is offered a spreading move only about once a chapter. Bringing Loyal ships to them cost wins, and so did keeping Imperial Officers. HRF's logs aren't in hand, and its public source has no Act II objectives. Rogue Admirals and Court Enforcers, the Void Chroniclers' capture tools, rarely reach the Court in time. Next for it: spread with Imperial Officers' moves while it holds them, and time the spreading for the chapter's last turns. The Magnate holds 1.3 Monopolies at Act II's end, Rivals hold 1.5, and hoarding its target type didn't help. Rivals' Monopolies come from the supply, not from the Magnate's trades. At chapter ends it's 1.3 resources short of its nearest Monopoly, with 2.5 empty slots. The Void Chroniclers' plan (declare for Merchant League, secure the Council, hold 3 of a type at the Edict) didn't help as two steps. Next for it: that plan as one turn, and the type in raids and Summit asks. Then the B Fates. People's C completion, 39% pooled, likely counts campaigns that a C Fate ended, not seats: a seat's completion can't top its wins, and people's C Fates win 9% to 39%. That's a hypothesis, from the numbers alone. The bots' C Fates end 56% of campaigns and complete at 20% of seats. The Warden has `reclaim`. The Peacekeeper has `armory` and the Blight Speaker `nest`. The Planet Breaker completes 4% in every seat, against people's 28%. It has 4.3 of its 6 Fragments at Act II's end. Next for it: reach the far Fragments sooner, with Sycophants' placement and the Flagship's moves. The Pathfinder routing to planets where it can pay for a Clue completes 42% (people 48%) and wins 23.9% (people 24%).

5. **The Conspirator's plots** (1). With Rivals foiling on who led at placement (`recall`), a forced Medium Conspirator wins 66%, and people's won 39%. Rivals that guess only right still leave it 46%. Hard scores 95% of its Conspiracies from ambitions nobody declares. Rivals declaring the box with the most Conspiracies (`expose`) changed nothing. Bluffing (naming the runner-up) raises it to 73.5% against Rivals who don't adapt. Next: a Conspirator and Rivals fitted to each other. Hard's Conspirator already sits near people's (33%).
6. **Realism that needs no new data** (2). Three checks, each a table in `HISTORY.md` and a line in the guide.
   - What the rules reward: for each Fate, the share of its progress by source, and which of its own cards the holder never uses (`campaign.ts`'s `kind|` tallies). A Fate card no bot ever plays is a gap to name. The Magnate's Summits and the Admiral's Foundries are known ones.
   - What people wrote: turn each written guide's advice into a checklist, and mark each line as what Hard does, what Hard avoids, or what the engine can't do. Two Void Chroniclers guides are in hand (the Planet Breaker, the Conspirator). The rest wait on the BGG token.
   - Whether the bots agree with themselves: the pick list against each Fate's wins when held, Medium's ranks against Hard's, forced runs against cloned picks, and `value`'s forecast against the result. Where two of our own methods disagree, the guide claims neither.
7. **Refit `value` on Hard's rows** (35). It should move Hard's A Fate completion and the Hegemon. Fit the baseline's 100,000 rows with the 1.27M `fated` rows, weighted up. Add a feature for Banners on the map and one for a Rival's kept Fate. Settle it three ways: held-out log loss on Hard rows by Fate (0.542 today), 960 campaigns of the new leaf in one seat against today's Hard in the rest, then the scorecard. Skip it if step 4's planners close the completion gap on `fated` and Hard keeps them.
8. **The Hard pass, bots frozen, at 3 and 4 players** (80). People's numbers have no 2-player campaigns, so the test needs none. Add `offered` to `Row` first. Rerun the every-seat table at 2,000 campaigns with `raze`. Force each Fate that's held under 200 times. Run the scorecard on all of it. The 2-player tables come later, for the guide alone.
9. **Word the guide by what's checked.** A table near the top: each Fate, the bots' number and people's beside it as a gut check, with "agrees", "differs" or "can't tell". A claim about a Fate that differs says "among bots" where it stands. So do the claims below under "Claims that are the bots' alone". Replace the old pick table. Print each table's commit beside its date.
10. **Court card worths per Fate** (40). It closes none of the gap, so it goes last. `gift.ts`'s method in a campaign, on `fated` first (20,000 campaigns a card group), by Fate held. Take only the pairs that move completion by 5 points to Hard, at 400 pairs each.
11. **After the guide.** The Magnate's Call to Order. The BGG token for the remaining Void Chroniclers guides ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Plan for online play

These run beside the guide's steps. Steps 4 and 5 above serve both goals: a bot that plays its objective and guesses Conspiracies reads as playing the game.

1. **Time the bots where they run.** Log `Date.now()` around `replay` in `convex/games.ts`'s `bots`, per decision and per batch. Play one campaign against three Hard bots on production and read `convex logs`. The target: 95% of waits under 5 seconds. Locally, on one busy core, a wait had a median of 1.2 s and a maximum of 4.5 s. If Convex misses the target, save each bot's picks as it makes them: today one `record` saves the whole batch at its end.
2. **A bot that throws must not stall the table.** `bots` saves nothing if `replay` throws. Check production logs for failed `bots` runs. Then catch the throw and fall back to `fated`'s pick. `search.ts` also swallows a playout's exception and scores it 0. Count those over 20 campaigns (`campbench.ts`).
3. **End-of-game analysis.** A "How you played" report, like fives' `review.ts` and `Review.tsx`, run in the browser's workers.
   - First, make the race reusable: `search` and `campaignSearch` return each option's mean and standard error, where today they return a pick.
   - Base games first. `src/review.ts` replays the log and races `expert`'s top 8 at each of the person's action decisions, on 64 redeals to the chapter's end. That's about 34 ms a decision and 90 decisions a person. Flag a pick the race dropped. Play flagged picks again on 256 redeals. Show the five that cost the most Power, in `describe.ts`'s words, beside the Hint's pick.
   - Then campaigns, after the `value` refit. The unit is points of campaign win chance. Use 64 redeals. A campaign costs about 80 core-seconds that way, across the workers. Fate picks and Summit answers get the pick table's line in place of a race.
   - The report judges a person by the bots' values. For a Fate that misses the reality test, it says so beside the verdict.
   - Check the review on bots before people see it. Hard's own games should flag almost nothing. Medium's flagged losses should add up to about its deficit against Hard.
4. **Summits with a person.** One Hard bot asked me for a resource for nothing. Watch whether people take bots' deals, and tune `judge`'s guess of a person's answer if they don't.
5. **Levels.** The lobby offers Medium and Hard, and seats two Hard bots by default. Hard wins 2.9× a fair share against Medium in campaigns. Count finished online games by who won (a Convex query). If people rarely beat Hard, default to Medium, and add a level between: `fated` with the search on a share of its decisions, measured against both.
6. **Legibility.** Medium moves ships out and back in 12.8% of its turns with moves. Every bot picks Fates by one list, so each table sees the same Fates. Hard leaves objectives unfinished, and to a person that reads as ignoring its Fate. First step: watch three recorded campaigns online and list each move that looks random. Then pick Fates in proportion to their edge, and check the cost with `campaign.ts`.
7. **Auto-zoom the map to the decision.** When your decision lights systems (a move, a battle, a build), pan and zoom the map to fit them. When it lights none, fit the whole map. The map also doesn't refit when the window changes size: narrowing it leaves the map zoomed in on one corner until you press the fit button.
8. **Split Discard Piles** ([rule 22.8](https://buriedgiant.visnup.com/arcs/r/22.8)). The user asked for it on 2026-12-14. Action cards played face up go to a face-up pile, and the rest go to a face-down pile. A draw from the discard pile (the 2-player mulligan) draws from the face-down pile. When that pile runs short, shuffle the two together first. The lobby offers it as a game option, on by default. Hovering over the discard pile shows the face-up cards grouped by suit, sorted by number. Then everyone can scan for the cards still out and has the same memory of what's been played. Hard's redeals must treat the face-up pile's cards as known.

## Plan for sophisticated bots

Goal 3, rung by rung. On 2026-12-12 I rated the base game's Hard about 6 of 10: learned models, and a search over redeals that looks only to the chapter's end. The campaign bots rate about 4: ordered hand-written steps, mostly taken whenever offered, with Hard searching over them. The Summit planner is the one piece that plans. Nothing plans across turns, and nothing reads a Rival's Fate.

Where the rungs stand, from a Fable review on 2026-12-12: learned gates add nothing at today's label noise, and rung 5 is paused on today's features. The loop that works is `differ.ts` (where the search parts from `fated`), then a hand-written step, then an A/B run in `campaign.ts`. Its kill, per Fate: no departure past 1% of decisions, and no step that gains. On 2026-12-13 it ran over every Fate's Act (`HISTORY.md`). It gave the Hegemon's `sail`, the Conspirator's `scheme` and the kept Magnate's `merchant`. The Admiral's and the Magnate's plan tries fell short of their kill.

1. **Gated steps.** A step proposes a play, and a gate decides whether to take it. `scripts/gate.ts` forks on the same dice, take or pass, and `gate.py` fits LightGBM to the gains in wins, completion and spaces from `value`'s features. 100,000 campaigns take about 5 minutes. The gate's top splits are the trigger in a player's words. A gate goes stale when the Rivals change much. First result (`HISTORY.md`): for `leave` the gate rediscovered the hand trigger and didn't beat it. A win is too noisy a label to say when a play pays in wins. `value` at the chapter's end failed as a second label: it can't see what leaving pays later. Labels over 8 redeals (`--deals 8`) halved the noise and still didn't beat it. Only the Founder and the Magnate get to leave among bots, and leaving costs the Magnate. `--kind all` scans every kind `fated` passes up: for the Magnate and the Admiral in Act I, none paid. Forks play without the Summit steps, so they can't judge a Summit play.
2. **Plans.** A plan is a group of steps that start together and stop together, with a gate on the whole plan. The Founder's plan is to leave, spread (`expand`) and fight for Free cities (`liberty`). Leaving pays only if the spreading follows, and `fated` already plays it so. `gate.ts --keep` forks a kind taken for the rest of the Act: no kind paid the Magnate or the Admiral. What these Fates miss is which option within a kind, so a plan needs a proposer that names the targets. This is the "options" structure from reinforcement learning: when to start, what to play while it runs, and when to drop it.
3. **Playout judges.** For rare decisions with high stakes, play both choices out on 16 deals, as `judge` does for Summits. Use them only where a gate can't separate the cases. They're slow, they can't explain themselves, and their playouts are only as good as `outlook`'s bot. That bot is `bare`, which can't play an Outlaw Founder's follow-up.
4. **Rival modeling.** Denial is dead as a rung (2026-12-13, `HISTORY.md`): `contest` lost for the denier in every cell, and raiding the Hegemon's Banners changed nothing. Reading a Rival's hidden choice paid: `recall` foils Conspiracies on who led when each was placed. Hard's search and Summit answers weigh the Rival nearest completion (plan step 3.2, `deny`). A gate's features include Rivals' spaces left and Fates.
5. **Expert iteration over the whole campaign.** This is the base game's rounds, extended to every campaign decision: the search labels decisions, LightGBM learns a policy from the labels, the policy plays the next round's games, and the loop repeats. The features include each Fate's state. It replaces hand-written steps where the model beats them. It's AlphaZero's loop, with trees and playouts in place of a network and tree search. A round costs hours, as the base game's action rounds did.

   The user adopted rung 5 as the target on 2026-12-12. Rungs 1 and 5 share their parts: a gate is the learned policy on a decision of take or pass. The way there:

   A Fable review on 2026-12-12 reordered these steps so that the cheapest tests that could kill the idea come first.

   1. **Option descriptors.** Afterstates alone carry nothing: 89% of options leave all 39 of `value`'s features unchanged (`HISTORY.md`). Each option needs its own descriptors: the card's suit, number and pips (`learned.ts`'s `board` and `option`), the systems controlled before and after, ships beside the objective's sources, the declared ambitions, the initiative, and `fated`'s rank of the option. Add the absolute 39 and the Fate.
   2. **Left open by the `leave` pilot and the cards kill test** (`HISTORY.md`). Act II's `leave` gate is untested. A fit gate needs Act-end labels or several dice a fork. Richer features (per-system map detail, options' effects followed through their sub-decisions) stay on the list, behind gates and plans for Fate decisions.
   3. **Two labels.** `value` scores Power. It left 3 to 10 spaces where the old leaf left 2 to 5, and the fate-win fit predicted about 0 in Act I. A policy fit to `value` alone becomes a cheaper Hard that ignores objectives. So each row carries `value` and spaces left, the fits learn them separately, and wins decide the mix, as `spaces16xW` did.
   4. **Fate decisions.** Their payoff comes through a plan, so they need the take-and-keep arm (`fork.ts`'s `keep`) played to the Act's end against passing, with playouts that can follow up (rung 2). New labeler code goes here only. `campaignSearch`'s logs cover actions and cards. Act-end playouts cost 3 to 6 times chapter-end ones. Force Fates, and sample rare kinds at 100%: 3,000 campaigns give only about 1,100 Fate decisions across all Fates. Check that `fated(SLOW)` drops every step that runs playouts, `judge` included.
   5. **The policy.** For each kind where the held-out gain is past the noise, the model picks among `fated`'s top 8 options plus one per Fate kind. `fated` picks everywhere else. Expect the gain in Medium: the base game's distillation gained 1.5 points alone and lost under search, and Hard wins 2.9× a fair share against Medium. Measure it with `campaign.ts` in one seat against `fated` (wins, and each Fate's completion), then the scorecard in every seat. Time a decision against the online budget.
   6. **Rounds.** The new policy plays every seat and the playouts. Refit `value` on each round's rows too: it predicted 61% for a Hard table that won 35%. Stop when a round gains nothing past the noise.
   7. **Hard and the guide.** Judge Hard over the new policy by its own race against today's Hard. For each kind the model took over, its top splits become advice in a player's words. Delete the hand-written steps it replaced, and keep their numbers in `HISTORY.md`.

6. **AlphaZero proper.** A neural network over the whole state, with a policy head that scores each option and a value head per seat. Tree search runs over redeals and dice, guided by the network, with no rollouts. It trains on millions of self-play campaigns. A campaign averages 993 decisions at 3 and 4 players, with 25 options each. 126 of those decisions have more than 50 options, and the most is 2,279 (60 `bare` campaigns, 2026-12-12). At 64 simulations a decision, a campaign takes about 64,000 network evaluations. On this M1 Ultra, batched evaluation at maybe 50,000 a second gives about 1.3 s a campaign, if the engine's clones keep up. Strong play in small games has taken 100,000 to 1M self-play games. With 24 Fates sharing the experience, this likely needs 1M to 10M campaigns. That's 2 weeks to 5 months of the whole machine, which blocks every other app's rounds. All of these numbers are estimates, untested. The engineering is weeks of work: a state encoding that covers every Fate's pieces, option encodings for moves and battles, chance nodes for dice, a bridge from Node's engine to the GPU, and a Node runtime for the network online. The result can't explain its play, so the guide would need gates distilled from it. Hidden cards make plain tree search over redeals unsound in places (strategy fusion). Sound methods, like ReBeL or Student of Games, cost more again. Not planned. Rung 5 gets most of the benefit for a small part of the cost.

## Plan for Beyond the Reach

Buried Giant's Kickstarter print-and-play kits are four zips, 190 MB, kept outside the repo for now. Their Dropbox links are in the Kickstarter's updates #2 to #13. `Arcs Beyond the Reach.zip` is April 2026's four kits: the Scavengers & Scouts Court deck, Lost Vaults, 12 Fated Leaders and the fifth player. `Arcs Print and Play (Kit Three).zip` is September's rework of all of it for the base game. `Arcs Beyond the Reach (Campaign Kit One).zip` is November's: changes to the Blighted Reach core, tweaks to about 12 Fates and 7 new Fates. July's Kit Two, from update #11, is the step between them. Kit Three replaces it. A second campaign kit is coming, with the rest of the 12 new Fates. Every PDF has a text layer that `pdftotext -raw` reads. The TTS JSONs hold only layout. Neither Buried Giant repo has any of it yet.

1. **Rulings first** (small).
   - Target Kit Three, since the April kits disagree with it almost everywhere.
   - Decide whether Campaign Kit One's core changes replace today's Blighted Reach rules or sit beside them behind a flag. They change the starting Vox cards, Summits (Favor returns, a Petition Council action, no separate Call to Order), Imperial Policies, the Council's timing, the titles (Senior Regent, Regent Probate) and Guild Envoys Convene. They read as an update to Blighted Reach itself. The Kickstarter's 2026-11-16 update calls the Fate cards "small adjustments to balance and gamefeel" and says to replace the old cards. It also says they're unpolished, with months of development left. A retailer lists an "Arcs: 2026 Campaign Update" pack for Blighted Reach owners, due Q3 2027. Decided 2026-12-14: they replace today's rules. Codify them now behind an option, off by default ("Now" step 2). Today's cards, which HRF's numbers also use, stay the default until at least the next kit that updates the Fates.
   - Campaign Kit One changes 11 of the 24 Fates materially (a subagent's comparison, not checked by hand): the Steward, Magnate, Caretaker, Admiral, Believer, Pathfinder, Hegemon, Pirate (Act III only), Pacifist, Peacekeeper and Judge. The Admiral's changes are the largest: Requisition Ships replaces Use Imperial Foundries, with a new Act I objective. Its Fate work, the Steward's and the Magnate's would need redoing.
   - Conflicts the kits leave open: the new Pirate setup has 5 Rumors (2 True, 3 False), and the engine has 4. The Radical is `RA` in the PDF and `F2` on the TTS sheet, and so is the Boss. The Edenlord's box reads as Tycoon or Tyrant.
   - A Mandate may copy. Kit Three's Brainbox (*Efficient* copies, *Rigid* pivots) and Underworld Goons (seize on a Copy) make its copy worth more than its pivot, so bots need to weigh both once those cards are in.
2. **Extract the cards** (medium). A script turns `pdftotext -raw` into YAML with ids, names and text. Kit Three's `BC GUILD 01` ids collide with today's `BC` ids. No CDN has the card images, so the site needs them from the PDFs or the TTS sheets.
3. **Campaign Kit One's core cards and Fate tweaks** (large). They shift every Fate's numbers, so rerun the scorecard and refit `value` after. People's HRF numbers are on the old cards.
4. **Kit Three's base-game content**, each with a test per card:
   - The alternate Court deck (medium).
   - 10 leaders drafted two to a player, the Family Heirloom artifacts and the "Search the Archives" lore draft (medium to large).
   - 6 Reach Politics cards, which swap Court suits (medium).
   - 4 Reach Features: the Current, Lost Vaults, Psionic Storm and the Void (large). They change the map.
5. **5 players**. The engine, Medium and the site play it. What's left:
   - Bots (large): Hard's card model never saw a Mandate or a fifth player. It needs 5-player training data. Medium's steps were tuned at 2 to 4.
   - Campaigns stay at 2 to 4 players until a kit adds 5-player campaign rules.
6. **Seven new Fates, one at a time** (large each). The A Fates are the Councilor and the Radical. The B Fates are the Socialite, the Boss and the Spymaster. The C Fates are the Herald and the Machine. Each needs a funnel sheet. All seven cards carry placeholder text ("Some stuff and things."), so wait for the second campaign kit.
7. **Bots** (large).
   - Medium needs `WORTH` values for the new leaders and artifacts, and `fated` steps for each new Fate.
   - Hard's `redeal` needs the new hidden state: Spies, Dance Partners and tucked cards.
   - The packed models and `value` need refits. 5 players needs its own training data.
8. **Online** (medium). It needs lobby options, `describe.ts` words, map tokens (Cadres, Vaults, the Void, the Current) and card images.

## Claims that are the bots' alone

Until a step above backs one, the guide says "among bots" beside it.

- **"Completing an A Fate is worth little."** Bots almost never complete one, and the forked test hands a seat its objective without the board. People complete A Fates 24% to 62% of the time. Nothing in people's numbers says what that won them.
- **"As the Founder at 2 players, stay in the Empire."** Among bots, leaving there completed it 48% of the time and cut wins from 51% to 44%. People's numbers have no 2-player campaigns.
- **The order of the A Fates.** The list runs from +2.0 to −1.7 points. People's eight don't differ beyond noise either. The guide can say "the A Fates don't differ" and drop the order.
- **"A Favor is worth 0.3 points", and the Magnate.** Bots don't negotiate.
- **The Planet Breaker, the Overlord and the Guardian.** Bots win with them by ignoring them. People won 7%, 13% and 13%.
- **The Survivalist.** It's last on the bots' C list. People won 30% with it, second among C Fates.
- **Hard against Medium.** "The Fate matters less than playing well" compares a strong bot with weak ones.

Two claims agree with people, and the guide can say so. The B list's bottom two are people's bottom two (the Planet Breaker and the Pirate), and its top three are in people's top four. The Conspirator leads the C Fates on both sides.

## Known gaps

Each needs a follow-up. Most are also known gaps in `README.md`.

- **The 2-player Founder never completes Act I.** `leave` keeps it in the Empire at 2 players, since leaving cost about 10 points of wins there (rechecked 2026-12-14: leaving completes 65% and wins 67.5% against 78.1%). The guide's 2-player tables should say so. At 2 players the other A Fates complete: Steward 29%, Advocate 32%, Caretaker 22%, Magnate 14%, Partisan 7%, Believer 5%, Admiral 0.3% (`funnel.ts --players 2`, 300 campaigns each).
- **The review judges a plan by how Medium would finish it.** In the 2-player game at /bison on 2026-12-13, its costliest plays were influencing and securing Loyal Keepers and Secret Order. The player used both at once: Loyal Keepers to secure with other resources, Secret Order to keep leading and declaring Empath. They won 42 to 18. Playouts with Medium in their seat preferred moving ships, by 13 to 21 points of win to the game's end. Follow-up: measure whether Medium uses those two cards' abilities, then flag costs whose better option skips a Court card the player then used.

- **The Overlord's Rule by Fear Alone may miss resources off the board.** It counts only `p.slots`. Counting (rule 13.3.1) also covers the Vault, the Trust, Merchant League and Cartels, which `owned()` adds (read in the code, 2026-12-13, untested). Follow-up: a test, then count `owned()`.
- **The funnel counts 4.5 to 5 chapter-end triggers in Act III's 4 chapters.** The `endChapter` task runs twice while someone holds The Arbiter, so the funnel fires its triggers twice (read in the code, 2026-12-13). The F24 sheet works around it. Follow-up: fire a trigger once per chapter.
- **The Naturalist's Blight in the Twisted Passage never counts.** `thirdEnd` and Blightkin's `kin` loop only to `SYSTEMS` (read in the code, 2026-12-13, untested). Follow-up: a test with a Gate Wraith at the table, then loop to `fresh.length`.
- **The Judge may miss ties in Blightkin and Edenguard.** `ties` is counted after `alt()` takes those markers out of their boxes (read in the code, 2026-12-13, untested). Follow-up: a test, then count ties first.
- **The Advocate doesn't advance for every Prelude that discards its card.** `prelude()` returns early for Rogue Admirals, F1102 and Arms, before the Advocate's 3 (read in the code, 2026-12-13). None of them is in Act I's Court. A kept Advocate in Act II can meet them. Follow-up: advance at each discard, then a test.
- **The Founder completes Act I 27% at 3 players and 18% at 4, against people's 37%.** When it leaves doesn't explain the gap: leaving whenever it can completed the same. Under `fated` (`sources.ts`, 300 campaigns, 8% complete with 2 players among them), the Founder ends Act I 6.3 of 15 spaces short. It gets 5.7 spaces from systems held at chapter ends, about 2 a chapter, and 3.0 from ambitions won as an Outlaw, about 1 win in the Act. Next: more ambitions won as an Outlaw, since each is worth 3.
- **Act I: bots almost never complete an A Fate. This is the biggest gap.** Every seat plays an A Fate, and Act I decides who keeps it and who falls to the B Fates. People complete the A Fates 24% to 62% of the time. `fated` completes them 0% to 8%, and Hard 0% to 10%. Kept A Fates complete Act II 13% to 40% among `fated` bots, against people's 48% to 100%. The rest of the completion gap is smaller per seat: B Fates 0% to 18% against 14% to 48%, and C Fates 17% pooled against 39%. Plan step 4, A Fates first.
  - Plan step 4 lists where each A Fate stands and what blocks it.
  - People's kept A Fate numbers may not be on the printed Act II objectives: public HRF never sets them up (`HISTORY.md`, 2026-12-12). Treat them as a loose guide until someone can check HRF's live build.
- **People's numbers are thin.** About 200 campaigns, 25 to 60 a Fate, on HRF's rules, finished campaigns only, with Fates people chose. No C Fate has a completion number. Plan steps 1 and 2 are the whole remedy.
- **`raze` may overshoot.** Among `fated` bots at 3 and 4 players the Hegemon now completes 11% (people 31%) and wins 28% (people 31%). Check it under Hard in plan step 8. Don't tune a step to hit people's number: a step joins `fated` when it wins for the bots that play it.
- **Conspiracies.** Rivals never foil. Plan step 5. With a kept Hegemon at the table, Hard's Conspirator won 27%, and 43% without one. Quote both.
- **`value` misjudges a table of Hard.** It learned from `fated` games. On 2,160 Hard campaigns it gave the Conspirator 61% at Act III's start, and holders won 35%. It gave the Hegemon 38% at its pick, and holders won 60%. Its 75% to 85% predictions won 61% to 71%. Plan step 7.
- **The pick list is Medium's.** `picks.ts` plays `fated` in every seat, and Hard picks by its list. At a table of Hard at 4 players the Pathfinder (25%) and the Planet Breaker (25%) beat the Warden (15%) and the Blight Speaker (14%), the reverse of the list. Plan steps 6 and 8.
- **`WORTH` predates the 2026-12-13 steps.** A rerun of `picks.ts --n 80000` needs about 6 hours on 12 workers. Follow-up: queue it with `queue.sh`. Update only rows that move past ±0.8, then A/B `fated` against Medium at 40,000 campaigns.
- **Completion worth.** The fork gives a seat its objective without the board that earns it. Under Hard against Medium it also sits at the win ceiling (84% to 97%). First step: give `worth.ts` a `--field`, and run the A Fates pooled at 400 pairs with Hard in every seat (about 20). Run it only if step 4 leaves the claim standing.
- **Fates the bots can't play.** The Naturalist, Gate Wraith and Judge complete 0% to 10% with Hard in every seat. People won 19%, 12% and 9% with them, and the bots 12%, 10% and 11%, so their wins pass. The Peacekeeper, Pirate and Planet Breaker complete 0% to 6%, where people complete 14% to 28%. Plan step 4's method, after the A Fates.
- **The Planet Breaker.** With the learned leaf, Hard prefers Power to the plan. Racing the planner as a plan (`searchvp16`) committed in 1.5% of campaigns. A bot that commits should win less, as people do: the planner cut Medium's wins from 27% to 21%. Retry after plan step 7.
- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. Online plan step 4, then score trades by `value`.
- **README tables from mixed commits.** The Hard-against-Medium Fate tables ran on 2026-12-09, before the new `value`, the Loyal Empaths fix and `raze`. The pick advice shows the table before `raze`. Plan steps 8 and 9 replace them.
- **Engine gaps.** The Judge's Chosen doesn't use the Judge's Flagship board or take hits on it. The Portal never opens in forced games, since a forced Pathfinder always completes. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. `RULINGS.md`'s "Not in the engine yet" lists the rules still missing. First step for each: count how often the case arises in 1,500 `fated` campaigns, and fix only what bots reach.
- **Campaign Kit One readings to settle.** Fable's review (2026-12-14) left these unsure. Each needs the user's ruling or a closer read of the text.
  - Petition Council costs the caller one of the First Regent's Favors. A First Regent can't consent for free, since bots never propose a Petition. Nobody else can Petition in a Summit, and with no First Regent it's free.
  - An Outlaw who takes the First Regent title becomes a Regent. With no Regents, that Outlaw also skips the steal.
  - The Monopolies Crisis returns the held Monopoly with the fewest resources. A literal read counts the supply's Monopolies too.
  - The Judge's Chosen takes first place on a tie everywhere `places()` is read, `winning()` included.
  - Well of Empathy lets an attacking Pacifist keep its Trophies.
  - At a round's end, a Regent's Outlaw title flips before the Council resolves.
  - Outlaws can't secure the Council with a Ransack, since ransacks take only Guild cards. Nothing offers a Favor for consent mid-Summit.
- **Sleeping Golems are face down.** The map's hover hides which one sleeps. The engine doesn't: option labels name a sleeping Golem, and bots and search redeals see which is where. The boards don't draw a held Golem. First step: redeal sleeping Golems a seat hasn't seen.

## Later, after the guide

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing". Measure it against one.
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`), and state the exception with its number.
- **"Arcs has few written guides."** Check the claim, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court or the map beyond counts. Court ideas not yet tried: more redeals for Court decisions, features for how well a card fits the board, denial, and a Court model of its own.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Medium's Rebel did better adopted in `battle` than as a step before it, unexplained. Fire Rifles tied or lost every way tried.
- **Online.** Put more decisions on the play area where they take effect, as moves, battles and Court cards are.
