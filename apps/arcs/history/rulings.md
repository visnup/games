# Rulings and engine fixes

## Rulings

- 2026-12-09: HRF's reading of a declared ambition nobody qualifies for (undeclared, Conspiracies stay facedown) against ours (declared and scored), on the same seeds, 20,000 `fated` campaigns with each Fate forced in one seat. Redeemer 12.7% complete and 23.4% wins under ours, 13.2% and 23.9% under HRF's. Guardian 10.8% and 25.9%, against 11.0% and 26.0%. Naturalist 0.5% and 22.2%, against 0.5% and 22.4%. Conspirator 62.6% and 64.5%, against 62.7% and 64.6%. The user kept ours.
- 2026-12-10, 40,000 `fated` campaigns against Medium on the same seeds: a Regent who needs a Loyal ship to battle with Imperial ships, against ours (Imperial ships alone may battle). `fated` won 1.791× instead of 1.807×. No Fate's wins or completion moved by more than about 2 points, for the test seat or the field.
- 2026-12-10, the Pacifist forced in one `fated` seat, 20,000 campaigns each: HRF's Spread Empathy (any resource spent in the Prelude while Empath is declared) against ours (each Psionic, as the card says). Completion went from 13.5% to 30.8%, and Medium's from 0.1% to 3.9%. Wins stayed at 67.7% and 68.0%.
- 2026-12-10: HRF scores Conspiracies as we do. A Conspiracy on an ambition nobody scored stays facedown and advances the Conspirator 1 at every chapter's end (`game-common.scala:2375`).
- 2026-12-10, 40,000 `fated` campaigns against Medium on the same seeds: a Regent who can't pay a Demand always becomes an Outlaw, against ours (the First Regent chooses). `fated` won 1.790× instead of 1.807×. Paired by campaign, that's -0.017 (±0.021), inside the noise.
- 2026-12-10, the Admiral forced in one `fated` seat, 20,000 campaigns each: Use Imperial Foundries replacing a damaged Loyal ship with a fresh Imperial ship, against ours (a damaged one). Every campaign ended the same. In 1,500 Admiral campaigns the Foundries were offered 8 times, and Medium never took them. A step that takes them whenever offered (`foundry` in `TRY`) took all 8, each a fresh ship. Among bots the case is too rare to matter.
- 2026-12-10, the Believer forced in one `fated` seat, 20,000 campaigns each: Act II advancing by first place's Power without the city bonus, against ours (with it). Of the 276 Believers kept into Act II, 14.1% completed it instead of 27.2%, and 72.8% won instead of 74.3%. Over all campaigns, wins stayed at 64.1% and 64.2%.
- 2026-12-10, the Caretaker forced in one seat, 20,000 campaigns each: Stone-Speakers taking one Golem from Rivals, against ours (every Golem). Medium never hushes: in 1,500 campaigns it turned down all 5,031 chances. With a step that hushes whenever it can (`fated+hush`), taking one Golem cut Act I completion from 28.8% to 22.7%, with wins at 59.0% and 58.5%. That step lost to plain `fated`, 1.672× to 1.777× a fair share.
- 2026-12-10, the same seat: a Golem raid costing 1 key, against ours (its slot's keys, 2 on the Hearth). Medium never raids a Golem (none of 3,019 chances). With a step that always does (`fated+snatch`), 1 key won 1.771× and ours 1.749× (±0.022). Completion stayed at about 20%. The step lost to plain `fated`'s 1.777×.
- 2026-12-10, the Warden forced in one `fated` seat, 20,000 campaigns each: a Seat counting for the Act II objective and the grand ambition when the Warden is its Lord (owns its city), against ours (controls its system). Of about 4,900 Wardens kept into Act II, 12.9% completed it instead of 7.3%, and 64.0% won instead of 63.1%. `fated` won 1.814× a fair share instead of 1.807× (±0.021).
- 2026-12-10, the Caretaker forced, 20,000 campaigns each: the Warrior Golem destroying every damaged ship in the system, against ours (sparing Imperial ships for a Regent, Rival Regents' ships beside them, and ships a law protects). Medium spends the Warrior but never smites (none of 1,413 chances in 1,500 campaigns). A step that always smites (`fated+smite`) tied `fated`: 1.782× against 1.777×, and 1.803× against 1.807× with any Fate. With it, the readings differed in 13 of 1,395 smites. The literal reading won 1.790× (±0.021).
- 2026-12-10: Act II setup waking only the Golems a player holds, against ours (all 4, those on the map too). Every campaign ended the same, 20,000 with the Caretaker forced and 40,000 with any Fate. In 1,500 Caretaker campaigns no Golem was on the map at Act II setup, so the case never arose.
- 2026-12-10, the Caretaker forced in one `fated` seat, 20,000 campaigns each: a spent or discarded Golem going in the Rival's leftmost empty slot, against ours (its spender picks the slot). Bots reached the slot choice 3,530 times in 1,500 campaigns. `fated` won 1.775× a fair share instead of 1.777× (±0.021). Act I completion stayed at 19.9%. Bots were offered a Golem discard (`shed`) 13,839 times in those 1,500 campaigns and never took one, so that reading is unreached.
- 2026-12-10: the cards settle three readings that sensitivity tests flagged. The Believer's Act II card says to count the city bonus. The Warden's card says "Lord" only in its Fief line, and HRF counts Seats by system control. Leder's card FAQ says Loyal Empaths' spends count for Spread Empathy, which rules out HRF's any-resource reading. The engine missed that FAQ case until 2026-12-10: it checked the resource in the slot, not what the player spent it as.

## Where fixes came from

I classified 142 engine fixes through 2026-12-16 by what found them (from commits and this file; a few are guesses):

| Source                            | Week of 11-30 | 12-07 | 12-14 | Total |
| --------------------------------- | ------------- | ----- | ----- | ----- |
| Rules audits                      | 0             | 0     | 84    | 84    |
| The user                          | 0             | 2     | 12    | 14    |
| A review of the campaign readings | 0             | 9     | 0     | 9     |
| FAQ tests                         | 6             | 3     | 0     | 9     |
| Tests from the text               | 0             | 5     | 3     | 8     |
| The HRF comparison                | 0             | 5     | 0     | 5     |
| Fuzz and crashes                  | 0             | 2     | 3     | 5     |
| A Fable review                    | 0             | 0     | 5     | 5     |
| The 12-10 setup audit             | 0             | 3     | 0     | 3     |
| Online play                       | 0             | 0     | 0     | 0     |

The audits found most of them. The second audit's 36 counts bullets, so it's low. From now on, each fix here names its source.

## Engine fixes

- 2026-12-26, an audit of Campaign Kit One (source: rules audits). Four agents read the kit's changed cards and its aid sheet against the engine. A judge ruled on 18 files of questions, and one question stayed open. About 25 fixes, about half of them wrong without the kit too, each with a test in `src/kit.test.ts`. The biggest:
  - Edicts ran in the wrong order, and all their conditions were read before the first resolved. Use Imperial Foundries (55) ran before Imperial Sponsor (5) and Judge Sets Agenda (15). A Regent the Demand made an Outlaw could still take Imperial Quorum's Action.
  - A Rival's log showed where the Pirate hid the Haven, which Rumors were True, and where the Portal was.
  - Galactic Rifles destroyed a Blight with 2 hits.
  - An Outlaw's gate didn't end a Catapult that brought Imperial ships.
  - Agents on Rumors didn't let their owners build there.
  - Rogue Admirals' attacking Imperial ships also defended.
  - `fated` in every seat before and after, 2,000 campaigns each: 0.973× a fair share and 0.956× with the kit off, 1.032× and 0.974× with it on (±0.063). That's inside the noise. These runs came before Guild Envoys' replacements moved to the buried card's spot.
  - One finding was wrong: that an Outlaw may keep Rogue Admirals. Only a Regent may.

- 2026-12-17, tests from the base rules. `scripts/tests.sh` also takes a rules section. One Sonnet call per section wrote tests for 19 sections of the base rules, battle, secure, the actions, ambitions, resources, Guild cards and the fine print: 113 tests in `src/rules/`. They found 1 engine bug: Feastbringer let the player pick among Rivals tied for the least Power, where rule 22.1.1 breaks the tie in turn order. 4 tests were wrong: 3 misused the API and 1 put Outrage on the defender. `src/meta.test.ts` fails for any Court card, Leader or Lore card without its own test file.

- 2026-12-16, tests from the card texts. `scripts/tests.sh` gave each base Court card, BC01–BC31, one Sonnet call with the card's text, the corpus and a guide to the test API. The calls wrote 96 tests in `src/cards/`. None found an engine bug. About one card in four needed its test fixed for misusing the API, and none for misreading a rule. The one gap the tests turned up: Galactic Bards always asks about seizing before declaring, but its FAQ allows either order.

- 2026-12-16, step 0 finished (source: rulings from the texts). `scripts/judge.sh` gives one judge the whole corpus in its prompt. It ruled on the 54 "In the engine" readings: 45 agreed, 5 differed and 4 were open. It reruled the 15 questions open from the morning, and none stayed open, with 6 differing. Of 12 checked test-first, 6 were bugs, 4 were already right in the code, and 2 need new mechanics (`TODO.md`). The user ruled the remaining 3 open questions: a Flagship takes one Passage Storms hit as a whole, forcing a resource off Merchant League costs 1 Favor, and a Psionic spent as another type advances Spread Empathy. The engine already played all three.

- 2026-12-16, step 0's rulings from the texts (source: rulings from the texts). An agent turned the 119 readings nobody had confirmed into 228 neutral questions. One judge per batch ruled from `rules/corpus.md` alone. 161 agreed with the engine, 47 differed and 19 were open. A second judge, on Fable, ruled again on the 47: 37 fixes, 5 where the engine was right, 5 open. Of the 33 fixes in scope, 20 were bugs, 11 were already right in the code, and 2 need new mechanics (`TODO.md`). Each fix has a test from its ruling, written before reading the code. The biggest:
  - The Protector repaired the spender's ships and Rivals' all or none. It now repairs any ships the spender picks.
  - The Pirate Hoard, the Well and Arsenal Keepers took every resource they could hold. The holder now picks the card or a slot (`stow`).
  - Golems stayed Sleeping in Act II and III setup when nobody was the Caretaker.
  - Imperial Authority and Control Array taxes took a Captive where the taxer could have taxed anyway.
  - Feast Day let Incite Revolt and the Warrior Golem skip Rivals' ships in a Fief. It now blocks them.
  - A Banner the Empire destroyed went to the First Regent as a Trophy. It now returns to the Hegemon.
  - The Arbiter gave frozen resources from the Arsenal and the Green Vault.
  - New choices got `fated` steps that keep the old play: `stow` takes the card, `salve` repairs one's own ships, `unclue` takes the oldest Clue, and `eat` spares the Survivalist's Captives.

- 2026-12-15, the first rules audit. Four agents read every card against the engine, by card set, and three more fixed what they found: about 42 misreadings, each with a test. The biggest:
  - Banner and Bunker Trophies never counted for Warlord. `endChapter` cleared them before the ambitions scored.
  - Missing abilities: Banners of Hegemony's 2 Power a Banner Trophy and Blight destroying Banners, Lords Gain Power's influence or secure, and Passage Storms' When Drawn.
  - Wrong rules: Guild Envoys refilled a 2-player Court to 5. Guild Investigators needed first or second place. Just and Violent paid second place on a tie for first. Edenguard and Blightkin wins weren't ambition wins. Protect Against the Blight advanced for Crises that never happened. A card ransacked in a battle survived that battle's later Outrage. Guild Overseers never blocked Abduct or Incite Revolt.
  - Narrow counts: Transfer Lore offered only the L-numbered lore. The Pirate's, the Pacifist's, Empathy for All's, Shatter the Relics', Extortion's and the Weapon counts read only the board.
  - Choices the engine made: the Magnate's Monopoly scrap, Vow of Survival's kept Captives, Blight Panic's agent returns.
  - `RULINGS.md` lists the readings the fixes chose.
- 2026-12-15, the Peacekeeper's `arms` draft after the audit: in Act II it moves fresh ships toward the nearest Weapons planet it doesn't hold and that has no Imperial ships, and leaves a fresh ship on each it holds (`act.ts --fate F15 --act 2 --force`, 4,000 campaigns a side against `fated`). It completed 29.8% to `fated`'s 9.0%, and won 27.4% to 31.7% (±1.0). It costs wins, so it waits for a trigger: when the move pays.
- 2026-12-15, the baselines rerun after the audit (`campaign.ts --test fated --field fated`, 5,000 campaigns each, kit off and on, against the same runs from that morning).
  - Overall: 1.002× a fair share before, 0.981× after (±0.040). Kit on: 1.011× and 1.014×.
  - The Hegemon's wins fell in both runs while its completion held. Kit off, the test seat won 54.7% before and 41.0% after (about 960 holders each), and completed Act II 87% and 89%. The field's Hegemons fell from 49.4% to 39.0%. Kit on: 53.7% to 45.1%, and the field 49.5% to 36.8%. Hypothesis, untested: the audit's Banner fixes help the Hegemon's Rivals, through Blight destroying Banners and Warlord counting the Banner Trophies they take.
  - Everything else moved within the noise for its count of holders. Kit off, the Act I Advocate completed 35.0% before and 28.9% after (about 340 holders). The Act I Admiral won 32.0% and 18.4% (about 180), but held at 31.1% and 33.3% with the kit. The Gate Wraith completed 0.2% and 0.7%, and the Pirate 0% in both.
  - Funnels after the audit (1,500 campaigns each): the Admiral's Act II (F10) 80.0% complete, the Pathfinder's (F12) 27.9%, the Planet Breaker's (F14) 26.1%, the Founder's Act I (F4) 38.5%, the Advocate's Act II (F5) 69.9%, the Warden's (F16) 31.9%, the Peacekeeper's (F15) 11.0%, the Survivalist's Act III (F18) 13.7% and the Gate Wraith's (F22) 0.2%. The Warden's and the Peacekeeper's funnels before the audit gave 33.5% and 10.9% (2,000 campaigns).
- 2026-12-15 evening, the audit's leftovers, each with a test that failed first:
  - A completed final objective won whenever one of about 20 kinds of task ended (`auto()` ran `verdict()`). It now wins only at a chapter's end, after scoring (Final Objective: Outright Victory).
  - Skirmishers ([BC13](https://buriedgiant.visnup.com/arcs/c/ARCS-BC13)) counted Weapons with `holding()`, which misses the Trust, the Vault and Monopolies. It and Court Enforcers now share `weapons()`. The TODO had called BC13 Court Enforcers.
  - Rule by Fear Alone counted only the Overlord's slots. It now counts every resource the Overlord has (`owned()`), Monopolies included, as the FAQ says.
  - Live in the Garden and Blightkin skipped the Twisted Passage. The card makes it a gate, so a system.
  - Balance the Reach missed ties for first in Edenguard and Blightkin: their markers left the boxes before the ties were counted.
  - Not a bug: the Advocate's Prelude discards of Rogue Admirals, Arms and F1102. The discard objective is Act I's, and all five cards enter in Act II or III.
  - The Summit fix moved nothing measurable. I ran `fated` in every seat for 5,000 campaigns at three commits: 1f542c6 (before the fix), 18fd6dd (the fix) and fd4e243 (its test). `fated` won 0.981×, 0.981× and 1.015× a fair share (±0.040). Every Fate held over 500 times stayed within 3 points of win rate across the three, the Admiral's Act I aside (24.1%, 27.0%, 28.3%, held 527 times). Runs: `dataset/runs/20261216-0*-fated-fated-<commit>`. Hard's search was never measured against the leak. The post-audit Hard pass covers it.
- 2026-12-16, the baselines after the second audit and the user's rulings, at 14a3925 (`campaign.ts --test fated --field fated`).
  - Every seat, 5,000 campaigns: 0.952× a fair share kit off and 0.976× kit on (±0.040). That's within the noise of the first audit's 0.981× and 1.014×.
  - Each A Fate forced, 4,000 campaigns (±0.045): the Steward 0.993×, the Founder 0.929×, the Magnate 1.141×, the Advocate 0.998×, the Caretaker 1.026×, the Partisan 1.005×, the Admiral 0.865× and the Believer 1.071×. The Magnate and the Admiral sit 3 standard errors from fair.
  - Hard (`search16`) in every seat, 2,000 campaigns: 1.004× (±0.063).
  - Among bots, the Conspirator still won 63.7% of the campaigns it was held in (848), the Warden's Act III 49.9% and the Hegemon's Act III 40.8%.
- 2026-12-16, the held-out check of the ruling prompt (`rules/prompt.md`). Each of 18 questions ran on Opus and on Fable, on a corpus with its answer removed (`corpus.ts --without`).
  - Nine had an official answer. Both models got eight right. Both got the 7.7.4 question wrong in the same way: without the 7.7.4 FAQ, they read the multiple-cities FAQ on 7.7.1 as letting a later Outrage discard a ransacked card. That's the first audit's mistake. Both called it "the FAQ decides it".
  - Nine were the user's rulings. Both models matched six. Both disagreed with three: Regents may add any number of Imperial ships to an attack (the Rogue Admirals FAQ), Fire Rifles isn't a Battle for "Copy to battle" triggers (the rules FAQ on 5.2.2 and the Galactic Rifles FAQ), and the player taking their turn orders Outrage Spreads' Outrages (22.1.2).
  - Opus and Fable gave the same ruling on all 18. Their agreement never flagged the wrong answer, so a second run of the same prompt adds little.
- 2026-12-16, the reach count (`scripts/reach.ts`, `fated` in every seat, 1,500 campaigns at 2 to 4 players). Of the missing rules it watches, these came up:
  - Someone held The Arbiter at a chapter's end in 39.3% of campaigns.
  - A law of a Fate nobody holds stayed at a chapter's end in 32.5%.
  - Edenguard or Blightkin was declared in 7.6%. The Judge with one declared at an Act III chapter's end: 2.7%.
  - The Judge's Chosen acted with the Judge's Flagship in 6.3%.
  - A Golem sat in a closed slot in 3.0%.
  - The Naturalist held the Twisted Passage with Blight at an Act III chapter's end in 0.5%.
  - Never: a kept Advocate discarding Rogue Admirals, Arms or F1102 for a Prelude, a completed Pirate in a Prelude with Hoard resources, and a Regent with Rogue Admirals at a battle.
  - `fated` never took 27 kinds of option it was offered. The most offered: petition (16,295 decisions), force (5,755), shed (4,723), swap (2,091), hush (1,871), exile (1,511), alt (1,509) and snatch (1,368).
- 2026-12-10: the Hegemon's Act II setup recorded 4 scrapped ships even when the supply and the Flagship's system held fewer, so a ship appeared from nowhere. A random campaign found it once the empty Guild discards changed the random path (seed 190). It now records the ships it scrapped.
- 2026-12-20, laws of a Fate nobody holds. The reach count listed them as a missing rule (32.5% of campaigns). A ruling (Opus) found the engine right: 21.6.2.1 keeps what's in play, and the booklet's cards are. A test guards it now. The TODO's Arbiter item was stale too: `scripts/funnel.ts` stopped counting chapter-end triggers twice on 2026-12-15 (153a6c7), and the engine scores the chapter once after The Arbiter's gifts.
- 2026-12-20, the Judge's Flagship and Golems past the open slots, from rulings (Opus). The Chosen moved the Judge's Flagship with the last of the Judge's fresh ships. Now the Chosen picks it or leaves it (F2404 FAQ). A Golem with no open slot stayed in a closed one. Now its holder discards a Golem to a Rival's empty slot or the Hearth, or moves it onto their own Hearth (9.2.1.1, F505). The Chosen's use of the Flagship's Upgrades and board is still missing.
- 2026-12-20, Sonnet against Opus as the judge, on the five questions behind the Judge's Flagship and Golem fixes. Both gave the same rulings. Sonnet left two side points open that Opus settled: whether the Chosen may Repair the Judge's ships, and whose supply a ship the Chosen builds at the Judge's Flagship comes from. The judge defaults to Sonnet now.
- 2026-12-22, the TODO's engine section checked against the code. Four items were done or moot.
  - Mythic types: 5bc0a00 fixed the board, `place()`, the learned features and Medium on 2026-12-20.
  - Empath's Vision outside battle: campaigns never deal Leaders, so no campaign roll can meet it.
  - Random choices: I read every `rng()` in `campaign.ts` and `game.ts`. Each is a die, a shuffle or a deal. None makes a choice a card gives a player.
  - Hidden state: the 2026-12-13 audit (`ceiling.md`) had covered the fields. I redealt 554 positions from 60 `fated` campaigns 40 times each. Rivals' hands, the Court and lore decks, the Portal, the Conspiracies and Sleeping Golems' kinds always varied for a seat that can't see them. A seat's own hand and Conspiracies never changed. No position had a Haven, which `campaign.test.ts` tests.
- 2026-12-24: a ruling found that the engine never let a broken planet break again, by Prepare or by Planet-Eater Loose. The texts allow both. I fixed both. The baselines predate the fix.
- 2026-12-24, an audit of lore cards that touch the same action, with six rulings (Sonnet). It found five bugs. The engine kept the tax limit by slot and the ship limit by system, so a piece that replaced another inherited its limit. A gate's taxed city could be taxed again after its starport was destroyed. The attacker didn't pick dice after Predictive Sensors unless the defender also had Railgun Arrays. The player couldn't pick the slot that pays for a Cloud City. Skirmishers after Empath's Vision offered the dice as they were before Vision's reroll. The rulings also confirmed that Nurture ignores Empath's Bond. Medium and Easy now pick dice by Medium's battle rule after Railgun Arrays or Predictive Sensors. Medium's games with Leaders & Lore take about 4% longer on one core: 1.78 ms, from 1.70 (4,000 games, twice each). The one live game they broke ended before the push. They also changed the replays of 8 finished games and an idle one, out of 453. I matched each old pick on the new engine by what it does, and added the attacker's original dice where the new engine asks for them. All 9 reached the same board. `games:migrate` rewrote them in production right after the deploy.
  - 3,000 campaigns with `fated` in every seat and the Planet Breaker forced in one, each replayed on the old rule. Completion barely moved, 21.3% to 21.4%. Wins fell from 20.7% to 20.0%: -0.8 points (±0.7). Medium prepared on a broken planet in 20.4% of them.
  - `forge` now prefers an unbroken planet. On the same campaigns it won 20.4%: -0.3 points (±0.5) against the old rule, and +0.5 (±0.5) against the old `forge`. That gain is inside the noise. Medium prepared on a broken planet in 11.4% of them.
- 2026-12-25, Campaign Kit One's three open readings, with four rulings (Sonnet). The engine matched all of them. Two new tests guard the Hegemon's grand ambition and Well of Empathy. The user ruled on the point the judge left open: an attacking Pacifist keeps their Trophies and gains no Psionic. The engine matched that too, and a third test guards it. The questions quote the kit's cards, since the corpus doesn't have them. `rules/prompt.md` now lets a judge rule on quoted words.
- 2026-12-25: Survival Overrides' Martyr could destroy a Flagship, its own or a Rival's. A Flagship "cannot be removed from the map" (20.2.1), so Martyr no longer offers it. The kit's random campaigns found it. Their test had passed without playing a campaign, since node skips a test run nested in another. It plays all 300 now.
- 2026-12-27, from a player's feedback: Blight Looms returned the Blight it destroyed to the supply. They become the securer's Trophies (15.1.1). I read the texts myself, with no judge. The baselines predate the fix.
- 2026-12-27, from reading every place the engine takes Blight off the map. Blight Society scrapped an agent only for hits. Blight Looms, Blight Panic, Harvest and Spawn now do it too. Mass Uprising's Crisis destroyed damaged Blight, and now it leaves Blight alone. I read the texts myself, with no judge. The baselines predate both fixes.
- 2026-12-27: a Summit proposal can have several actions from each side (17.2.2). A player had asked for it on 2026-12-24. Two bugs went with it. A swap into full slots made the receiver discard, though the swap had just emptied a slot. A shared Rumor and a Favor could both spend a player's last agent. 9 campaigns of `fated` (`campbench.ts --test fated --n 9`) had the same results before and after.
