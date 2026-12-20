# TODO

## First: online play

People play live since the Reddit post on 2026-12-18. These come before everything below.

1. **Errors.** The Errors tab on `/-/dashboard` and `pnpm errors` list them, but nothing alerts us yet. Run `pnpm errors` after each deploy. Nobody has tested the reports from a bot or from Next's server.
2. **Don't break live games.** An engine change that changes a decision's options breaks every game in progress (`CLAUDE.md`, Live players). A first version saved each pick's option as a key, and each deploy migrated live games by key. I set it aside for the I/O work: `dataset/keys.patch`, against the code before `logs`. `pnpm preflight` now counts the live games a push would break.
3. **Convex I/O.** It passed the free plan's 1 GB on 2026-12-18, and `games:get` was the most of it. Convex is on a paid plan since 2026-12-19, so this is cost, not an outage. Once the I/O work ships, either go back to the free plan or keep the bill near zero. Check the usage page a week after it deploys to decide. The `logs` branch keeps each game's log as one `logs` document, in place of a `decisions` row per pick: 117 bytes plus 10 a pick, where a row is 134 bytes a pick (`getConvexSize`). Deploying it:
   1. Back up production: `pnpm exec convex export --deployment visnup:arcs:prod --path dataset/production/<date>.zip`, unzipped beside it. Check it with `node scripts/export.ts dataset/production/<date>`, so a problem after the deploy can be told from one before it.
   2. Push. Each game in progress writes its `logs` document on its next pick. Reverting isn't a rollback once people pick: their new picks are only in `logs`. A rollback copies each log back into rows first, or restores the backup.
   3. Run `pnpm exec convex run games:pack --deployment visnup:arcs:prod` once. It packs 5 games a transaction and skips games already packed.
   4. Export again and check it with `scripts/export.ts`, which reads `logs` first.
   5. A day later, compare `games:get`'s Database I/O on the usage page.
   6. Later, drop the `decisions` fallback in `load`, then clear the table and remove it from the schema.

   Each pick still reads the whole log on the server in `decide`, `state` and `record`, and once in `get` per viewer. If that's still too much, clients could fetch the log once and then subscribe only to new picks.
4. **New players bounce.** Of the first 132 games, 45 had no pick by a person, and about 40 more ended within 10. The most common last screen was the first card play (28), then the first spend (13). Only 1 of 23 campaigns got past chapter 1. Watch those first picks on replays, then write the guide for new players.
5. **A way to send feedback** from the game. A "Send feedback" item in the board's settings menu, and an optional 👍 👎 with a comment at a game's end. Each saves to a `feedback` table with its game, pick, seat and device, so the replay opens where they mean. A Feedback tab on `/-/dashboard` lists them. About 60 lines, with no third-party script: hosted widgets can't link a report to its replay.
6. **Stuck games.** A bot that throws or never answers leaves its table waiting, and nobody hears of it. A Convex cron could find games where a bot is up and no pick came in several minutes, retry the bot once, then log the game. `games.last` and its `byLast` index keep its reads small.
7. **A smoke test after each deploy.** A Playwright spec against arcs.place would deal a bot game, make a few picks, then delete it. Tag test games so they stay out of `/-/dashboard`.
8. **More on `/-/dashboard`.** Each needs data the page doesn't load yet.
   - Progress: the time each game takes to reach each chapter. It needs a timestamp each time `progress` changes. Also when people leave, by hour of day.
   - Bots: how fast the bots answer, from a person's pick to the bot's reply. The `bots` action logs it but doesn't save it. Also how often people use Replace and Take seat.
   - Devices: portrait against landscape, and how often people resize or rotate. That's a counter on `devices`.

9. **The Magnate bot always stops its Summits.** A player saw it pick Stop in every Summit of a whole campaign. It proposes only trades its 2-deal outlook scores as good for both seats (`fated.ts`, the Summit step), and that rarely finds one. A Summit with a person then does nothing. Next: count how often each Summit ends with no trade, in bots' campaigns and online. Then offer the trade its guide names: resources toward a Monopoly for Favors.
10. **Campaign pieces the board doesn't draw.** The engine tracks each of these. The board shows none of them.
    - On the ambition boxes: the Believer's Ideals (`ideals`), the Commonwealth marker (`commonwealth`), the Sponsored token (`sponsored`), and the 2-player resources (`boxed`).
    - On the map: the Planet Hammer token (`hammer`).
    - On Fate cards: the Commonwealth's Members (`members`), the Faithful stack's size (`faith`), and the buildings on Breaking Worlds (`rubble`).
