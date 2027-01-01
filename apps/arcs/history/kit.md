# Campaign Kit One

- 2026-12-15, the first pass: `fated` in every seat, 5,000 campaigns with the kit off and 4,992 with it on (`KIT=1`, 8 errors), each Fate's seats pooled. Most Fates moved by less than the noise. These moved by more:

  | Fate        | Act | Complete, off | Complete, on | Wins, off | Wins, on |
  | ----------- | --- | ------------- | ------------ | --------- | -------- |
  | Admiral     | I   | 1.1%          | 0.0%         | 31.1%     | 27.0%    |
  | Founder     | I   | 28.8%         | 23.8%        | 30.4%     | 32.0%    |
  | Advocate    | I   | 35.0%         | 30.1%        | 34.2%     | 33.4%    |
  | Magnate     | I   | 40.5%         | 49.5%        | 35.8%     | 35.1%    |
  | Pathfinder  | II  | 35.7%         | 25.2%        | 20.0%     | 19.1%    |
  | Warden      | II  | 42.9%         | 50.3%        | 34.9%     | 36.5%    |
  | Warden      | III | 39.1%         | 44.3%        | 39.1%     | 44.3%    |
  | Conspirator | III | 62.6%         | 58.3%        | 63.2%     | 59.2%    |

  Each Fate held 500 to 3,700 seats a side, so a completion rate's noise is 1 to 2.5 points. The kit's Admiral has a new Act I objective, and `fated` never completed it. The Founder and the Warden have no kit tweaks, so the core rules moved them. `fated` never picks the Steward, the lowest in `WORTH`, so this pass doesn't measure its tweaks.

- The 8 errors: Free States Revolt offered gains forever while overflow returned them to the supply (6), and Poach asked about a Rival with nothing left to take (2). Revolt now gains at most the supply it started with, and Poach skips such a Rival. A rerun of the kit's 5,000 campaigns had no errors, and no Fate moved past the noise.
- The Pathfinder's funnel with the kit on: its triggers and links held, but it found the Portal on 1.67 spaces a campaign against 2.20 with the kit off. It took Influence 3.88 times a campaign against 5.15. The kit makes Uncover an Influence action, and the base card makes it a free Prelude action. The step `survey` leads or follows with an Influence pip when the Flagship sits where Uncover works. With `KIT=1`, `act.ts --force` at 4,000 campaigns a side moved Act II from 27.3% complete to 29.8%, and wins from 23.6% to 23.3% (±0.9). I adopted it.
- The Founder's and the Advocate's Act I funnels, kit off and on (3,000 campaigns each). The Founder was an Outlaw at 52% of its chances with the kit on, against 73% off. Under the kit a Regent becomes an Outlaw only by declaring an ambition, and `leave` takes that offer only in chapter 1. `leave2` also leaves in chapter 2. With `KIT=1` against `fated`, at 8,000 campaigns a side, it moved Act I from 20.7% complete to 35.7%, and wins from 35.9% to 34.9% (±1.1). I adopted it. A step that leads to declare in chapter 1, so the Founder can leave, changed nothing (21.2%, 36.0%). I dropped it. The Advocate's losses spread over its links: a Guild card was attached under a Court card at 29% of its chances, against 35% off.
- The Conspirator's Act III funnel, kit off and on (about 1,500 campaigns each): 62.9% complete against 58.9%. Every link held at the same rate, so no step suggests itself.
- A kit pass with `survey` and `leave2` (`fated` in every seat, 5,000 campaigns): the Founder's Act I went from 23.9% complete to 35.2%, wins 31.8% to 31.7%. The Pathfinder's Act II went from 25.3% to 29.0%, wins 19.4% to 18.4%. The Founder now completes more often than with the kit off (28.8%).
- Under the kit, Guild Envoys Convene buries unagented Guild cards at every Council, and `recover2` attaches the Advocate's recovered cards under Guild cards first. Dropping `recover2` with `KIT=1` against `fated` (8,000 campaigns a side) moved the Advocate's Act I from 32.0% complete to 27.8%, with wins at 37.2% both ways. So `recover2` still pays under the kit. The burying does explain most of the Advocate's kit loss: with it turned off in a scratch edit, the Advocate's funnel completed 37.4%, against 32.6% with it and 40.0% with the kit off (3,000 campaigns each).
- `shield`: the kit Advocate influences an unagented Guild card with a card attached, so Guild Envoys can't bury it. With `KIT=1` against `fated` (8,000 campaigns a side): 32.0% complete to 31.9%, wins 37.2% to 37.3%. I dropped it.
- 2026-12-15, the changed Fates `fated` never picks or moved without a cause. The Steward dealt to one seat (`campaign.ts --fate F1`, 8,000 campaigns a side): Act I 25.2% complete off and 75.1% on, wins 35.2% and 35.5%. Act II 8.0% and 15.4%. The Warden's Act II funnel: 33.5% and 37.1%, with every link at the same rate. The Peacekeeper's: 10.9% and 11.0%. The Peacekeeper's kit funnel ran after the Outlaws' Ransack of the Council went in.
- 2026-12-15, the kept Steward's Act II: its Imperial Trust fills only through Demands, about 4 resources an Act, and nothing drains it before the Act's end. `tribute` sets Escalation when it isn't the policy, which collects no Demand that time. Enforcing whatever the policy (`tribute2`, in place of `tribute`): 8.2% complete to 6.9%, wins 30.1% to 30.6% (`act.ts --kept`, 3,000 campaigns a side). I dropped it.
- 2026-12-15, the kept Partisan's Act II: it was offered Partisan Seizing's Outrage 10.6 times an Act and never took it. People's Hero held at 30% of its chances. Provoking Outrage discards Guild cards of that type, so `riot` seizes with Outrage only of a type it holds no resource or Guild card of, where Rivals hold the fewest Guild cards. `act.ts --kept`, 3,000 campaigns a side: 5.5% complete to 19.4%, wins 35.6% to 36.4%. I adopted it.
- 2026-12-25, the lobby option: `kit` moved from a constant in `campaign.ts` to a field on each `Campaign`. The same 12 campaigns finished with the same hash as before, with the kit on and off, and at the same speed. `version.ts`'s hashes of today's games and bots didn't change, so no saved game replays differently.
- 2026-12-25, Hard with the kit (`KIT=1`, `campaign.ts --test search16`, 480 campaigns against `medium`): it won 2.729× a fair share (±0.101). No campaign threw, and no playout did. The recorded figure without the kit is 2.531× (±0.116), from 480 campaigns on 2026-12-09, before later changes to the bots. So the lobby offers Hard with the kit, though its `value` model has never seen the kit.
- 2026-12-25, card images: the 36 changed cards come from the kit's Tabletop Simulator sheets, at the size of Buried Giant's CDN. The user chose to host them (`public/kit/`, 3.6 MB).
- 2026-12-26, a Fable review before the kit went live. With the kit off, 180 random-pick games and 76 of Medium's matched `main` pick for pick. With it on, 96 campaigns matched `main`'s `KIT=1`. It found prompts that used another card's words, a running game that never named the kit, and "Give undefined" when the Arbiter gave from the Well of Empathy or the Pirate Hoard. All are fixed.
- 2026-12-26, two bugs in the new leaders and artifacts, both live for a few hours.
  - The Shaper holding Jade Box could place one of its resources with Mythic. The engine took Jade Box's resources for a Cartel's, and took one from the supply. An empty supply went to -1. Highborn's "gain any number of resources" then never ran out, and a bot gained forever: 2 of about 12,500 Hard games stalled. "These resources cannot be removed", so Mythic no longer offers them. 45,000 games since had no negative supply and no stall.
  - Gathering an action card at setup changed the game a clone came from. Only a review of that pick could be wrong.
