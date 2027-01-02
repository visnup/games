# TODO

The plan and the known gaps. "Next" is in order. The other sections go by topic, and each list is in order. Finished work and its results go to `HISTORY.md`. Results a player would read go to the guides, `GUIDE-BASE.md` and `GUIDE-CAMPAIGN.md`.

Prune it whenever you touch it:

- Delete an item once it's done, in the same commit. Check first that `HISTORY.md` has its results. Add them if it doesn't.
- Delete the done part of an open item too. Keep its "Next" and what's still open.
- An open item keeps one current number that says why it's open. It points to `HISTORY.md` for the rest.
- Replace a stale number. Don't keep a trail of old ones.
- Delete a gap that has no follow-up.

## Next

The user set this order on 2026-12-28, and put the first item on top since.

1. **Fewer new bugs** (Rules, Finding bugs). We keep finding some every day. Look where people play: the base game and Leaders & Lore come before Act III's Fates. These are shares of people's picks in production's export of 2026-12-28. A game in the default setup counts half, and a game nobody started counts as 5 picks.
   - The order: first the base game and Leaders & Lore. Next, tied, Campaign Kit One and the Act I Fates (the user, 2026-12-28). Acts II and III come after those.
   - The base game has 35% and Leaders & Lore 28%.
   - Campaigns have 37%: about 23% in Act I, 8% in Act II and 6% in Act III. 73 of 128 campaigns stopped in Act I's first chapter.
   - Outside the default setup, 98% of started games had one person at the table. So a bug a bot sets off matters as much as one a person does.
2. **The bots.** Each batch of rules fixes makes the baselines stale. The order, reviewed on 2026-12-28:
   - The base game and Leaders & Lore need nothing now. Online, Medium and Hard are both a fair match for people (`history/online.md`). Medium's largest loss at 3 and 4 players is never seizing, and every simple rule for seizing has lost (2026-12-29, `history/medium.md`).
   - The Act I Fates. The Founder's `evict` paid. The Advocate and the Partisan are stopped: their next steps moved completion little or cost wins (2026-12-29, `history/ceiling.md`). The Steward completes as often as people. Stop a Fate after two steps that move completion under 3 points, or any that costs wins. The Magnate, the Believer and the Caretaker wait. Skip the Admiral.
   - Campaign Kit One's bots need nothing of their own. With the kit on, no Fate completes less for Hard past 3 standard errors. For Medium, the Conspirator completes 8 points less and still wins 61% of its campaigns (2027-01-01, `history/kit.md`).
   - Acts II and III come later.

Flagship totals and the map's auto-zoom are low priority.

## The engine redesign

It landed on 2026-12-31. What's left:

1. Win back the base game's speed. The redesign cost Medium about 15% and the online Hard about 12%, and the speed pass of 2027-01-01 won back only the campaign's (`history/speed.md`). Next: a campaign's `actions` ignores `any`, which costs its playouts about 2%.
2. Find why Medium got worse with two Fates. The Pacifist completes Act II 15.9% of the time, and the Guardian Act III 10.2%. Before the redesign they completed 22.4% and 14.2%. A rules bug could be the cause.

## Online play

People play live since the Reddit post on 2026-12-18.

- **The wide home page jumps** as your tables load: the box gets wider (the user, 2027-01-01). `wide` in `src/pages/index.tsx` guesses before they load.

### Coming back to a game

The user asked on 2026-12-23 for what makes a game over days easier or nicer. Seats change hands about 80 times in a 3-player Leaders & Lore game and 260 in a campaign. Almost all of those are card plays, so shorten each wait and each return.

- **Web push: "Your turn" and "Your game started".** The user called notifications important on 2026-12-23. They reach a closed page on desktop and Android. An iPhone or iPad needs the site on its Home Screen first. It takes a service worker, a signing key (VAPID), and each browser's subscription in Convex. Keep the subscriptions off `games` and out of `games:get`. [open-arcs](https://github.com/willhaywood/open-arcs) has it since 2026-12-28 (its `docs/17-multiplayer.md`, 7c). Borrow these:
  - A bell by your seat turns it on, and asks for permission then. In a tab on an iPhone, the bell shows the Home Screen steps.
  - It tells you whenever the game waits on you, including in someone else's battle.
  - It waits 20 seconds first, and sends nothing if you've acted or moved the mouse in the game by then.
  - The server posts only to the push services of Google, Mozilla, Apple, and Microsoft.
- **A Discord webhook for each table.** It posts when the turn moves to someone who's gone. Accept only `https://discord.com/api/webhooks/` URLs, turn mentions off, and never return the URL from a query. It needs no install on iOS. Browser push needs a home-screen install there.
- **After a game.** When one person starts the table's next game, everyone else's end screen and review go at once. And nothing links to a finished campaign once its table starts another game.
- **More for accounts.** Passkeys sign browsers in since 2026-12-29. Someone who loses their only passkey loses the account. Next: a second passkey, then deleting an account.
- **Clean games nobody wanted out of the statistics.** The user raised it on 2026-12-29: tables from before "Change game settings" that people started and left. We may just ignore them once they're old.
- Seats and turns are for the people at the table to sort out: the user ruled out seat locks, confirmations and timers on 2026-12-23. Give people easy ways to unblock a game.
- Later: an "End their turn" button for a gone person's turn, once someone asks for it (fd5cd365 had one), Summit answers given ahead of time, seats a friend fills after the start, notes, and chat.

