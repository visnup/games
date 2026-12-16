# TODO

## Check the model

- [ ] Remember what's been played: `game.pile` holds every face-up card since the deal, but
      playouts deal the hidden cards from everything unseen, which already accounts for it.
      A player that reads others' likely hands from what they've played and passed on.
- [ ] Only if playouts need 10× more: the engine and playouts in Rust. A guess of 5–20×, since
      the engine allocates arrays and objects per move. The site, Convex and the review worker
      all run the TypeScript engine, so it'd exist twice or go to WASM for the browser. A Rust or
      WASM scorer alone caps at about 1.5× more: the trees are compiled already.
- [ ] More from the learned player: at 6 players it passes on 1s the default opens with, and
      plays 10s where it plays 1s.
- [ ] A smaller model: 1,000 trees are 24 MB; 200 trees lose 3 to 4 points against the default.
- [ ] Why an outsider gains at a deal table: it isn't the battles deal players abandon (only
      holding off opening plays the same). Then a deal outsiders can't exploit, or punishment of
      whoever skipped their turn to deny. An outsider gains 0.7 to 3.8 over a fair share
      (HISTORY.md, "Deals").
- [ ] Other kinds of deals. So far only "you stop this one" (the next player, or the one furthest
      from winning, denies a winning chip). The README's deals section lists the rest: who pays to
      stop a winner, splitting the battles, pacts between two, ganging up on the leader and limits
      on spending. Start with ganging up on the leader, splitting colors and taking turns: each is
      a step every seat at the table follows. Measure each at a table that makes it, for a player
      outside it and for one who breaks it.
- [ ] Legend gains +3.8 where Winter's out and 1.8 to 2.2 a little behind, where the default plays
      something else. Too thin and scattered for a rule yet.
- [ ] Doves as an option to keep: playouts value a Doves held for a later winning chip? Check
      whether holding it when it would only gain 2 to 4 now pays later.
- [ ] Passing on a chip that would have set up a win of our own cost 44 in `onyx`. Every fix
      tried so far loses or is a bet on weak players. HISTORY.md ("The default") has the
      measurements.

## Analysis

- [ ] How much is luck: the strongest playouts against the default, and against each other.
