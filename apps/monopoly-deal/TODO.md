# TODO

## Check the model

- [ ] Cheaper rollouts. Two-round playouts take 0.7 s a game. `arrange` takes 13.5% of it and its
      search 10%. What's left is `arrange`'s cache missing on the wilds' current colors, which
      it keys on to break ties the same way; dropping them would change results. The profile is
      in `HISTORY.md`'s "Speed".
- [ ] Close more of the gap to playouts, now 11 to 24 points with the model-pruned playouts.
      `HISTORY.md`'s "Medium's rules" has what's been tried.
- [ ] Playouts pruned by the model win 61.0% at 2 players. More deals per move still help,
      about 2 points each time they double. The board score isn't what holds playouts back now
      (`HISTORY.md`'s "Playouts"). A counterfactual-regret agent on a cut-down 2-player game
      ([arXiv 2510.25080](https://arxiv.org/pdf/2510.25080), code at monopolydeal.ai)
      reportedly wins about 75% against a heuristic player.
- [ ] Remember what's been played. The learned player's move model has it (card memory); still
      to try as a variant of the default, and in playouts' guesses at the hidden cards.
- [ ] Use production's games (Convex `games` and `decisions` on monopoly.visnup.com) as real
      games: each replays from its seed through every choice, and people's choices are marked
      `bot: false`. Compare game length and the first player's share with the simulator's, and
      score people's moves against the default's and the learned player's picks (where people
      beat or lose to them). Too few to train on for a while.
- [ ] A staller: a strategy that tries to make the game stall, from the list in the README's
      "Stalled games". Count its stalls at 5 players against the pacifist's 68 in 100,000, and
      see which of its rules matter most.
- Online play (Next and Convex, `pnpm dev`, monopoly.visnup.com):
      - [ ] Rename the site if Hasbro objects to the name: "Monopoly Deal" is their trademark, and
            the start page says the site isn't affiliated with them. Planned name Landlord's Hand
            (after The Landlord's Game) at landlords.visnup.com, with monopoly.visnup.com
            redirecting. The page title, the start page and lobby headings, and the domain, about
            an hour. Fan versions that kept the name seem to be left alone; Hasbro has sent
            cease-and-desists over online Scrabble and My Little Pony fan games.
      - [ ] Pick a wild's color when laying it down, and move it on your own turn without using
            a play. Today `moves()` lists one place move per wild (its first color), and
            `arrange` then moves every wild to its best color after each play, for people as
            well as bots: a lone railroad/utility wild always goes to utility. People's wilds
            should skip `arrange`. Games in progress may replay differently once this ships.
      - [ ] Laying down a wild says "Lay it down", then `arrange` picks its color. Say so on the
            button (or its tooltip) until people can pick the color themselves.
      - [ ] Others as a compact strip: each one a row at the top (name, level, hand count, bank,
            set pills), tapping one to open their sets, so on a phone the table and your hand get
            the screen instead of empty bot seats (193px each at 375 wide).
      - [ ] Your hand as a fan of held cards at the bottom, like the start page's, instead of a
            scrolling row.
      - [ ] Plays left as three coins instead of "3 plays left".
      - [ ] A warmer look: cream card stock, a serif display face, coin badges for values.
      - [ ] House rules as lobby toggles: the `Rules` flags (`doubles`,
            `breakerTakesBuildings`, `reshuffle`, …), saved with the game so replays stay
            deterministic, each linked to what the README measured for it.
      - [ ] Pass and play on one phone, with a "hand it to Kerem" screen between turns; and
            "Add to home screen" (a web app manifest).
- [ ] Use the dataset (`scripts/dataset.ts`, on Hugging Face as `visnup/monopoly-deal`): every
      move decision of 10,000 default games at each player count, with each move's two-round
      playout value. It goes stale whenever the default player or `chance` changes, so
      regenerate it first (66 minutes).
      - [ ] Where the gap to playouts is: by card and situation, the value the default's pick
            gives up against the best move. Minutes of SQL, and it says which of the rest are
            worth doing. A first look (2026-11-16, before the turn-order tie fix), counting only
            gaps over 2 standard errors, found 15 points a game at 2 players to 26 at 5. At 5
            players most is in whom to hit: which set to Deal Break, which card to Sly Deal, which
            swap to Forced Deal. At 2, Forced Deal's swap and playing it more. Playouts would
            Deal Break cheap sets (brown, utility) where the default takes dark blue, but the
            lowest rent first, or the leader's lowest or highest, were all even head to head
            (100,000 games).
      - [ ] Screen rules offline: rebuild each board from what the mover sees (opponents' hands
            as placeholders), run a candidate rule, and score its pick with the stored values.
            Only what passes gets the 100,000-game check, since offline gains have failed head
            to head before (paying).
      - [ ] Tune racing offline: how close each decision's top moves are says how many deals
            and what `z` it needs.
      - [ ] Retrain on stronger search: regenerate the dataset from the learned player's games,
            scored by the pruned playouts, retrain, and repeat while it gains. `scripts/round.sh`
            runs a round. Rounds 1 to 13 are in `HISTORY.md`'s "Rounds". With default rollouts
            the loop hit its limit: held out, the model gained +0.4 to +0.7 a decision against a
            noisy ceiling of +1.8 to +3.5. More rounds of the same recipe aren't worth running;
            stronger rollouts are, if they stay cheap like the learned payer. In order:
      - [ ] Mine the latest model for rules, as round 0 gave two: where it overrules the
            default most often, and by how much on playouts. Adopted into `defaultPolicy`, they
            make every rollout stronger at no cost, and so the labels; then run another round.
            Rounds 4, 6 and 12's overrules are in `HISTORY.md`'s "Rules mined from the learned
            model". Still open from them: holding Just Say No too when emptying the hand with a
            Deal Breaker gains +0.16 at 2 players (±0.05) but loses at 3–4, and is untried at 2
            players only. And Forced Deal before Pass Go after round 3 at 2–4 players, which a
            dozen Forced Deal rules have already failed to capture.
      - [ ] Whole-turn planning. Looking ahead to the end of the turn, scored by `chance`, loses
            1 to 7 points (`plan.ts`), more the more moves it weighs: `chance` judges a finished
            turn worse than the model ranks moves. Needs a better end-of-turn value first, such
            as one trained on playouts from the end of a turn.
      - [ ] Expert iteration: label moves by playouts where everyone is the learned player
            (`dataset.ts --strong`, `STRONG=200 scripts/round.sh`). Round 13 is Hard's model. Search
            over its top 5 moves on 32 deals, with round 10's 200-tree players inside, gains
            5.95 ± 2.35 points at 5 players (2,000 deals). Rounds 7 to 13, what caps round 13
            and the headroom are in `HISTORY.md`'s "Expert iteration". The review's
            `src/packed/rollout.ts` is still round 10's 200 trees.
      - [ ] Racing with an indifference zone: stop a race once the leaders are within a set
            margin, instead of only dropping moves `z` standard errors behind. Not yet run;
            needs quiet cores.