### The board

- **A player's feedback, 2027-01-01:**
  - The decision box hides too much of the map. They suggest hiding it until the mouse is over it, making it wider and shorter, or letting people resize it. "Auto-hide decisions" in the map's options does the first since 2027-01-01. It has no browser test yet. Next: tell them about it, and see whether they want the rest.
  - When two or more players have ships in a system, the fleets sometimes swap sides as ships are damaged or repaired. Each fleet should keep its place.
  - They want the mouse wheel to zoom. It does when each notch scrolls by a multiple of 100 or 120 (`Canvas.tsx`). Theirs must not: a Mac mouse's notches are uneven, and so may be a scaled display's (a guess, untested). Any wheel zooms with Shift or Control. Next: ask for their browser and mouse, then tell their wheel from a trackpad, which should still pan.
- **Flagship totals.** Show what a Flagship board adds up to, in a small line like "2 attack dice · 1 ship left to build this turn". The dice are its fresh starports. The Ship Crane raises its ships a turn from 1 to 2 (`craned`).
- **Auto-zoom.** When a decision lights systems, fit them. When it lights none, fit the whole map.
- **The keyboard.** I audited it on 2026-12-31, in Chrome at 1500×900. The map, the decision box, and undo have keys since (`docs/online.md`). What's left:
  - Later: a key for each action, at the system under the mouse. B builds, R repairs, T taxes, M moves from there and then to there, and F opens a battle's dice. With one way to do it, the key does it. With several, it opens that system's options. The user liked these on 2026-12-31.
  - Let Tab reach the log's picks. Only a click opens one.
  - Show a card on focus. Its text and picture come only on hover or a tap.
  - The cards in your hand, a resource you can spend, and a Flagship's slots say they're buttons, but Tab skips them. The decision box offers the same picks.
- Review the Fates' custom components with the user: the Twisted Passage, Golems, the Hoard, Conspiracies and the rest each Fate adds to the board. The user asked on 2026-12-21. The map draws the Twisted Passage in its center hole (`Map.tsx`).
- Add the Flagships' screen prints. Each player color has its own design, and we have a photo of only the pink one. arcs_tts has none: its ships are plain tints, and its miniatures are 3D models.
- Maybe mark the card that led. Only the crown by a player's Power shows who led now. The user wants to see it running first (2026-12-26).
- More decisions on the play area, where they take effect, as moves, battles and Court cards are.
- Steal everything a raid takes in one choice. Each steal can bring an arrange decision, so the batch has to cover those too.
- **The log.** Let a player maximize the log and search it, maybe as two features. The log is the only record of what left play, like the event rolls and the scrapped Court cards.
- **A screen reader pass.** The user asked on 2026-12-15. Play a turn with VoiceOver and fix what it can't reach or name: the map's systems and pieces, the hand, the Court, the boards' slots and the log. Announce others' picks as they show.

### Campaigns online

- **A complete and playable online campaign.** The user asked on 2026-12-20. Re-audit the board against the campaign's rules and cards. Survey what a person at a physical table sees and does that the site doesn't show or offer. Next: play a whole campaign on the dev server, and fix whatever stops it or leaves a person unsure what to do. The missing rules below come first, in the user's order of 2026-12-25.
- **Summits with people.** Bots accepted 25 of 209 of people's proposals, in production on 2027-01-01 (`history/campaign.md`). People and bots haggle in one box since then. Next, in order:
  - Show on a trade's button how many of a piece you can pick, like "1/2". Pressing again picks another, and nothing says so. Say why the count stops early: a flipped agent needs one from the taker's supply.
  - Maybe let a Rival speak first. Their box opens only once the player whose turn it is says something to them.
  - Count Summits again once people have used it.
  - Bots that open with offers of their own, and a counter to a bot's proposal.
  - Offer the Magnate guide's trade by name: resources toward a Monopoly for Favors.
- **The limit of 3 trades a Summit** is ours. The rules have none (17.2). People reached it in 25 of the 130 Summits they proposed in. `next-engine` lifts it for people and keeps it for bots. Next: a second agent's review, then a freeze with the next batch.
- **Open offers in Summits.** Asked for by a campaign player on 2026-12-30 (`grand-nova-6gzn`). They want to know what a bot is likely to trade during a Summit. With people, they want to put up what they have and let someone name a price. Next: design both.
- **Take-backs** stop at the last hidden draw or another person's pick.
- **The campaign's setup.** 56% of campaigns stop before a card (42 of 75). Next: watch someone new do the Fate pick and the two settles.

### Study tools, like chess sites

The user raised their priority on 2026-12-23: clean them up, then get more people using them. The first release is out (`history/online.md`). Few people reach it: 46 of 406 games had finished by 2026-12-22, and 82 at most reached a chapter's end.