- 2026-12-26, the six Politics cards. 10 rulings settled how they read, and none needed the user. 22,000 random and mostly-Medium games at 2 to 5 players, with either Court deck and either Leaders & Lore, kept every agent, resource and Court card accounted for. The only cards missing were the ones the Monolith scraps. `bench.ts`'s hashes of games without a card didn't change.
  - Medium's rules, one player with the rule against a table without it, at 4, 3 and 2 players (10,000 to 40,000 games each, ±0.3 to 0.4):

    | Card      | Rule                                                         | 4    | 3    | 2    |
    | --------- | ------------------------------------------------------------ | ---- | ---- | ---- |
    | Bloody    | Trophies only while Warlord is declared and Tyrant isn't     | +2.4 | +3.1 | +3.2 |
    | Bloody    | Always Captives                                              | +2.0 |      | +2.5 |
    | Bloody    | Always Trophies                                              | -2.4 |      | -5.1 |
    | Corrupt   | Secure with a resource, but not a declared Relic or Psionic  | +0.7 |      | +1.5 |
    | Pragmatic | Never take the other card                                    | -0.6 |      | -1.8 |
    | Conniving | Shift to take the lead on a card                             | +0.8 | -0.7 | -0.9 |
    | Cordial   | Give a resource whose ambition isn't declared to keep agents | +0.1 | +0.1 | +0.6 |

    Medium has the first and the fourth. It takes Pragmatic's other card when that is worth more. I dropped the last two.

  - Online Hard won all 215 games at 3 players against two Mediums, 33 to 40 with each card. The same script gave 33 of 34 in the base game.
