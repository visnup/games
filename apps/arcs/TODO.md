# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`. Results a player would read go to `README.md`. Keep this file short: when an item is done, move it out in the same commit. When work turns up a deficiency, add it under **Known deficiencies** with the follow-up it needs.

## The goals

1. Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim.
2. Bots that are challenging, interesting and fun for people online. Hard isn't only the guide's simulator.

Other work waits unless it shortens the way to one of them.

The guide is done only when it argues it's near real play. The test: each Fate's completion and wins among Hard bots sit within people's noise (`README.md`'s People columns, about 200 HRF campaigns), or the guide says why not. On 2026-12-10, before `raze`, Hard in every seat missed it. Fate wins rank-correlated 0.47 with people's, with a mean gap of 7 points, near people's own noise of 6 to 9 points a Fate. Completion correlated 0.13, with a mean gap of 29 points. Hard completed the Hegemon 85% (people 31%) and the Advocate 2% (people 62%).

## Plan, in order

From Fable reviews on 2026-12-09 and 2026-12-10. Costs are rough core-hours. A campaign with Hard in every seat costs 118 core-seconds. A `fated` run of 20,000 campaigns costs minutes.

The second review found bots that never deny a Rival's objective, and a `value` that misjudges Hard's tables. Both change Hard's play. So steps 1 and 2 come before any more Hard hours. "Bots frozen" starts after step 2.

1. **Denial on `fated`** (1). Trial steps in `TRY`, each measured with `campaign.ts --test fated --fate <Fate> --field fated+<step> --n 20000`. Report the holder's wins, its completion and the field's wins.
   - `raze` joined `fated`, and `WORTH` is the new pick table (`HISTORY.md`, Denial). The README's pick advice still shows the old table.
   - `foil`: see Conspiracies below.
   - The audit (`HISTORY.md`, Denial) found two gaps: Rivals never raid the Caretaker's Golems (0 of 227 chances), and they rarely battle at the Planet Breaker's Fragments (15 of 579). Each gets a trial step, measured as `raze` was.
2. **Refit `value` on Hard's rows** (35). The running table gives about 100,000 rows. Fit them with the 1.27M `fated` rows, weighted up, or continue the fit from today's trees. Add a feature for Banners on the map and one for a Rival's kept Fate. Settle it twice: held-out log loss on Hard rows by Fate (0.542 today), then 960 campaigns of the new leaf in one seat against today's Hard in the rest. A table of Hard has no win ceiling. Keep the new leaf only if it wins more than 1.0× there, beyond the noise.
3. **The Hard pass, bots frozen** (120). Add `offered` to `Row` first, so every run yields paired picks. Rerun the every-seat table at 3,000 campaigns. Force each rare B and C Fate to 240 held. A forced run on the base table's seeds pairs with it: the forced seat's wins less the same seat's wins there is the Fate's edge under Hard. That replaces the Medium-only pick list where the two disagree by more than the noise. Rerun the Hard-against-Medium Fate tables last, or drop them from the guide: Hard wins 83% to 89% there with any Fate.
4. **Court card worths per Fate** (40). `gift.ts`'s method in a campaign: at a random chapter's start, give one seat a Court card in one copy. Measure on `fated` first (20,000 campaigns a card group), by Fate held. Take only the pairs that move completion by 5 points to Hard, at 400 pairs each. Loyal Empaths for the Pacifist is the known case.
5. **The guide's gaps.** The campaign section has no chart, and the app has no `charts.ts`. About ten Fate entries only restate the objective. Each gets a play, a number and its campaign count, or the line "the bots can't play this yet" beside people's numbers. Add a section for each Act (what to have built by its end), from Hard's chapter rows. State people's sample size per Fate.
6. **After the guide.** The Magnate's Call to Order. The Void Chroniclers' guides once the BGG token arrives ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Plan for online play

These run beside the guide's steps. Steps 1 and 2 above serve both goals.

1. **Time the bots where they run.** Log `Date.now()` around `replay` in `convex/games.ts`'s `bots`, per decision and per batch. Play one campaign against three Hard bots on production and read `convex logs`. The target: 95% of waits under 5 seconds. Locally, on one busy core, a wait had a median of 1.2 s and a maximum of 4.5 s. If Convex misses the target, save each bot's picks as it makes them: today one `record` saves the whole batch at its end.
2. **A bot that throws must not stall the table.** `bots` saves nothing if `replay` throws. Check production logs for failed `bots` runs. Then catch the throw and fall back to `fated`'s pick. `search.ts` also swallows a playout's exception and scores it 0. Count those over 20 campaigns (`campbench.ts`).
3. **End-of-game analysis.** A "How you played" report, like fives' `review.ts` and `Review.tsx`, run in the browser's workers.
   - First, make the race reusable: `search` and `campaignSearch` return each option's mean and standard error, where today they return a pick.
   - Base games first. `src/review.ts` replays the log and races `expert`'s top 8 at each of the person's action decisions, on 64 redeals to the chapter's end. That's about 34 ms a decision and 90 decisions a person. Flag a pick the race dropped. Play flagged picks again on 256 redeals. Show the five that cost the most Power, in `describe.ts`'s words, beside the Hint's pick.
   - Then campaigns, after step 2 above. The unit is points of campaign win chance from `value`. Sixteen redeals is too few for a verdict, so use 64. A campaign costs about 80 core-seconds that way, across the workers. Fate picks and Summit answers get the pick table's line in place of a race.
   - Check the review on bots before people see it. Hard's own games should flag almost nothing. Medium's flagged losses should add up to about its deficit against Hard.