- **Watch the count.** The dashboard's Progress tab shows how many games had someone open a moment (Features, "saw a review"), from 2026-12-24. Read it at about 30 finished games.
- **Share a moment.** `/<table>/<n>?at=<pick>` opens the board there. Add the seat and the review's words.
- **Review a game so far.** Offer it from "Your tables" for a game nobody finished. `decisions()` handles an unfinished log. Only for games against bots.
- **A moment at each chapter's end.** One line on the "Chapter N scored" panel, only for a wide gap, worded as "worth a look".
- **Try it from here.** Fork a pick into a new game against bots. As it was, a fork is the seed and the log so far, but `games.start` takes no log. With hidden cards redealt, a saved game needs a new field: `redeal`'s state isn't a seed and picks.
- **A daily puzzle** on the home page: one position, one best play. It takes minutes, where a game takes an hour. Make them offline from bots' games with many more deals, since a wrong answer costs trust. An engine change can break a stored position, so remake them with each one.
- **End-of-game analysis in campaigns,** after the `value` refit. Race Hard's options at each of a person's decisions on 64 redeals. Fate picks and Summit answers get the pick table's line. Hard's own campaigns should flag almost nothing. The base game's review judges a plan by how Medium would finish it: at /bison on 2026-12-13 it flagged Loyal Keepers and Secret Order, which the player used together to win 42 to 18. Measure whether Medium uses those two cards' abilities, then don't flag a cost whose better option skips a Court card the player then used.
- Later: what Hard would pick at any pick, an all-seeing view beside a seat's own, an opening explorer of first leads and how often they won, and notes on picks.

### Growth

The user asked on 2026-12-21. Grow how many people come back and finish a game, then how many find the site. Bug hunts, and the guide and bot research, wait for it.

- **The return rate.** The Progress tab's retention triangle counts, by the day each browser first played, who played again on each later day. It's the number every step below moves. Games before 2026-12-21 can't count.
- **Cheap clarity.** A link to `GUIDE-BASE.md` and `GUIDE-CAMPAIGN.md` beside the rules links.
- **New players bounce.** Arcs takes dedicated time to play, so much of this is natural. `history/online.md` has where they stop (2026-12-22). Watch those first picks on replays, read `/-/dashboard`'s Feedback tab, then write the guide for new players.
- **Phones.** Phones lost more games early than desktops did, but 34 phone games can't settle it. Recount at about 90 phone games.
- **Recount multiplayer.** 0 of 72 tables with 2 people finished. A reopened tab used to join as a second person, so that number is suspect. Recount after a week of browser ids. Count games that ran past 12 hours too.
- **Tables strangers can join.** The user raised it on 2026-12-29. An "Open to anyone" setting in the lobby would list the table on the home page. Bots fill the empty seats, so a host never waits to start. Start with that, and add matchmaking only if open tables fill. About 4 people have a game going in the same afternoon hour, and 1 or 2 overnight (`history/online.md`). That's too few to match. To decide: what happens when a stranger leaves mid-game, whether someone can take over a bot's seat after the start, and which names strangers see. Keep reads down: the home page's list is one small query.
- **A tutorial for new players.** The user asked for it on 2026-12-30. It teaches with the game's own components: the map, the player boards, the cards, the dice, and the decision box. A test game's link already opens a set board at a chosen pick, so each lesson could be a set position with a few picks to make.
- **Ask Buried Giant.** The site shows their art and loads their card images from their CDN. More traffic means more exposure. Ask for their blessing before any push for new players. It's the user's call.
- **Post to Reddit and BGG again,** once a moment can be shared.

### How the bots feel to play

- **Levels.** Easy is in the lobby since 2026-12-24, for new players who want a gentler first game. Nobody has tested it on new players.
  - Watch how many people pick it, and how many of those finish.
  - Recount who wins online once about 30 more people have finished a game against Hard. On 2026-12-28, people playing alone won 6 of 24 against it (`history/online.md`). That's near a fair share, so a level between Medium and Hard can wait.
  - The default stays 3 seats, with two Medium bots. On 2026-12-21, solo people finished 9% of 227 games at 3 seats and 10% of 89 at 4. To test a default, deal new tables one or the other at random. Compare finish rates, and how often a person starts another game at the table. At about 30 solo games a day, telling 9% from 12% takes weeks.
- **Legibility.** Watch three recorded campaigns online and list each move that looks random. Medium still moves ships out and back in 4.0% of its turns with moves, with another action between (`history/medium.md`). Every bot picks Fates by one list, so each table sees the same Fates. Then pick Fates in proportion to their edge.
- **Spends with no effect.** The bots never make one. The Pacifist may want to: each Psionic spent while Empath is declared advances them.

### Watching the live site

