# The bots

## Medium: `players.ts`

- Medium is the default player. `STEPS` are named rules, tried in order. Each step picks an option or passes the decision on.
- `heuristic(...)` makes a player from any list of steps. A random choice answers what none of them do.
- A default game takes 0.28, 0.34 and 0.43 ms at 2, 3 and 4 players on one core (v28). That's under 1 µs a decision.
- `KINGDOM_WORTH` holds each Kingdom Card's worth in points of win rate, as `scripts/kingdom.ts` measures it.

## Hard: `search.ts`

- `redeal(g, seat, seed)` is a copy of the game as `seat` sees it. It deals each opponent's hand, Deck, face-down cards and unrevealed Bid again from their pool. It shuffles `seat`'s own Deck, and the Kingdom Deck under its face-up top card.
- `search(k, deals, rounds)` plays each of `k` options out on `deals` redeals, `rounds` Rounds past this one. Everyone plays the default in the playouts. Hard takes the best Influence margin, plus 10 for a win.
- Options race on shared redeals. An option drops out once it's 2 standard errors behind the leader.
- A playout applies the redealt game's option at the same index: False Orders' options name the redealt face-down cards.

## The scripts

- `scripts/sim.ts` seats one player (`--test`) against a field (`--field`) and prints its win rate. A player is `random`, `default`, a variant, `-step` for the default without that step, or `hard:k:deals:rounds`. `--drops` measures every step by dropping it. `--variants` plays every entry in `scripts/variants.ts`. Both play against defaults.
- `scripts/variants.ts` keeps each earlier version's steps that the next version changed, in `PREVIOUS`. `LEAGUE` is a default from every version, today's included. `--field league` seats them in turn. That way each version plays against all the others. A new version adds the steps it replaced to `PREVIOUS`.
- `scripts/kingdom.ts` measures each Kingdom Card. One seat acquires the card before Round 1, Occupied by the top card of its Deck. That seat plays the default against defaults. Each card's game `i` deals the same as the baseline's game `i`, so the differences are paired.
- `scripts/decisions.ts` plays default games. At about one decision in `--every`, it plays each option out on `--deals` redeals, with everyone playing the default after. Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals. The script groups the decisions where playouts clearly prefer another option by the step that made the pick.
- `scripts/bench.ts` times games on one core and hashes their results. A speedup must leave the hash alone.