11. **A prettier Twisted Passage.** The map draws it as a token with a "Twisted Passage" label (`Map.tsx`).

Later: the bots against people, once more games finish. On 2026-12-18, people won 7 of 13 finished games against Medium. Steal everything a raid takes in one choice. Each steal can bring an arrange decision, so the batch has to cover those too.

## Today, 2026-12-16: find and fix engine bugs

Across the base game, Leaders & Lore and the campaign. The 5-player and Kit One content stay out. The judge is `scripts/judge.sh`.

1. **Every ability has a test.** The base game and Leaders & Lore are done (`HISTORY.md`). The campaign is next. `tests.sh` needs a campaign setup helper in `src/test.ts` and campaign examples first.
2. **Evening and overnight.** Rerun the baselines once with the kit off (the last checkpoint: 1.022× ±0.040, after step 0). The invariant fuzz overnight.

Not today: the capture–recapture pilot, the HRF comparison and the knockout.

What's next, and what's still wrong, by area. Finished work and its results go to `HISTORY.md`. Results a player would read go to the guides, `GUIDE-BASE.md` and `GUIDE-CAMPAIGN.md`. Keep this file short. When work turns up a deficiency, add it to its area with the follow-up it needs.

Prune it whenever you touch it:

- Delete an item once it's done, in the same commit. Check first that `HISTORY.md` has its results. Add them if it doesn't.
- Delete the done part of an open item too. Keep its "Next" and what's still open.
- An open item keeps one current number that says why it's open. It points to `HISTORY.md` for the rest.
- Replace a stale number. Don't keep a trail of old ones.
- Delete a gap that has no follow-up.

## The goals