- **A smoke test.** The user asked on 2026-12-25 to use `pnpm smoke` sparingly. Run it by hand, only after a push that changes how a game starts, saves or plays online. Decide later whether anything should run it on its own.
- **Errors alerting.** The Errors tab on `/-/dashboard` and `pnpm errors` list them, but nothing alerts us yet. Until then, run `pnpm errors` after each deploy. Nobody has tested the reports from a bot or from Next's server.
- **Rules changes under live games** (`docs/online.md`, Engines). A field of `Game` that keeps its name and changes its meaning would carry over wrong, and nothing catches it. The `fixed` flag on Leaders & Lore games can go, once none of them is unfinished with its starting resources still to place.
- **More on `/-/dashboard`.** Each needs data the page doesn't load yet.
  - Progress: the time each game takes to reach each chapter, and time per turn. It needs a timestamp each time `progress` changes. Also when people leave, by hour of day.
  - Bots: how often people use Replace and Take seat.
  - Devices: portrait against landscape, and how often people resize or rotate. That's a counter on `devices`.

## Rules

Each fix gets a test first, and goes out after `pnpm preflight`. Fix them in one batch, so one rerun of the baselines covers them all. The base game and Leaders & Lore have no open question, but audits still find bugs there.

### Missing rules

- Building a ship with none in supply (FAQ on 7.2.1). It places nothing. Only an Overseer who can still use Ruthless is offered it. We leave it out for everyone else on purpose: a pip for nothing helps nobody.
- Relic Fence with Growing Discontent out and no Relic in supply. A discarded Relic gains nothing, and the label doesn't say so.
- The order of two "when you declare an ambition" cards in a campaign, like Faithful Disciples and Merchant League (22.1.2). The engine fixes it (`follow`). No seat held two of them in 8,009 random Act I games.

The rest are in campaigns:

- A Summit proposal is between two players. The rules let you agree "with any players" at once (17.2.2), so three can trade in a circle. Bots propose one thing from each side. They judge a bigger proposal like any other.
- A shipless player places 3 gate ships in Intermission step D (FAQ on 20.1.1). The engine does it when their Flagship is placed, and `R33.a` pins that.

### Finding bugs

A Fable review on 2026-12-28 counted about 250 engine fixes since 2026-12-17. Agents reading code found about 70% of them. Only 30 to 35 were reachable in the base game or Leaders & Lore. So audits come first, in the order under Next.

- **Audit passes, in two lenses.** One lens is each choice the words give: "may", "up to", "any", "choose". The other is two effects that meet on one action. A test of one card alone misses both.
- **The number to watch** is how many bugs a pass finds, at about the same size each time. An area is quiet after two passes in a row under 3. The second pass on 2026-12-28 found 1 in the base game, 4 in Leaders & Lore, 1 in Act I and 4 in Campaign Kit One. Nearly all were rare, or only wording. The third pass found 1 in the base game, 2 in Leaders & Lore and 1 in the kit. Act I had 1. So the base game and Act I are quiet, and so are Leaders & Lore and the kit. Leaders & Lore's fourth pass found none. The kit's fifth and sixth found 2 each.
- **What a card blocks.** `src/blocks.ts` has the base game's and Leaders & Lore's blocks. The campaign's Laws, Fates and Kit One cards aren't in it, so the board doesn't say what they stop. Add them once people have used the base game's notes.
- **Notes the board still lacks.** Someone already seized this round. No ambition markers are left to declare with. Anything from The Lost Vaults.
- **A second agent reviews each engine change** before a freeze.

The steps below come after those passes. The review found that steps 2, 4 and 5 pay off mostly in Acts II and III.

1. **Rulings from the texts.** Run the `ruling` skill on each new reading, and before a fix changes a test's expected value. Each new fix in `history/rulings.md` names its source and adds to the table there.
   - Discord answers from the designers can go in `rules/github.yml` by hand, with their links. Rerun `scripts/github.ts` before each batch of rulings: it lists what's new.
2. **Every ability has a test.** About 400 to 450 abilities across the engine's 246 card ids. A test named `<id> <ability name>` quotes the ability's paragraph. A meta-test splits each card's text into abilities and fails for any without a named test, with an allow-list that only shrinks. It also fails when a quote no longer matches the card data. The base game and Leaders & Lore are done (`history/rulings.md`). The campaign is next. One judge writes specs per ability from the corpus, each FAQ answer on it included. `tests.sh` needs a campaign setup helper in `src/test.ts` and campaign examples first. Then each ability without a test, written from a ruling before the test runs against the engine.
3. **A guard on `stop`.** `src/stop.test.ts` lists 17 option kinds `fated` always stops on, beside `stop`, among them the Believer's Doctrine flip and Rivals declaring Edenguard and Blightkin. Feudal Courts' `court` was tried and didn't help. Shrink that list.
4. **Invariants under fuzz.** Random play leaves about 6% of `campaign.ts` unreached, most of it in Act II and Act III Fates. Give each of those abilities a forced setup. The count skips vaults, artifacts, Reach Politics and Reach Features.
5. **A second implementation.** Haunt Roll Fail's Arcs (`../../../haunt-roll-fail/haunt-roll-fail/arcs`, about 21,600 lines of Scala, a file per Fate) is evidence. It's not an authority: its Guardian start contradicts the printed card. HRF is retired (the user, 2026-12-31). Its code won't change after `d157b02` (2025-12-13), so don't check it for updates. Compare readings ability by ability, and send each difference through the `ruling` skill.
6. **How many remain: a pilot.** Capture–recapture on one card set at one commit, by different methods so they don't share blind spots: one reads text to code, one code to text, and the ability tests count as a third. Their overlap estimates the set's total (10 found by each, 5 by both, means about 20). The past audits can't serve: each ran after the last one's fixes.
7. **A knockout.** Turn each card off in `has()`, and require a test naming it to fail. That's 246 suite runs.