- 2026-12-26, three Reach Features: the Current, the Psionic Storm and Lost Vaults. 11 rulings settled how they read, and none needed the user. About 36,000 random and mostly-Medium games at 2 to 5 players, some with Politics, either Court deck and either Leaders & Lore, kept every ship accounted for. No supply went negative, and no Vault or artifact appeared from nowhere. The first run found two crashes: cleanup ran the Storm's rule in a Lost Vaults game, and an attacker's ship that a Vault's defense destroyed had no Trophies box to go to. `bench.ts`'s hashes of games without a Feature didn't change.
  - Medium's rules for Lost Vaults, one player with the rule against a table without it, about 28,000 games each at 4 players (±0.3):

    | Rule                                                                  | 4    |
    | --------------------------------------------------------------------- | ---- |
    | Never battle the Vaults alone                                         | +3.9 |
    | Battle them only while Warlord is declared                            | +2.1 |
    | Unearth before building a city                                        | +2.4 |
    | Unearth only when Outrage would cost nothing                          | +2.0 |
    | Never battle them, and Unearth                                        | +7.6 |
    | Never battle them, Unearth, and expect no Captive from taxing a Vault | +8.2 |

    Medium plays the last one. Without its tax rule, the pair gains 6.2 points at 3 players and 8.8 at 2.

  - The online Hard won 81 of 85 games against Mediums: 20 of 21 with the Current and 22 of 22 with the Storm at 3 players, and 17 of 17, 16 of 17 and 6 of 8 with Lost Vaults at 2, 3 and 4. Its search never changed the live game over 3,326 picks.
- 2026-12-26, the four Fated Leaders. 18 rulings settled how they read, and two went to the user. 8,000 random and mostly-Medium games at 2 to 5 players, with every mix of Court deck, Politics card, and map feature, kept every resource and action card accounted for. `bench.ts`'s hashes of games without them didn't change.
  - Medium's rules, on paired deals with that leader in play, at 4, 3, and 2 players (1,500 to 4,900 games each, ±0.6 to 3):

    | Leader       | Rule                                                      | 4    | 3    | 2    |
    | ------------ | --------------------------------------------------------- | ---- | ---- | ---- |
    | Firebrand    | Seize for an Outrage that costs nothing, over never       | +2.9 | +4.2 | +3.9 |
    | Firebrand    | Place the Seizing card that would cost us least           | -0.4 | -0.4 | +0.1 |
    | Lightbringer | Start the Doctrine on Wisdom, over Zeal                   | -2.5 | -3.2 | -1.4 |
    | Lightbringer | Copy with Faithful cards last                             | +0.5 | -0.3 | +0.6 |
    | Lightbringer | Pivot with the lowest Faithful card where Medium Copies   | -0.6 | -0.8 | +0.1 |
    | Edenlord     | All Material and Fuel into Captives, over only for Tyrant | +1.5 | +0.8 | +1.4 |
    | Profiteer    | Use Calculating (1,265 games at 4)                        | -0.2 |      |      |

    Medium has the first and the sixth, and starts on Zeal. I dropped the rest.

  - The first row adds two paired results: that rule and never seizing, each against seizing only with a card in hand that declares.
  - What each is worth to Hard, in points, at 5, 4, 3, and 2 players (40,000 games each, ±1 to 1.8): the Lightbringer +1.4, +0.6, +1.7, and +3.2. The Edenlord +1.4, +2.5, +2.6, and -1.6. The Firebrand -1.9, -3.7, -3.6, and +0.4. The Profiteer -3.2, -5.6, -4.8, and -2.4.
- 2026-12-26, the Void, the last of Kit Three's base-game content. 30 rulings settled how it reads, and two went to the user. The engine plays it as one more system, as a campaign plays the Twisted Passage. 20,786 random and mostly-Medium games at 2 to 5 players kept every ship accounted for and nothing on a covered planet. `bench.ts`'s hashes of games without it didn't change.
  - Those games found a bug from the Fated Leaders: the log said "5 undefined" when a player revealed a Faithful card. I fixed it.
  - Medium's rules, one player with the change against Mediums, on paired deals (8,586 to 19,082 games each, ±0.2 to 0.4):

    | Rule                                         | 5    | 4    | 3    | 2    |
    | -------------------------------------------- | ---- | ---- | ---- | ---- |
    | Never tax the Void                           | -0.5 | -0.6 | -1.0 | -1.3 |
    | Move in to control it, as for a free slot    | +0.3 | 0.0  | -0.9 | -1.4 |
    | The same, as for a Rival's city              | +0.4 | -0.2 | -1.1 | -2.3 |
    | Build no city where the marker could go next | -0.2 | -0.4 | -0.7 | +0.2 |

    Medium taxes it by its usual rule and does none of the rest.

  - The online Hard won 94 of 96 games against Mediums: 42 of 42, 30 of 30, and 22 of 24 at 2, 3, and 4 players. Its search never changed the live game over 9,293 picks.
