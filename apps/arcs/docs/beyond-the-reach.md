# Beyond the Reach: what's released, and what the engine has

Checked on 2026-12-26 against the Kickstarter's 14 updates and the PDFs in `buriedgiantstudios/beyond-the-reach`. Everything here is a print-and-play still in development.

## Releases

| Kit                               | Released   | What it is                                                        | Here                                                                                                                                                                                                                                              |
| --------------------------------- | ---------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, Scavengers & Scouts            | 2026-04    | A second Court deck, 31 cards                                     | Kit Three's Court deck replaces it                                                                                                                                                                                                                |
| 2, Lost Vaults                    | 2026-04    | 10 artifacts, 8 edifices, a setup draft                           | Kit Three replaces it                                                                                                                                                                                                                             |
| 3, Fated Leaders                  | 2026-04    | 12 leaders and their support cards                                | Kit Three replaces it                                                                                                                                                                                                                             |
| 4, Fifth Player                   | 2026-04    | Mandates, 5 setup cards, ambition markers                         | In the engine, for games without a campaign                                                                                                                                                                                                       |
| Lost Vaults & Fated Leaders 2     | 2026-07    | Court deck, artifacts, windfalls, special systems, 12 leaders     | Kit Three replaces it                                                                                                                                                                                                                             |
| Lost Vaults & Fated Leaders 3     | 2026-09    | Court deck, artifacts, leaders, Reach Politics and Reach Features | The Court deck (`src/vaults.ts`), the artifacts and 6 leaders (`src/artifacts.ts`), Reach Politics (`src/politics.ts`), and 3 Reach Features (`src/features.ts`) are in, as lobby options. The rest isn't. The transcript is `rules/kit-three.md` |
| Campaign Kit One, core and tweaks | 2026-11    | New Vox, Council, titles, policies, aids, and tweaks to 11 Fates  | In the engine, off by default                                                                                                                                                                                                                     |
| Campaign Kit One, 7 new Fates     | 2026-11    | 2 A Fates, 3 B Fates, 2 C Fates                                   | Not in the engine. The transcript is `rules/kit-one.md`                                                                                                                                                                                           |
| A second campaign kit             | early 2027 | The other 5 new Fates                                             | Not out yet                                                                                                                                                                                                                                       |

That the newest kit replaces the older ones is our reading: each reuses the same card names and ids with new words.

- Update #12 (2026-09-17) calls Lost Vaults & Fated Leaders "basically done", with only small tweaks to come. It counts 12 new Fates in all: 6 A, 4 B and 2 C. Kit One has 2 A, 3 B and 2 C, so 4 A Fates and 1 B Fate remain.
- Update #13 (2026-11-16) says Kit One's cards are "in various states of polish".
- Update #14 (2026-12-21) says the remaining Fates are close to a public release, after "just a few more weeks". It has no new files. The studio is closed until 2027-01-04.

## Kit Three, for the base game

- **Setup.** Each player draws 2 leaders and 1 artifact, and keeps one leader and the artifact. In reverse turn order, each takes a lore card from a row or an extra action card. It replaces the Leaders & Lore setup. The lobby's "Leaders & Lore" menu lists Off, Original and New (beta).
- **Court deck,** 31 cards: 25 Guild cards and 6 Vox. A table plays with this deck or the original. The lobby's "Court deck" menu lists Original and New (beta). The kit's sheets title it "New Court Deck".
- **Artifacts,** 11.
- **Leaders,** 10: the Imperator, Poet, Scavenger, Oracle, Brainbox, Schemer, Lightbringer, Firebrand, Edenlord and Profiteer. The last four are the Fated Leaders. Each brings a piece of a Fate: the Lightbringer the Believer's Faithful cards, the Firebrand the Partisan's Seizing, the Edenlord the Naturalist's Edenguard, and the Profiteer the Magnate's Weapon Cartel.
- **Reach Politics,** 6. Each mixes one suit of the other Court deck into yours and changes one rule. The lobby's "Politics (beta)" menu lists Off, Random and the six.
- **Reach Features,** 4: the Current, the Psionic Storm, Lost Vaults and the Void. They change the map. The lobby's "Map feature (beta)" menu lists Off, Random and the first three. The Void isn't in the engine.

## Campaign Kit One's new Fates

Each Fate card's summary ("Some stuff and things") is a placeholder. The setup, objective and other cards have real text.

| Fate      | Acts     | Kit cards | What it needs that the engine lacks                                                                     |
| --------- | -------- | --------- | ------------------------------------------------------------------------------------------------------- |
| Councilor | I to III | 27        | Policy changes by Summit deal, policy regimes, its own Imperial Council                                 |
| Radical   | I to III | 26        | Cadres that fight as Free pieces, resources on ambition boxes, a second pool for spent resources        |
| Socialite | II, III  | 16        | Swaps through the Grand Ball, Spotlight and Partner tokens, passing cards in cleanup. Not for 2 players |
| Boss      | II, III  | 13        | Clashes over Court cards, Weapon icons that count for Tyrant                                            |
| Spymaster | II, III  | 12        | Spies on Rivals' Guild cards, which lose their suit                                                     |
| Machine   | III      | 7         | Cards tucked for new Machine action cards, an extra action on others' plays                             |
| Herald    | III      | 15        | Forced declarations, Guild cards handed out by an edict                                                 |

A card with two sides counts once per side.

## Open questions in the cards

A ruling settles each before its card goes in. `rules/kit-three.md` notes smaller misprints beside their cards.

- The Radical's setup names "Free Cities Revolt" and "Ambitions of the Free States". The cards are titled "Free States Revolt" and "Freestate Ambitions".
- The Radical's Act II resolution uses the card "reserved from Act II". Its Act I resolution reserved it.
- The Machine's objective advances 3 for each Expand. Machine Age says 2.
- The Socialite's Act III objective asks for 3 or more Spotlights, then for 5 or more. The first follows from the second. The cards don't say which counts at which player count.
- The Herald's setup carries a designer's note: "Might not be workable in phsyical game".
- Mercenary Outfit and Data Eater, in the Boss's set, say "retuck this". Nothing defines retuck.
- The Boss's cards share the Founder's ids (`F2`), and the Radical's ids differ between the PDF and the Tabletop Simulator sheet.
- In Kit Three, the Edenlord places an "Edenguard marker". The kit prints no such marker, and the Edenlord's rules card is titled "Evergreen Vaults".
- The Profiteer names the "Weapons Cartel" and a "War Profiteering marker". The kit prints a "Weapon Cartel", and War Profiteering only as a rules card.
- The Lightbringer places a "Doctrine marker" on a random side on each ambition box. The kit prints no such markers.
- Kit Three says nothing about its setup with 5 players beyond the Mandate cards.