## The campaign guide and its bots

### The goals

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

### Before the next bot experiment

Every number below depends on these. Costs are rough core-hours. A campaign with Hard in every seat costs 118 core-seconds.

1. **Which standing numbers predate the sampling fix.** Before 2026-12-14, `act.ts` and `summits.ts` runs past 256 campaigns replayed the same campaigns (`history/campaign.md`, Sampling). List the numbers here and in the guides from those runs, and rerun the ones a decision rests on.
2. **Forced and every-seat numbers.** The forced bracket of 2026-12-13 (`history/ceiling.md`) put the Founder's completion at 21% and the Advocate's at 28%. That's near their every-seat numbers after the audit. The forced A Fates ran again on 2026-12-28 (`history/rulings.md`): the Caretaker and the Admiral on dda397f3, and the other six on 78c6fcf4, about 100 fixes earlier. Rerun those six, and say in `history/ceiling.md` which measure each claim uses.
3. **The scorecard and the ledger on every run.** `scripts/reality.ts` takes people's counts from HRF's pick rates (`PEOPLE`). On 2026-12-29, Medium and Hard in every seat each had 19 of 43 numbers past 2 standard errors. Chance alone gives about 2. `scripts/ledger.ts` runs after each new step. `fated` never holds the Admiral, the Pirate or the Survivalist, so they need forced runs.

### Each Fate

The method: the funnel finds where an engine breaks, `differ.ts` finds where the search parts from `fated`, and a hand-written step goes in only if its A/B (4,000 campaigns a side) shows its holder's wins don't fall past the noise. A step that completes more and costs wins needs a trigger: find when the play pays, and take it only then. Run on `fated` first. Hard's hours come after.

1. **The A Fates' Act I.** This is the biggest gap. People complete them 24% to 62%.
   - The Admiral: be winning an ambition when an Edict comes. It leads one at only 32% of Edicts. `escalate`, `navy` and `patrol` are in `PLAYER`. It takes every Imperial battle offered, about 6 a campaign. Leading aggression whenever it can (`vanguard`) lost. Next: more chances to battle, such as aggression beside Blight. From the Void Chroniclers' guide: move fresh Imperial ships off stacks first, repair them, and switch to Escalation as First Regent.
   - The Magnate: with every seat proposing and answering by `guard4`, it completed 46%. `guard4` came out: the user would rather Rivals help each other finish. Next: hold 3 resources going into each Summit it calls. From its guide: hoard toward the type nearest a majority, prefer Edicts when a Monopoly would come its way, and refuse consent for a monopolized type.
   - The Advocate: a Guild card it needs is in reach at 93% of its turns, and it holds one at 17%. Influencing and securing them first cost wins (2026-12-29, `history/ceiling.md`).
   - The Believer: Teach needs an unattached Guild card of a city's planet type, there 16% of its influences. `pulpit` and `harvest`, toward Teaching early, changed nothing. Next: set the Doctrine to the Ideal on the ambition it leads alone.
   - The Caretaker: it holds a Golem at 66% of its turns. `beacon` lost. Next: hold them through chapter ends.
   - The Steward: the bots never pick it, since it ranks last on their list. People picked it 13% of the time on HRF, and one group in 21 of 31 campaigns, for Deal Makers. The forced Steward run is in `GUIDE-CAMPAIGN.md` (2026-12-17). Next: its place on the list.
   - The Founder: with the same bot in every seat it completes Act I 20.9% at 3 and 4 players (2026-12-29, `history/ceiling.md`). People complete it 37%. Next: more ambitions won as an Outlaw, each worth 3. Declaring more often didn't help. At 2 players `leave` keeps it in the Empire, and it never completes.
   - `scripts/differ.ts` for the Believer, Caretaker and Admiral, whose departures from `spaces16` were each under 2% of decisions: run `sources.ts` with `spaces16` beside `fated`, and compare.
2. **Kept A Fates' Act II.** People complete them 48% to 100%.
   - The Partisan: hold more Guild cards of an Outrage suit than each Rival. The grant took it from 7.4% to 68.4%. `riot` took a kept Partisan from 5.5% to 19.4%. Next: rerun the funnel with `riot`.
   - The Steward: fill the Imperial Trust. A resource of each type took it from 5.6% to 53.3%. Only Demands fill it, about 4 resources an Act. Enforcing at every Govern lost to `tribute`. Rivals who play to win cut it most: Hard Rivals took a forced Steward from 64% to 35% (people 42%). Next: a weight on the Fate-player's spaces (`spaces16x10`), so it blocks and trades wins for completion as people do.
   - The Admiral: Empire planets give it 17 of 30 spaces, about 6 a chapter where it needs 9. Blight Crises deal about as many hits to Imperial ships as Requisition adds. It holds Imperial Officers at only 47% of chapter ends, and `muster` was dropped. Next: time the spreading for the chapter's last turns.
   - The Magnate: 1.3 Monopolies at Act II's end, 1.3 resources short of the next with 2.5 slots empty. Its two sources hold about half its start spaces, so its sheet may miss a source. The Void Chroniclers' plan as one turn (`merchant`) is in. Next: the type in raids and Summit asks.
