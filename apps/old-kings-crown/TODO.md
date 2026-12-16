# TODO

## 1. The engine

- Ask the user to confirm the readings in `RULINGS.md`.

## 2. Medium

v28 is the default. `scripts/variants.ts` keeps v3 to v27 for the league. `HISTORY.md` has each version's gain.

Drops are cheap. Rerun them after every version. Test every rule worth nothing in the league.

- Other constants tuned long ago may have drifted: the placement weights (v3) and the Kingdom Cards' worths (v18).
- The Herald and placement cycle. Against a table of v24 bots, a random Herald wins 6.7 points more at 4 players, and so do Heralds that avoid crowds and placements that skip the Battlefield's Region. Each lost in the league. A Herald or placement that reads where rivals put theirs might beat both. Rivals' Heralds are visible when Medium places, but its rivals' cards and Supporters aren't yet.
- On v26 at 2 players, `decisions.ts` found 774 of 5,589 decisions clearly wrong. `HISTORY.md` has the breakdown and the rules that lost.
- Hard and Medium differ on placement in 57% of decisions (v20, 4 players). Every rule tried for the biggest differences has lost. `HISTORY.md` has the rest.
- What won: holding Ambushes back from Clashes Medium can't win (v20), and spending no more Strength than a Clash needs (v21). The same idea might carry to the tie-break, Supporters or placement.
- Fallbacks left at random, each about once a game or more: False Orders, Clockwork Messengers, Witch Trial, Moonlit Foragers, River Runners, Sea Lanes, Courtier's Diary, Spy Network.

## 3. Hard

The default is 6 options, 64 deals and one Round ahead. `HISTORY.md` has its win rates and timings.

- A Hard decision takes a median 25 ms at 4 players on one core. The online game can afford more deals.
- A Hard game at 4 players takes 3.8 s on one core, almost all of it Medium playouts. A faster Hard needs fewer playouts, and that changes results, so it's an experiment. Two candidates: race 4 deals at a time instead of 8, or start dropping options after 8 deals instead of 16.