4. **Summits with a person at the table.** Bots never call a Summit or propose. Turn `summon` and `propose` on for tables with a person: they tied in strength, and a person gets someone to deal with. Time one proposal first. `answer` scores by Power less 2 a space. Move it to `value` after step 2 above.
5. **Levels.** The lobby offers Medium and Hard, and seats two Hard bots by default. Hard wins 2.9× a fair share against Medium in campaigns. Count finished online games by who won (a Convex query). If people rarely beat Hard, default to Medium, and add a level between: `fated` with the search on a share of its decisions, measured against both.
6. **Legibility.** Medium moves ships out and back in 12.8% of its turns with moves. Every bot picks Fates by one list, so each table sees the same Fates. Hard leaves objectives unfinished, and to a person that reads as ignoring its Fate. First step: watch three recorded campaigns online and list each move that looks random. Then pick Fates in proportion to their edge, and check the cost with `campaign.ts`.

## Known deficiencies

Each needs a follow-up. Most are also known gaps in `README.md`.

- **Too few people's campaigns.** About 200 HRF campaigns, 25 to 60 a Fate, give each win rate ±6 to 9 points. First step: ask HRF's author for their campaign logs, and count finished campaigns online here. Add each source's count beside its numbers.
- **Conspiracies.** Rivals never foil. An always-right Rival (`oracle`) cuts Medium's Conspirator to 46% wins. First step: tally whom each Conspiracy names against the ambition's standings at scoring, from 20,000 `fated` campaigns. A rule that guesses right more than half the time becomes `foil`. Without one, the guide keeps `oracle` as the bound. In the running table the Conspirator wins 41%, 33% and 33% at 2, 3 and 4 players, where the last table said 53% pooled. Find out why before quoting either: the kept Hegemon, the new `value`, or the new pick list.
- **`value` misjudges a table of Hard.** It learned from `fated` games. On 2,160 Hard campaigns it gave the Conspirator 61% at Act III's start, and holders won 35%. It gave the Hegemon 38% at its pick, and holders won 60%. Its 75% to 85% predictions won 61% to 71%. Hard's "play for Power, skip the objective" comes from this leaf. Plan step 2.
- **The pick list is Medium's.** `picks.ts` plays `fated` in every seat, and Hard picks by its list. At a table of Hard the Pathfinder (37% wins) and the Planet Breaker (33%) beat the Warden (25%) and the Blight Speaker (21%), the reverse of the list. The Overlord (36%) matches the Conspirator there. Plan step 3.
- **Completion worth.** The fork gives a seat its objective without the board that earns it. Under Hard against Medium it also sits at the win ceiling (84% to 97%). First step: give `worth.ts` a `--field`, and run the A Fates pooled at 400 pairs with Hard in every seat (about 20). The guide's "completing an A Fate is worth little" holds if the worth stays within ±5.
- **Hard barely plays Act I's objectives.** With Hard in every seat (3,000 campaigns), no A Fate completed Act I more than 9% of the time: the Partisan and the Caretaker 9%, the Believer 3%, the Advocate 2%, the Magnate, the Founder and the Admiral 0%. People complete the Advocate 62% of the time. Only about 6 of 9,000 seats carried an A Fate into Act III. Two causes are likely, both hypotheses: `value` rates Power over the objective (plan step 2), and `fated` has no plan for most A objectives. First step: after the `value` refit, rerun the A Fates forced at 240 campaigns each. If completion stays under 15%, give each A Fate a stage tally and trial steps, as for the B Fates below.
- **Fates the bots can't play.** The Naturalist, Gate Wraith and Judge complete 0% to 10% with Hard in every seat. The Peacekeeper, Pirate, Planet Breaker, Magnate, Founder and Admiral complete 0% to 6%. People complete those six 14% to 40% of the time. First step for each: a stage tally like the Planet Breaker's `hammer|` in `campaign.ts`, then trial steps in `act.ts` at 2,000 campaigns. A planner that lifts completion past 15% without losing wins joins `fated`. Otherwise the guide prints people's numbers and says the bots can't judge the Fate.
- **The Planet Breaker.** With the learned leaf, Hard prefers Power to the plan. Racing the planner as a plan (`searchvp16`) committed in 1.5% of campaigns. Retry after plan step 2: the old leaf never saw a table where the plan pays.
- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. So the Magnate, Favors and "a Favor is worth 0.3 points" are Medium-only numbers. Online plan step 4, then score trades by `value`.
- **README tables from mixed commits.** The Hard-against-Medium Fate tables ran on 2026-12-09, before the new `value` and the Loyal Empaths fix. The every-seat table used an older pick list. The Medium columns used an older list too. Plan step 3 replaces them. Print each table's commit beside its date.
- **Engine gaps.** The Judge's Chosen doesn't use the Judge's Flagship board or take hits on it. The Portal never opens in forced games, since a forced Pathfinder always completes. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. The Hegemon's "Scrap any 4 Loyal ships" always scraps from the supply first. `CLAUDE.md`'s "Not in the engine yet" lists the rules still missing. First step for each: count how often the case arises in 1,500 `fated` campaigns, and fix only what bots reach.
- **Random play rarely completes Act I.** The unit tests cover what random games don't.

## Later, after the guide

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing". Measure it against one.
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`), and state the exception with its number.
- **"Arcs has few written guides."** Check the claim, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court or the map beyond counts. Court ideas not yet tried: more redeals for Court decisions, features for how well a card fits the board, denial, and a Court model of its own.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Medium's Rebel did better adopted in `battle` than as a step before it, unexplained. Fire Rifles tied or lost every way tried.
- **Online.** Put more decisions on the play area where they take effect, as moves, battles and Court cards are.