3. **The B Fates, by grant size.**
   - The Pirate: steal and never spend from the Hoard. 5 resources on it took it from 2.5% to 87.7%. `maraud` and `prowl` took it to 29.9%.
   - The Planet Breaker: take the Fragments early. The Hammer from the first turn took it from 22% to 76.5%. It has 4.3 of 6 Fragments at Act II's end. Next: reach the far Fragments sooner, with Sycophants and the Flagship's moves. With the learned leaf, Hard prefers Power to the plan. Retry its planner after the `value` refit.
   - The Pathfinder: keep resources that pay for Clues where it's heading. Both grants took it from 29.9% to 91.2%. `lean` routes now. Gaining a type it holds none of (`variety`) moved nothing.
   - The Peacekeeper: take Weapons from the start. Weapons on Arsenal Keepers took it from 14.4% to 53.4%. The `arms` draft completes 29.8% against 9.0% and costs 4 points of wins. Next: its trigger.
   - The Warden: claim a Fief every chapter. A Seat in every cluster with its city took it from 37.6% to 63.8%.
   - The Hegemon's Flagship goes where a Banner can stand: Loyal ships, no buildings, no Rival ships. `raze` may overshoot: check it under Hard.
4. **The C Fates.**
   - The Guardian: hold Material and Fuel planets. Ships on them took it from 20% to 32.9%. Rivals of the Guardian and the Naturalist should declare Edenguard or Blightkin when they can tie for first.
   - The Conspirator: with Rivals foiling on who led at placement (`unmask`), a forced Medium Conspirator wins 66% to people's 39%. Bluffing raises it to 73.5% against Rivals who don't adapt. Next: a Conspirator and Rivals fitted to each other.
   - At summit-gh6 on 2026-12-23, a person led two Hard bots at the end of every Act. The bots battled them 3 times, all in the last hand. The person lost 71 Power to 24, to a Hard Conspirator. Next: measure how often Hard battles the Power leader. Then measure how often a Conspirator stacks Conspiracies on an ambition nobody declares, and whether its Rivals ever declare it to reveal them.
   - The Naturalist, the Gate Wraith and the Judge stay under 7% with every grant tried. Their sheets need sub-links first. The Judge should anoint the Rival closest behind a declared ambition's sole leader.
   - People's C completion (39% pooled) likely counts campaigns a C Fate ended, not seats (hypothesis, from the numbers alone).
   - Too many C Fates. Among bots, 94% of 4-player campaigns reach Act III with two or more C Fates, and a C Fate wins 70% of those. One group of people reached that in 13 of 31 ([r/Arcs](https://www.reddit.com/r/Arcs/s/NfPhrDBMho)). They help each other finish Act II to avoid it. Next: an Act II step for the leader that helps a Rival complete a B Fate when the table already has a C Fate coming. Measure the C Fates' wins and the leader's.

### The guide

1. **Realism that needs no new data.**
   - What the rules reward: each Fate's progress by source, and which of its own cards no bot plays. The Magnate's Summits and the Admiral's Foundries are known ones.
   - What people wrote: each written guide's advice as a checklist, marked as what Hard does, avoids, or the engine can't do. Two Void Chroniclers guides are in hand (the Planet Breaker, the Conspirator).
   - Whether the bots agree with themselves: the pick list against each Fate's wins, Medium's ranks against Hard's, and `value`'s forecast against the result. Where two of our methods disagree, the guide claims neither.
2. **Write each Fate's section.** How to play it, its triggers in a player's words, and its five checks in a status table.
3. **Word the guide by what's checked.** A table near the top: each Fate, the bots' number and people's beside it, with "agrees", "differs" or "can't tell". Print each table's commit beside its date. The guides' Hard-against-Medium tables ran before the new `value`, the Loyal Empaths fix and `raze`, and the pick advice before `raze`.
4. **The 2-player tables.** At 2 players the A Fates complete: Steward 29%, Advocate 32%, Caretaker 22%, Magnate 14%, Partisan 7%, Believer 5%, Admiral 0.3%, and the Founder never. People's numbers have no 2-player campaigns.
5. **Costly runs, once the steps above settle.**
   - Refit `value` on Hard's rows (35). On 2,160 Hard campaigns it gave the Conspirator 61% at Act III's start, and holders won 35%. Fit the baseline's rows with the `fated` rows, add features for Banners and a Rival's kept Fate, and settle it by held-out log loss, 960 campaigns of the new leaf against today's Hard, and the scorecard.
   - The Hard pass at 3 and 4 players (80). Add `offered` to `Row`, rerun the every-seat table at 2,000 campaigns, force each Fate held under 200 times, and run the scorecard.
   - Rerun `WORTH` (about 72, `picks.ts --n 80000` through `queue.sh`). At a table of Hard the Pathfinder and the Planet Breaker beat the Warden and the Blight Speaker, the reverse of Medium's list. Update rows that move past ±0.8, then A/B against Medium.
   - Completion worth (20). The fork gives a seat its objective without the board. Give `worth.ts` a `--field`, and run the A Fates pooled at 400 pairs with Hard in every seat.
   - Court card worths per Fate (40). It closes none of the gap, so it goes last.

#### Claims that are the bots' alone

Until a step backs one, the guide says "among bots" beside it.

- **"Completing an A Fate is worth little."** Bots almost never complete one, and the forked test hands a seat its objective without the board.
- **"As the Founder at 2 players, stay in the Empire."** Among bots, leaving completed it 65% and cut wins from 78.1% to 67.5%.
- **The order of the A Fates.** They don't differ beyond noise for bots or people. The guide can drop the order.
- **"A Favor is worth 0.3 points", and the Magnate.** Bots don't negotiate.
- **The Planet Breaker, the Overlord and the Guardian.** Bots win with them by ignoring them. People won 7%, 13% and 13%.
- **The Survivalist.** It's last on the bots' C list. People won 30% with it, second among C Fates.
- **Conspiracies.** With a kept Hegemon at the table, Hard's Conspirator won 27%, and 43% without one. Quote both.

Two claims agree with people: the B list's bottom two (the Planet Breaker and the Pirate) and top three, and the Conspirator leading the C Fates.

### Bots' sophistication

On 2026-12-12 I rated the base game's Hard about 6 of 10 and the campaign bots about 4. The loop that works is `differ.ts`, then a hand-written step, then an A/B run. Learned gates add nothing at today's label noise (`history/ceiling.md`). Denial is dead as a rung (`history/campaign.md`, Denial).

The bots never weigh a battle with 0 dice. Hard's models never trained on one.

- **A person's rules for battle hits.** Haddorff's [Battle dice bot](https://discord.com/channels/476234833572397056/1244308522158526474) on the Woodland Warriors Discord (May 2024) also says how to assign hits and what to reroll, with leaders, lore, and the campaign. Its rules for picking dice didn't help Medium (2026-12-31, `history/medium.md`). Next: try its hit and reroll rules.

1. **Gates.** `scripts/gate.ts` forks a play on the same dice and fits LightGBM to the gains. For `leave` it rediscovered the hand trigger and didn't beat it. Open: Act II's `leave` gate, and labels quiet enough to say when a play pays in wins.
2. **Plans.** A group of steps that start and stop together, with a gate on the whole. No kind kept for the rest of the Act paid the Magnate or the Admiral. What they miss is which option within a kind, so a plan needs a proposer that names the targets.
3. **Playout judges.** For rare decisions with high stakes, play both choices out on 16 deals, as `judge` does for Summits. Next: score Summit trades by `value`, and tune `judge`'s guess of a person's answer.
4. **A Rival's Fate.** `value` sees only Rivals' fewest and mean spaces left. Add a Rival's-Fate feature with its refit.
5. **Expert iteration over the whole campaign** (rung 5, the target since 2026-12-12). Paused on today's features. Its first step is option descriptors: 89% of options leave all 39 of `value`'s features unchanged. Each option needs its own: the card's suit, number and pips, systems controlled before and after, ships beside the objective's sources, and `fated`'s rank. The later steps, and why AlphaZero proper isn't planned, are in `history/campaign.md` (Rung 5's steps and AlphaZero).

## Beyond the Reach

The kits are four zips, 190 MB, outside the repo. Their Dropbox links are in the Kickstarter's updates #2 to #13. Every PDF has a text layer that `pdftotext -raw` reads. Campaign Kit One's core cards and Fate tweaks are in, and the lobby offers them on a campaign, off by default (`history/kit.md`). Today's cards stay the default until the next kit that updates the Fates.

1. **Kit One.**
   - The kit Admiral never completes Act I. It ends 15.9 of 20 spaces short. Both placement sources need a Regent's starport, and bots build 0.05 a campaign. Next: spread Imperial ships over more clusters before ambitions score.
   - The kit Conspirator completes 60% against 64% off, and wins less. Its funnel's links hold at the same rates, so the cause is unknown.
2. **The lobby's names.** Options follow the boxes Buried Giant sells (the user, 2026-12-26). "Campaign Kit One" and "Kit Three" are only names of downloads.
   - A single game's menus use the publisher's names: Scavengers & Scouts for the Court deck, and Fated Leaders for Leaders & Lore. The Politics menu lists Random and each card by name. The "Reach Feature" menu does the same.
   - A campaign's "Campaign Kit One" becomes "2026 Campaign Update", if its cards are that box's. That match is our inference. The new Fates have a "Beyond the Reach & Halls of Power" switch.
3. **5 players.** Medium's steps were tuned at 2 to 4. Hard's action model never trained on 5: action round 9 added 5-player data and lost. Campaigns stay at 2 to 4.
4. **Bots for the seven new Fates.** They have no `WORTH` values. Medium completes the Boss's Act II objective in 0.4% of its campaigns, and never the Herald's (`history/kit.md`). It completes the Councilor's Act I in about 3% without proposing deals, and nobody has measured it with them. It never uses Reach Congress. Next: `WORTH` values and `fated` steps, and `redeal` for Spies and Dance Partners.
5. **Bots for Lost Vaults & Fated Leaders.** Refit the models. They have never seen the Fated Leaders.
   - The Schemer loses 7 to 10 points in either bot's hands. Nobody has found a rule that helps.
   - Medium never uses Emperor's Writ or Glass Diadem, or the Profiteer's Calculating. The Profiteer loses 2 to 6 points in Hard's hands.
   - Medium never Shifts (Conniving Politics) and never gives a resource to keep its agents (Cordial Politics). Rules for both tied or lost.
   - Medium plays the Current and the Psionic Storm with no rule of its own. It doesn't move out of the Storm, or spend its Psionic before cleanup takes it.
   - Hard's judge never saw a game with Politics or a Reach Feature. Refit one judge on every option's games.

## Later

- **A sandbox for playing online.** The user raised it on 2026-12-30 as a big one for the future. People at a table move their own pieces around by hand. Pieces keep their places and their operations, but the engine enforces nothing and does nothing on its own. A table picks the mode before it starts, and a game can't switch.
  - A saved game could stay a seed and a list, with operations in place of picks: move a ship, draw a card, roll dice, take a resource. The engine has methods for many (`docs/engine.md`), but some set off card triggers. The engine redesign moves those into card records, which a sandbox could leave out.
  - Hidden hands can work as they do now: the page has every card and doesn't draw what you shouldn't see.
  - To decide: who may move shared things, like the Court, the decks, and the dice.
- **Bots that gang up.** The user asked on 2026-12-30 what 3 bots against a 4th would unlock.
  - First measure it in the base game. The online Hard's search scores a playout by its own seat's chance of winning (`chance`). A partner would score it by the partners' chances added up. Play 3 of them against 1 Hard, which wins 25% of the time in an even table. How far that falls says how much a table can do to one player.
  - Results so far, base game at 4 players, where an even share is 25% (2026-12-30). The scripts are `gang.ts` and `pack.ts` on the local branch `bots-gang-up`.
    - 3 Hards that add up their own chances leave 1 Hard with 5.2% of 96 games (±4.5). It averages 17 Power, and the best partner averages 33.
    - 3 Hards that only care that 1 Hard doesn't win leave it with 1 win in 96 games. It averages 8 Power, and the best of the 3 averages 32.
    - 3 Hards that each add their own chance to the leader's chance of losing leave 1 Hard at 26.0% of 96 games (±9.0), an even share. They turn on each other as much as on it. This doesn't say yet what leading costs.
    - 1 Medium has no room to fall: it wins 1 of 96 games against 3 selfish Hards, and 0 of 96 against 3 that add up their chances.
    - 3 Mediums can't do it by rule. With a truce among them, 1 Medium wins 27.1% of 4,000 games (±1.4), up from 24.5%. When they also go for it at every chance, it wins 28.5%. Hard without its search wins 53.2% and 51.1% of 2,000 (±2.2), up from 50.1%. The online Hard wins 95.3% of 128 games (±3.7) against 3 normal Mediums, 96.1% (±3.4) against the truce, and 90.6% (±5.2) when they go for it. That last drop is within the noise. Medium doesn't look ahead, so it can't tell which attacks hurt.
  - Next, measure what leading costs at a table that gangs up on the leader: how often the leader after each chapter goes on to win, there and among selfish Hards. That's nearer to how people play.
  - It could give a "You against the table" setting, a harder level with no stronger bot, teams of people and bots, and advice for the guide on not looking like the leader. The guide says the bots can't read when a table will gang up.
  - To decide: whether partners see each other's hands. Say so in the lobby, and never do it unasked. Leave these games out of the bots' usual win rates.
- **The order of what a declaration sets off.** Farseers and a leader's ability always come before the artifacts' and the second Court deck's (Upstart with Evergreen Vaults, for one), and Farseers before the Oracle's Prescient. Rule 22.1.2 lets the player pick. All of these are rare (the second records audit, 2026-12-31). `cards/order.ts` lists the orders the engine picks.
- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing".
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`).
- **"Arcs has few written guides."** Check it, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court beyond counts.
- **Leaders & Lore.** Feastbringer loses 12 to 20 points, and reordering Medium's steps doesn't help it. Rebel lost 7 to 16 before Medium learned to keep its fleet together on 2026-12-24. Measure it again. Fire Rifles tied or lost every way tried.
- **The Magnate's Call to Order.**
- **The BGG token** for the remaining Void Chroniclers guides ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). Wait 5 seconds between requests.