- 2026-12-26, the Boss: `fated` without its Summit steps (`SLOW`) in every seat, 4,800 campaigns with the new Fates dealt first. The Boss held Act II 1,543 times. It completed its objective 6 times, with 16.4 spaces of 20 left on average, and won 1.08× a fair share. The other B Fates completed 12% to 78%.
- 2026-12-26, the Spymaster: the same way, 3,600 campaigns. It held Act II 1,586 times. It completed its objective 142 times (9.0%), with 8.5 spaces of 18 left on average, and won 1.02× a fair share. With one Spy a Rival, before the user ruled for one a card, those were 4.3%, 9.8 spaces, and 0.99×. `fated` infiltrates whenever it can and picks nothing else for the objective. It never uses Comms Jamming.
- 2026-12-26, the Herald: the same way, 4,900 campaigns. It held Act III 2,427 times. It never completed its objective, with 10.5 spaces of 14 left on average, and won 1.08× a fair share. The older C Fates completed 0.1% to 65%.
- 2026-12-26: a bot thinking ahead changed the live campaign, because `Campaign.clone` shared the Herald's cards. The test page found it. `halls.test.ts` now plays on from clones and compares the saved boards.
- 2026-12-26, the Machine: the same way, 4,900 campaigns. It held Act III 2,100 times. It completed its objective in 36.0%, with 16.3 spaces of 30 left on average, and won 1.24× a fair share. `fated` Expands whenever it can. With both new C Fates dealt first, the Herald won 0.92×.
- 2026-12-26, the Socialite: the same way, 4,900 campaigns. It held Act II 1,427 times and completed its objective in 68.2%. It held Act III 893 times, fulfilled 3.7 of its 8 grand ambitions on average, and won 1.30× a fair share. Fast Medium stalled once: two players with only Event cards passed the initiative back and forth with Dance Caller. `fated` now gives it to a Rival who hasn't passed.
- 2026-12-26, the Councilor: the same way, 4,900 campaigns. It held Act I 3,705 times and completed its objective in 2.8%, with 7.5 of its 16 to 20 left on average. Those bots propose no deals, and Council Seat works only by deal. It held Act II 89 times and never completed it. Its random campaigns found two bugs the live game has too. Force Beams moved a player's ships and left their Flagship behind. A forced declaration with every ambition closed by Dominant Faith left the game with no choice to offer.
- 2026-12-27, the Radical: the same way, 4,900 campaigns. It held Act I 2,459 times and completed its objective in 12.6%, with 7.4 of its 18 to 22 left on average. It held Act II 280 times and completed it in 31.1%. It held Act III 81 times, fulfilled 3.6 of its 8 grand ambitions on average, and won 1.42× a fair share. `fated` Strikes where it expects a hit, and Rallies toward Rivals' ships in Act I and toward Free buildings in Act II. A test found that Stoke Discontent counted the next chapter's number.
- 2026-12-29, Medium's baseline with the kit off and on, 9816c16a (5,000 campaigns each, `fated` in every seat). The kit moved four Fates past 3 standard errors:
  - The Magnate completes Act I 66%, against 59% off.
  - The Warden completes Act II 45%, against 39%.
  - The Hegemon completes Act II 79%, against 82%.
  - The Conspirator completes Act III 60%, against 64%, and wins 1.86× a fair share, against 2.00×.
  - The Advocate's Act I no longer differs: 35% against 37%.
  - The tested seat won 0.979× a fair share off and 0.951× on (±0.04). Every seat plays the same bot, so that's chance: ten such runs together give 0.992× (±0.012).
- 2027-01-01, the baselines with the kit on, at 043bce46. Medium won 0.995× a fair share (±0.040, 5,000 campaigns, `dataset/runs/20270101-115817-fated-fated-kit`). Hard won 1.008× (±0.091, 1,000, `20270101-175735-search16-search16-kit`). It's Hard's first with the kit.
  - Hard, kit off to on: only the Warden moved past 3 standard errors. It completes Act II 54.9%, up from 44.0%.
  - Medium, kit off to on, past 3 standard errors. Up: the Founder 12.4% to 18.5%, the Magnate 58.0% to 68.1%, the Believer 2.8% to 5.0%, the Warden 43.3% to 49.5%, and the Judge 3.2% to 5.3%. Down: the Conspirator 66.9% to 59.0%, the Pathfinder in Act II 38.1% to 30.0%, the Hegemon 82.2% to 78.4%, and the Admiral 1.9% to 0. The Conspirator still wins 60.8% of its campaigns, the most of any Fate held over 20 times.
  - Medium against its kit run of 2026-12-29: the Founder rose from 6.2% to 18.5%, and the Warden from 45.2% to 49.5%. The Pacifist fell from 22.5% to 17.8%, and the Peacekeeper from 12.8% to 9.2%.
