# TODO

## 1. The engine without Court card effects

Done on 2026-12-04: setup, rounds, every standard action, battle, Outrage, scoring, the 2-player rules and elimination. 25 tests pass, including 150 random games.

## 2. Court card effects

Done on 2026-12-04: all 25 Guild and 6 Vox cards, each with a test. Outrage now waits for every hit in a battle, then each destroyed city provokes Outrage and ransacks in turn, before the raid. The engine keeps the action discard pile and the cards played each round. 49 tests pass. The user confirmed every Court card reading in `CLAUDE.md`.

## 3. Players

Started on 2026-12-04: a default player of named rules in `players.ts`, now at v16. `README.md` has each version against the league, what each rule is worth, and every variant tried. v11 to v14 came from `decisions.ts`, which plays out each option at a sample of the default's decisions.

What's left for rules:

- Moving instead of influencing keeps playing out better at about 1 influence decision in 8. Every blanket rule for it lost 1 to 8 points.
- reroll, advance, copy, discard, ambition and stop are each worth about a point or less. Delete them if they stay that way.
- Medium picks Mass Uprising's cluster and the card it ransacks at random. On 2026-12-06, rules for both tied against the league (40,000 games). The rules picked the cluster with the most buildings, the cluster where the new ships take control, and the card with suits Medium wants and Rival agents on it.

Round 3 of a learned model for card play, `hard`, beat v14 by 11.5 to 12.0 points, and round 2 by 0.6 to 2.0 (`README.md`). Next:

- Round 4 gained nothing beyond the noise (-0.3, +0.1 and +0.4 over round 3). More rounds on the same features won't pay.
- The model's features know nothing of the Court or the map beyond counts. Ambition standings after the round's play, cards that can still surpass, and what each suit's action would do this turn are candidates. New features mean new data for every round, since the shards hold numbers, not games.

An action model joined `hard` on 2026-12-05. Round 1 gained +3.9, +5.9 and +7.3 points against the league, and +9.6 to +18.8 against round 3 (`README.md`). Round 2 gained another +9.3, +7.4 and +3.2 against the league, and +8.8 to +14.0 against round 1. Round 3, with playouts only to the chapter's end, gained +2.0, +1.3 and +0.7 against the league, and +2.1 to +3.0 against round 2. Its data took 67 minutes. Next:

- Round 4 gained nothing beyond the noise (+0.0, +0.2 and +0.3 against the league). The action rounds stop at 3, like the card rounds.
- The `arrange` decision joined on 2026-12-05. Hard's models never saw it, so Hard arranges by Medium's rule. A 4-player default game went from 1.59 to 1.70 ms.
- The action model now has 377 trees, past `scoreFast`'s 300, so it scores uncompiled. A fit capped at 300 trees lost 0.9 points at 4 players and 0.2 at 2 against the league on 2026-12-05, so the cap stays off.
- Refit the card model on games where the action model plays. Done on 2026-12-06, with version 2 features (unseen cards that could surpass each card, and the actions each card opens). On 750 Hard games a player count with end-of-chapter playouts, v2 beat v1 by 1.6, 0.9 and 0.5 points, and both lost to round 3's model. On 3,000 Hard games a player count with Medium playouts, v2 tied round 3 (-0.7, +0.9, +0.2) and made games 30% slower. Round 3 stays. Card data with Hard playing its own seat on, the setting where card search gained, tied too: v2 -1.3, +0.9 and +0.1, v1 -2.4, -0.6 and -0.2 (40,000 games each).
- Search gained more than any model round: `search.ts`, with its results in `CLAUDE.md`. The online Hard races its top 8 actions with Medium playing on, and keeps the action model's pick unless the race drops it. Against a Hard field it wins 47.9%, 55.5% and 72.0% at 4, 3 and 2 players, where Hard wins 23.9%, 32.7% and 49.2%. A first try at distilling it lost: action data that plays out the model's top 8 (`dataset.ts --sample top`) fit a model, t1h, that gained +1.5, +1.1 and +0.2 points for Hard alone against the league, but under search won 44.5% at 4 players to `expert`'s 47.9% (2,000 paired games). Searching shows a model's top 8 a playout's eye already, so fitting the model to the same playouts adds little and reshuffles which 8 it races. Searching card plays too lost 4.6 and 5.7 points at 4 and 2 players (1,000 games against a Hard field), even with Hard playing its own seat on, which helped card search alone (58.2% to Hard's 49.2% at 2 players). Hard playing its seat on in action search tied Medium at 3 times the cost.
- Action round 5 added Court features on 2026-12-06 (`V=2`): Guild cards held against the strongest Rival's, how many Court cards the seat and a Rival lead in agents, and for each influence or secure option the card, the Rival agents on it and how many players have agents there. `learn.py` with `PAD=31` gives rounds 1 to 4's shards those columns as NaN, so all five rounds train together. It tied: +0.8, +0.8 and +0.2 against the league, and -0.3, -1.1 and +1.4 against a Hard field (20,000 games each). The new columns took only 1.3% of the trees' split gain, and the Guild difference took most of that. The labels stop at the chapter's end, so they show little of what a Court card is worth later. Next: label influence and secure options with longer playouts.
- Action round 6 scored its playouts with each Guild card held at its gift-test worth (`WORTH=1`, `src/worth.ts`), on round 5's features. It tied: +1.6, +1.1 and -0.1 against the league, and +1.3, -0.5 and -1.9 against a Hard field (20,000 games each, ±0.7 a side). Held out, the model's pick beat the default's by +0.09, +0.03 and -0.05 Power at 2, 3 and 4 players. Counting held cards at a fixed worth doesn't teach the model when a card is worth taking. The gift test's situational fit found little to teach it either: the situation cut the error only from 344.68 to 344.66.
- Action round 7 played influence and secure decisions out one chapter further (`COURT=1`), on round 5's features. It gained: +3.0, +2.5 and +0.2 points against the league, and +2.2, +1.9 and +2.4 against a Hard field (20,000 games each, ±0.7 a side). Held out, the model's pick beat the default's by +0.18, +0.06 and -0.03 Power at 2, 3 and 4 players. The round took 133 minutes. Under search it lost: `expert` with round 7's model won 47.3%, 53.4% and 68.2% against a Hard field at 4, 3 and 2 players, where `expert` won 47.9%, 56.7% and 70.2% (2,000 games each, ±2.2). Round 3 stays packed. Like t1h, a model that gains for Hard alone reshuffles which 8 options the search races, and the search already sees what longer labels teach.
- On 2026-12-06 I deleted what rounds 5 and 6 and t1h ran on: `V=2`'s features, `PAD`, `WORTH=1` with `src/worth.ts`, `dataset.ts --sample top` and `--rollout`, and `gift.ts --out` with `giftfit.py`. They're in git at 1a63299. `round.sh` skips rounds 5 to 7's shards, which have `V=2`'s wider rows.
- Ideas for the Court, cheapest first:
  - Done on 2026-12-06: a Court horizon in `expert`'s search, against a Hard field (2,000 games each, ±2.2). Playing every option a chapter further when an influence or secure is among the top 8 tied: 46.3%, 56.3% and 70.4% at 4, 3 and 2 players, against `expert`'s 47.9%, 56.7% and 70.2%. Playing only the influence and secure options further lost 8 to 9 points: 38.7%, 47.0% and 62.9%. A hypothesis, untested: margins a chapter later aren't on the same scale as this chapter's, so mixing the two horizons in one race skews it.
  - Done on 2026-12-06: how often Hard plays the preludes of the Guild cards it holds (`scripts/preludes.ts`, 300 games of 4). Hard plays nearly all of them, except Material Cartel (in 10% of the games it's offered), Fuel Cartel (26%), Gatekeepers (48%) and Lattice Spies (51%). Medium never played Farseers, Elder Broker, Relic Fence or Lattice Spies. Relic Fence gained 0.7 to 1.2 points and joined Medium. Elder Broker tied.
  - Done on 2026-12-06: a variant that secures the card with the most worth (`src/worth.ts`) plus the Rival agents on it. It tied: -0.4, -0.4 and +0.6 points for Medium against the league (40,000 games), and -0.1, +0.5 and +0.4 for Hard against Hard (20,000 games).
  - Longer Court labels: `COURT=1` or `2` writes only decisions with an influence or secure option, played out 1 or 2 chapters further. Round 7 ran `COURT=1` and gained, above.
  - More redeals for Court decisions only, say 128 instead of 32. A paired margin varies by about 19 Power, and a card is worth about 2.3, so Court labels need the most deals.
  - Features for how well each card fits the board: fleet size for Loyal cards, cards of the suit for Unions, resources of the type for Cartels and Interests, declared ambitions for the cards that count toward them. The gift fit used only generic board features.
  - Denial: a card's worth to the strongest Rival, as a feature on each influence option.
  - A Court model of its own, fit to gift-style paired games in situations where Hard chooses, as one feature for the action model. It costs many games, but its signal is the cleanest.
- Medium v15 and v16 came from `distill.ts`, which tallies where Hard's picks differ from Medium's. Blanket rules from its action tallies all lost: influencing before taxing, battling before securing, building ships before cities, moving onto Rival planets before influencing, raiding guarded buildings. Hard's actions depend on more than a rule sees.
- Ships go back and forth within a turn. `scripts/backforth.ts` counts them: in 200 4-player games, Medium bounces in 12.8% of turns with moves and Hard in 6.0%. Medium's `move` retakes the system it just left uncontrolled, and its `gate` hops between empty gates. Four fixes each lost or tied against the league over 40,000 games on 2026-12-05. Moving only toward more Rivals gained +0.2, 0 and +0.1. Moving only to a better system lost up to 0.6. Gating only from a planet lost 0.6 to 2.2. Both together lost 1.1 to 3.3. The pips a fix saves go to some other bounce: a bounce is how a rule spends a spare pip, and the alternatives are worse.

## 4. Playing online

Started on 2026-12-05: a Next and Convex table with original visuals, replaying a seed and its picks. A whole game plays through against Hard bots. It went live at arcs.visnup.com the same day. Next:

- A toggle that shows the out-of-play systems again. The map hides them since 2026-12-05.
- Undo to a chosen point in the game's history.
- Put decisions on the play area where they take effect, like moves and battles on the map: Court cards to influence or secure on the Court, resources to spend on the player board, cards to play in the hand.

## 5. Expansions

- Leaders & Lore: in since 2026-12-06. `scripts/lore.ts` measures each card's worth, and `README.md` has the table. Medium drafts by it, which gained 6.5 to 11.0 points for Medium and Hard. Medium turns down Sprinter Drives' extra move and nurtures with Living Structures. Next:
  - Feastbringer and Rebel lose 6 to 16 points. Giving away the Guild card Medium wants least didn't help Feastbringer, and never declaring cost it 6.9 points. Done on 2026-12-07: Medium's Rebel battles with any fresh ships, which gained 3.6, 4.7 and 9.3 points for Rebel. Medium's Rebel did better adopted in `battle` than as a step before it (-4.8, -4.6 and -11.8). Unexplained.
  - Action round 8 added Leaders & Lore games (`LEADERS=1`) to round 3's data, on round 3's features. For Hard alone it gained in Leaders & Lore games: +2.3, +1.1 and +0.4 points against the league, and +1.2, +0.4 and +2.2 against a Hard field. In base games it tied: +1.4, +0.8 and +0.1 against the league, and 0.0, -0.5 and +0.8 against a Hard field (20,000 games each, ±0.7 a side). Under search it didn't gain. `expert` with round 8's model won 45.7%, 56.3% and 71.7% at 4, 3 and 2 players in Leaders & Lore games, where `expert` won 47.2%, 55.1% and 70.7%. In base games it won 43.2%, 53.4% and 66.9%, where `expert` won 46.6%, 53.1% and 69.8% (2,000 games each, ±2.2 a side). Round 3 stays packed. Like rounds 7 and t1h, a model that gains for Hard alone doesn't help the search.
  - On 2026-12-07 Medium learned Bold, Warrior's Empath, Pruning and Rebel's battles, and Hard learned Warrior's Empath. After them, `expert` won 50.9%, 57.7% and 72.0% of Leaders & Lore games against a Hard field at 4, 3 and 2 players, where it won 47.2%, 55.1% and 70.7% before (2,000 games each, ±2.2 a side). That fits a gain but isn't beyond the noise, and the Hard field changed too.
  - Fire Rifles tied or lost every way tried: at random, from the most fresh ships, and never.
- The Blighted Reach campaign.