1. Since 2026-12-08: a campaign strategy guide in `GUIDE-CAMPAIGN.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim.
2. Bots that are challenging, interesting and fun for people online. Hard isn't only the guide's simulator.
3. Since 2026-12-12: sophisticated bots. Each Fate's plays are steps that judge when a play pays, the way a good player does. A step that takes a play whenever it's offered is a draft. The Founder's `leave` is the model. The guide explains each trigger in a player's words.

Other work waits unless it shortens the way to one of them.

People's numbers are a gut check, never a target. They're about 200 HRF campaigns at 3 and 4 players, 25 to 60 a Fate, on HRF's rules, finished campaigns only, with Fates people chose. No more human data is coming. A gap past their noise is a reason to look for a play the bots miss. Bots that matched people exactly would still rank-correlate only about 0.7 to 0.85 with them, with mean gaps of 4 to 6 points for wins and 5 to 7 for completion. Wins nearly pass today. Completion fails for almost every A and B Fate.

**A Fate is done when Hard plays it as a good player would.** Five checks, each from evidence in hand:

- **Its engine.** `scripts/funnel.ts` shows no source with a dead link and a large capacity, or the guide says why bots can't run that engine.
- **Its fate-wins.** Hard wins some campaigns still holding it. `scripts/reality.ts` lists the Fates with none.
- **Its plan.** Hard chases the objective's sources a good player would, and uses its own cards and laws. The stage tally (`kind|` in `campaign.ts`) shows where its progress comes from.
- **Its advice.** A written guide's advice, where one exists, matches what Hard does, line by line.
- **Its look.** In three recorded campaigns, its moves read as aimed at its objective, or at a better plan.

When all 24 are done, one Hard-in-every-seat run draws the guide's lead chart: every Fate's completion among Hard bots, with people's interval beside it.

## First: before the next bot experiment

Every number below depends on these. Costs are rough core-hours. A campaign with Hard in every seat costs 118 core-seconds.

1. **Which standing numbers predate the sampling fix.** Before 2026-12-14, `act.ts` and `summits.ts` runs past 256 campaigns replayed the same campaigns (`history/campaign.md`, Sampling). List the numbers here and in `README.md` from those runs, and rerun the ones a decision rests on.
2. **Forced and every-seat numbers disagree.** Forced into one seat (2026-12-10), `fated` completed the Magnate 0.2%, the Founder 0% and the Advocate 12%. In every seat after the audit (2026-12-15), it completed them 40.5%, 28.8% and 35.0%. Rerun the forced A Fates on today's commit, and say in `HISTORY.md` which measure each claim uses.
3. **The Hegemon wins about 10 points less since the audit,** in both the kit-off and kit-on reruns, while it completes as often (`history/rulings.md`, the baselines rerun). Find which fix moved it: count Banners lost to Blight and Banner Trophies taken by Rivals, before and after.
4. **The scorecard and the ledger on every run.** `scripts/reality.ts` takes people's counts from HRF's pick rates (`PEOPLE`). On 2026-12-10, Hard in every seat had 20 of 39 numbers past 2 standard errors, and `fated` 22 of 40. Chance alone gives about 2. `scripts/ledger.ts` runs after each new step. `fated` never holds the Admiral, the Pirate or the Survivalist, so they need forced runs.

## Finding bugs

Two audits found about 85 misreadings, so more are likely. These steps make the search systematic, in this order.

0. **Rulings from the texts.** Done 2026-12-16 for every reading in `RULINGS.md` (`history/rulings.md`). Run the `ruling` skill on each new reading, and before a fix changes a test's expected value.
1. **Where bugs come from.** Each new fix in `history/rulings.md` names its source and adds to the table there.
2. **A guard on `stop`.** `src/stop.test.ts` lists 19 option kinds `fated` always stops on, beside `stop`. Shrink that list.
3. **How many remain: a pilot.** Capture–recapture on one card set at one commit, by different methods so they don't share blind spots: one reads text to code, one code to text, and the tests from step 4 count as a third. Their overlap estimates the set's total (10 found by each, 5 by both, means about 20). The two past audits can't serve: the second ran after the first's fixes.
4. **Every ability has a test.** A test named `<id> <ability name>` quotes the ability's paragraph. A meta-test splits each card's text into abilities and fails for any without a named test, with an allow-list that only shrinks. It also fails when a quote no longer matches the card data. About 400 to 450 abilities across the engine's 246 card ids. Order:
   1. By content, base game first: the base Court, then the base rules by section, the action cards and the ambitions, then Leaders & Lore, then the campaign. One judge writes specs per ability from the corpus, each FAQ answer on it included. The 5-player and Kit One texts stay out for now.
   2. Then each ability without a test, written from a ruling before the test runs against the engine.
   3. Later, a knockout: turn each card off in `has()`, and require a test naming it to fail. That's 246 suite runs.
5. **A second implementation.** Haunt Roll Fail's Arcs (`../../../haunt-roll-fail/haunt-roll-fail/arcs`, about 21,600 lines of Scala, a file per Fate) is evidence. It's not an authority: its Guardian start contradicts the printed card. Compare readings ability by ability, and send each difference through the `ruling` skill.
6. **Invariants under fuzz.** The census runs after every step, not every 50th, and also counts resources, cards, agents, Power and Favors. A clone, a redeal of public state and a replay each match the original. Drive it with `fated`, forced Fates, the Kit and random choices mixed in, since `fated` never takes 27 option kinds. 100,000 campaigns take about 42 minutes on 20 cores, before the census's own cost. Measure `campaign.ts`'s line coverage under it, and give each unreached ability a forced setup.

## Engine correctness

Fix these before the next baseline, so one rerun covers them all. Each gets a test first.

1. **A bug pass for random choices and leaked hidden state.**
   - Every `rng()` in `campaign.ts` and `game.ts`, checked against the card text. A draw where the card says a player chooses is a bug.
   - Every field `clone()` copies, marked public, one seat's, or nobody's. `redeal` must redraw every field a seat can't see. Then a test: two campaigns that differ only in hidden state give the search the same picks.
   - The Flagship board's back. Its text isn't in `blightedreach.yml`.
   - Options nobody takes: Feudal Courts' token, Outrage Spreads' type, the Believer's Doctrine flip, the Admiral's Foundries alone, Command Chaos's enlist, Rivals declaring Edenguard and Blightkin, and card abilities never offered.
2. **The funnel fires chapter-end triggers twice while someone holds The Arbiter,** since `endChapter` runs twice. The F24 sheet works around it. Fire a trigger once per chapter.
3. **Missing rules.** The Judge's Chosen doesn't use the Judge's Flagship board. Two rulings agree the Chosen takes any action with the Judge's pieces, uses the Flagship's Upgrades, and moves the Flagship only by choice (R83.b–d in step 0). The Caretaker's grand scraps are mandatory, but the card says "may" (R75.a). A Green Vault that changes hands should leave its resources with the old holder as unfrozen Captives (R110.b). A shipless player places 3 gate ships in Intermission step D, by the FAQ on 20.1.1, not at the Flagship's setup (R33.b). Breaking Gates at setup resolves only step 3, so ships and Blight stay on the blocked gate out of play (R89.a). The engine moves them to the Twisted Passage. Galactic Bards always asks about seizing before declaring, but its FAQ lets the player pick either order. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. `RULINGS.md`'s "Not in the engine yet" lists the rest. `scripts/reach.ts` counted them on 2026-12-16 (`history/rulings.md`). Fix in order of reach: The Arbiter's chapter end (39% of campaigns), laws of a Fate nobody holds (33%), the Judge's Chosen (6%) and Golems in closed slots (3%). Three never came up in 1,500 campaigns.
4. **The Leaders & Lore pack's gaps.** The pack's 8 leaders and 14 lore are in, with a test each in `src/cards/<id>.test.ts`. The user ruled on its 7 open readings on 2026-12-17. `RULINGS.md` has each.
   - Empath's Vision rerolls only battle and Galactic Rifles dice. The campaign's other rolls ignore it: crisis rolls, Blight and the Planet Breaker. Give each roll a reroll window.
   - Force Beams and Survival Overrides move and destroy players' and Imperial ships, not Blight. Rule whether Blight count as ships for them.
   - The Shaper's Mythic types live in `game.mythic`. The board, `place()` in `describe.ts`, the learned features and Medium's `want()` still read `TYPE`. Read `planet()` there.
   - `WORTH` guesses 0 for the pack's 22 cards. Run `scripts/lore.ts` for them. Medium has no step for Guide, Martyr, Annex, Mythic or Charm. It takes them only at random.
5. **Campaigns stall.** With Hard in every seat, 5 of 2,000 campaigns at 3a15c40 threw `Error: stalled` from `Campaign.decision` (game.ts:1519). Their stacks ended in `eliminated` after `follow`, in `arrange` at `endChapter`, and in `chapter`. The seeds are in that run's chunks 4, 10, 45 and 100. Replay one and find the task that loops.

## The campaign: each Fate

The method: the funnel finds where an engine breaks, `differ.ts` finds where the search parts from `fated`, and a hand-written step goes in only if its A/B (4,000 campaigns a side) shows its holder's wins don't fall past the noise. A step that completes more and costs wins needs a trigger: find when the play pays, and take it only then. Run on `fated` first. Hard's hours come after.

1. **The A Fates' Act I.** This is the biggest gap. People complete them 24% to 62%.
   - The Admiral: be winning an ambition when an Edict comes. It leads one at only 32% of Edicts. `escalate`, `navy` and `patrol` are in `PLAYER`. It takes every Imperial battle offered, about 6 a campaign. Next: more chances to battle, such as leading aggression beside Blight. From the Void Chroniclers' guide: move fresh Imperial ships off stacks first, repair them, and switch to Escalation as First Regent.
   - The Magnate: with every seat proposing and answering by `guard4`, it completes 46%, but those steps cost Medium 40 times its time. Next: hold 3 resources going into each Summit it calls. From its guide: hoard toward the type nearest a majority, prefer Edicts when a Monopoly would come its way, and refuse consent for a monopolized type.
   - The Advocate: a Guild card it needs is in reach at 93% of its turns, and it holds one at 17%. Next: spend influence on them first, secure them from the Court and from under cards, and Recover them again.
   - The Believer: Teach needs an unattached Guild card of a city's planet type, there 16% of its influences. Next: Teach 4 times early. Set the Doctrine to the Ideal on the ambition it leads alone.
   - The Caretaker: take Golems early and hold them through chapter ends.
   - The Steward: the bots never pick it, since it ranks last on their list. People picked it 13% of the time on HRF, and one group in 21 of 31 campaigns, for Deal Makers. Next: the forced Steward run, then its place on the list.
   - The Founder: it ends Act I 6.3 of 15 spaces short, about 1 ambition won as an Outlaw. Next: more ambitions won as an Outlaw, each worth 3. At 2 players `leave` keeps it in the Empire, and it never completes.
   - `scripts/differ.ts` for the Believer, Caretaker and Admiral, whose departures from `spaces16` were each under 2% of decisions: run `sources.ts` with `spaces16+player` beside `player`, and compare.
2. **Kept A Fates' Act II.** People complete them 48% to 100%.
   - The Partisan: hold more Guild cards of an Outrage suit than each Rival. The grant took it from 7.4% to 68.4%. `riot` took a kept Partisan from 5.5% to 19.4%. Next: rerun the funnel with `riot`.
   - The Steward: fill the Imperial Trust. A resource of each type took it from 5.6% to 53.3%. Only Demands fill it, about 4 resources an Act. Enforcing at every Govern lost to `tribute`. Rivals who play to win cut it most: Hard Rivals took a forced Steward from 64% to 35% (people 42%). Next: a weight on the Fate-player's spaces (`spaces16x10`), so it blocks and trades wins for completion as people do.
   - The Admiral: Empire planets give it 17 of 30 spaces, about 6 a chapter where it needs 9. Blight Crises deal about as many hits to Imperial ships as Requisition adds. Next: spread with Imperial Officers' moves while it holds them, and time the spreading for the chapter's last turns.
   - The Magnate: 1.3 Monopolies at Act II's end, 1.3 resources short of the next with 2.5 slots empty. Its two sources hold about half its start spaces, so its sheet may miss a source. Next: the Void Chroniclers' plan as one turn (declare for Merchant League, secure the Council, hold 3 of a type at the Edict), and the type in raids and Summit asks.
3. **The B Fates, by grant size.**
   - The Pirate: steal and never spend from the Hoard. 5 resources on it took it from 2.5% to 87.7%.
   - The Planet Breaker: take the Fragments early. The Hammer from the first turn took it from 22% to 76.5%. It has 4.3 of 6 Fragments at Act II's end. Next: reach the far Fragments sooner, with Sycophants and the Flagship's moves. With the learned leaf, Hard prefers Power to the plan. Retry its planner after the `value` refit.
   - The Pathfinder: keep resources that pay for Clues where it's heading. Both grants took it from 29.9% to 91.2%. `lean` routes now. Keeping resources is untried.
   - The Peacekeeper: take Weapons from the start. Weapons on Arsenal Keepers took it from 14.4% to 53.4%. The `arms` draft completes 29.8% against 9.0% and costs 4 points of wins. Next: its trigger.
   - The Warden: claim a Fief every chapter. A Seat in every cluster with its city took it from 37.6% to 63.8%.
   - The Hegemon's Flagship goes where a Banner can stand: Loyal ships, no buildings, no Rival ships. `raze` may overshoot: check it under Hard.
4. **The C Fates.**
   - The Guardian: hold Material and Fuel planets. Ships on them took it from 20% to 32.9%. Rivals of the Guardian and the Naturalist should declare Edenguard or Blightkin when they can tie for first.
   - The Conspirator: with Rivals foiling on who led at placement (`recall`), a forced Medium Conspirator wins 66% to people's 39%. Bluffing raises it to 73.5% against Rivals who don't adapt. Next: a Conspirator and Rivals fitted to each other.
   - The Naturalist, the Gate Wraith and the Judge stay under 7% with every grant tried. Their sheets need sub-links first. The Judge should anoint the Rival closest behind a declared ambition's sole leader.
   - People's C completion (39% pooled) likely counts campaigns a C Fate ended, not seats (hypothesis, from the numbers alone).
   - Too many C Fates. Among bots, 94% of 4-player campaigns reach Act III with two or more C Fates, and a C Fate wins 70% of those. One group of people reached that in 13 of 31 ([r/Arcs](https://www.reddit.com/r/Arcs/s/NfPhrDBMho)). They help each other finish Act II to avoid it. Next: an Act II step for the leader that helps a Rival complete a B Fate when the table already has a C Fate coming. Measure the C Fates' wins and the leader's.

## The campaign: the guide

1. **Realism that needs no new data.**
   - What the rules reward: each Fate's progress by source, and which of its own cards no bot plays. The Magnate's Summits and the Admiral's Foundries are known ones.
   - What people wrote: each written guide's advice as a checklist, marked as what Hard does, avoids, or the engine can't do. Two Void Chroniclers guides are in hand (the Planet Breaker, the Conspirator).
   - Whether the bots agree with themselves: the pick list against each Fate's wins, Medium's ranks against Hard's, and `value`'s forecast against the result. Where two of our methods disagree, the guide claims neither.
2. **Write each Fate's section.** How to play it, its triggers in a player's words, and its five checks in a status table.
3. **Word the guide by what's checked.** A table near the top: each Fate, the bots' number and people's beside it, with "agrees", "differs" or "can't tell". Print each table's commit beside its date. The README's Hard-against-Medium tables ran before the new `value`, the Loyal Empaths fix and `raze`, and the pick advice before `raze`.
4. **The 2-player tables.** At 2 players the A Fates complete: Steward 29%, Advocate 32%, Caretaker 22%, Magnate 14%, Partisan 7%, Believer 5%, Admiral 0.3%, and the Founder never. People's numbers have no 2-player campaigns.
5. **Costly runs, once the steps above settle.**
   - Refit `value` on Hard's rows (35). On 2,160 Hard campaigns it gave the Conspirator 61% at Act III's start, and holders won 35%. Fit the baseline's rows with the `fated` rows, add features for Banners and a Rival's kept Fate, and settle it by held-out log loss, 960 campaigns of the new leaf against today's Hard, and the scorecard.
   - The Hard pass at 3 and 4 players (80). Add `offered` to `Row`, rerun the every-seat table at 2,000 campaigns, force each Fate held under 200 times, and run the scorecard.
   - Rerun `WORTH` (about 72, `picks.ts --n 80000` through `queue.sh`). At a table of Hard the Pathfinder and the Planet Breaker beat the Warden and the Blight Speaker, the reverse of Medium's list. Update rows that move past ±0.8, then A/B against Medium.
   - Completion worth (20). The fork gives a seat its objective without the board. Give `worth.ts` a `--field`, and run the A Fates pooled at 400 pairs with Hard in every seat.
   - Court card worths per Fate (40). It closes none of the gap, so it goes last.

### Claims that are the bots' alone

Until a step backs one, the guide says "among bots" beside it.

- **"Completing an A Fate is worth little."** Bots almost never complete one, and the forked test hands a seat its objective without the board.
- **"As the Founder at 2 players, stay in the Empire."** Among bots, leaving completed it 65% and cut wins from 78.1% to 67.5%.
- **The order of the A Fates.** They don't differ beyond noise for bots or people. The guide can drop the order.
- **"A Favor is worth 0.3 points", and the Magnate.** Bots don't negotiate.
- **The Planet Breaker, the Overlord and the Guardian.** Bots win with them by ignoring them. People won 7%, 13% and 13%.
- **The Survivalist.** It's last on the bots' C list. People won 30% with it, second among C Fates.
- **Conspiracies.** With a kept Hegemon at the table, Hard's Conspirator won 27%, and 43% without one. Quote both.

Two claims agree with people: the B list's bottom two (the Planet Breaker and the Pirate) and top three, and the Conspirator leading the C Fates.

## Bots' sophistication

On 2026-12-12 I rated the base game's Hard about 6 of 10 and the campaign bots about 4. The loop that works is `differ.ts`, then a hand-written step, then an A/B run. Learned gates add nothing at today's label noise, and denial is dead as a rung (`HISTORY.md`).

1. **Gates.** `scripts/gate.ts` forks a play on the same dice and fits LightGBM to the gains. For `leave` it rediscovered the hand trigger and didn't beat it. Open: Act II's `leave` gate, and labels quiet enough to say when a play pays in wins.
2. **Plans.** A group of steps that start and stop together, with a gate on the whole. No kind kept for the rest of the Act paid the Magnate or the Admiral. What they miss is which option within a kind, so a plan needs a proposer that names the targets.
3. **Playout judges.** For rare decisions with high stakes, play both choices out on 16 deals, as `judge` does for Summits. Next: score Summit trades by `value`, and tune `judge`'s guess of a person's answer.
4. **A Rival's Fate.** `value` sees only Rivals' fewest and mean spaces left. Add a Rival's-Fate feature with its refit.
5. **Expert iteration over the whole campaign** (rung 5, the target since 2026-12-12). Paused on today's features. Its first step is option descriptors: 89% of options leave all 39 of `value`'s features unchanged. Each option needs its own: the card's suit, number and pips, systems controlled before and after, ships beside the objective's sources, and `fated`'s rank. The later steps, and why AlphaZero proper isn't planned, are in `HISTORY.md` (Rung 5's steps and AlphaZero).

## Online play

1. **Time the bots where they run.** Log `Date.now()` around `replay` in `convex/games.ts`'s `bots`, per decision and per batch. Play one campaign against three Hard bots on production and read `convex logs`. The target: 95% of waits under 5 seconds. If Convex misses it, save each bot's pick as it's made.
2. **A bot that throws must not stall the table.** `bots` saves nothing if `replay` throws. Check production logs, then fall back to `fated`'s pick. `search.ts` swallows a playout's exception and scores it 0: count those over 20 campaigns.
3. **A screen reader pass.** The user asked on 2026-12-15. Play a turn with VoiceOver and fix what it can't reach or name: the map's systems and pieces, the hand, the Court, the boards' slots and the log. Announce others' picks as they show.
4. **Legibility.** Watch three recorded campaigns online and list each move that looks random. Medium moves ships out and back in 12.8% of its turns with moves. Every bot picks Fates by one list, so each table sees the same Fates. Then pick Fates in proportion to their edge.
5. **A measure of fun.** Count abandoned games and time per turn from Convex, beside wins.
6. **Levels.** The lobby seats two Hard bots by default, and Hard wins 2.9× a fair share against Medium in campaigns. Count finished online games by who won. If people rarely beat Hard, default to Medium and add a level between.
7. **Auto-zoom the map to the decision.** When a decision lights systems, fit them. When it lights none, fit the whole map.
8. **End-of-game analysis in campaigns,** after the `value` refit. Race Hard's options at each of a person's decisions on 64 redeals. Fate picks and Summit answers get the pick table's line. Hard's own campaigns should flag almost nothing.
9. **The review judges a plan by how Medium would finish it.** At /bison on 2026-12-13 it flagged Loyal Keepers and Secret Order, which the player used together to win 42 to 18. Measure whether Medium uses those two cards' abilities, then don't flag a cost whose better option skips a Court card the player then used.
10. **Sleeping Golems.** The search redeals their kinds, but option labels name a sleeping Golem, and the boards don't draw a held one.
11. **More decisions on the play area,** where they take effect, as moves, battles and Court cards are.
12. **The test pages log a hydration mismatch.** The server's and the browser's floats differ in the last digits on `/-/test/ships` and `/-/test/game`. Round the map's coordinates if it ever shows on a real table.

## Beyond the Reach

The kits are four zips, 190 MB, outside the repo. Their Dropbox links are in the Kickstarter's updates #2 to #13. Every PDF has a text layer that `pdftotext -raw` reads. Campaign Kit One's core cards and Fate tweaks are in behind `KIT=1`, off by default (`HISTORY.md`). Today's cards stay the default until the next kit that updates the Fates.

1. **Kit One's Fates.** Lower priority while the kit is off by default.
   - The kit Admiral never completes Act I. It ends 15.9 of 20 spaces short. Both placement sources need a Regent's starport, and bots build 0.05 a campaign. Next: spread Imperial ships over more clusters before ambitions score.
   - The kit Advocate completes 32% against 40% off, mostly from Guild Envoys Convene burying Guild cards. `shield` didn't help.
   - The kit Conspirator completes 59% against 63% off. Its funnel's links hold at the same rates, so the cause is unknown.
   - Hard with the kit: no run yet, no lobby option, and `redeal` unchecked against the kit's hidden state.
2. **Open conflicts.** The new Pirate setup has 5 Rumors, and the engine has 4. The Radical and the Boss share ids between the PDF and the TTS sheet. The Edenlord's box reads as Tycoon or Tyrant.
3. **Extract the cards** (medium). A script turns `pdftotext -raw` into YAML. Kit Three's `BC GUILD 01` ids collide with today's `BC` ids. No CDN has the images.
4. **Kit Three's base-game content,** each with a test per card: the alternate Court deck, 10 leaders drafted two to a player with the Family Heirlooms and "Search the Archives", 6 Reach Politics cards, and 4 Reach Features that change the map. Its Brainbox and Underworld Goons make a Mandate's copy worth more than its pivot, so bots must weigh both.
5. **5 players.** Medium's steps were tuned at 2 to 4. Hard's action model never trained on 5: action round 9 added 5-player data and lost. Campaigns stay at 2 to 4.
6. **Seven new Fates.** All seven cards carry placeholder text. Wait for the second campaign kit.
7. **Bots and online for the kits.** `WORTH` values and `fated` steps for new leaders, artifacts and Fates. `redeal` for Spies, Dance Partners and tucked cards. Refit the models. Lobby options, words, map tokens and card images.

## Later

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing".
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`).
- **"Arcs has few written guides."** Check it, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court beyond counts.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Fire Rifles tied or lost every way tried.
- **The Magnate's Call to Order.**
- **The BGG token** for the remaining Void Chroniclers guides ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). Wait 5 seconds between requests.
