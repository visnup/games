# Arcs

A simulator of Arcs, the base game for 2 to 4 players. So far it has the rules and every base Court card, a random player and a default player of named rules. `TODO.md` has the plan.

## The default player

The default wins 99.9% of 4-player games against random players, and all of them at 2 and 3 players (10,000 games each).

### Versions

Each version is the default after a round of changes, played in one seat against the league: a default from every version, in turn, in the other seats. A fair share is 25%, 33.3% and 50% at 4, 3 and 2 players, and the noise is about ±0.7 points (20,000 games each, `scripts/sim.ts --field league`).

| version | change                                                                                    | 4 players | 3 players | 2 players |
| ------- | ----------------------------------------------------------------------------------------- | --------: | --------: | --------: |
| v1      | the first default                                                                         |     13.3% |     19.7% |     37.9% |
| v2      | copy with the lowest card, pivot with a 1 or 2, and never use Guild cards' Preludes       |     17.7% |     28.8% |     45.0% |
| v3      | seize to declare next round                                                               |     20.4% |     24.5% |     36.9% |
| v4      | spend resources in the Prelude                                                            |     22.3% |     27.7% |     39.5% |
| v5      | skirmish dice instead of assault dice                                                     |     23.5% |     29.6% |     42.1% |
| v6      | seize only at 4 players, keeping the declaring card                                       |     26.1% |     35.3% |     49.3% |
| v7      | influence only a card we don't already lead                                               |     36.4% |     49.7% |     65.4% |
| v8      | the strategy guides: declare ties early, secure for declared ambitions, raid their leader |     38.5% |     51.9% |     67.4% |

Seizing at every player count (v3) lost at 2 and 3 players, and v6 took it back there. The biggest gain was capping influence (v7). Before it, the default kept piling agents onto a card it already led.

### What each rule is worth

A rule's worth is how much less often a default without it wins, seated with defaults. Without its rule, a decision falls to the next rule, and a random choice answers what no rule does. The noise is about ±0.9 points (20,000 games each, `scripts/sim.ts --drops`).

| rule      | what it does                                                                     | 4 players | 3 players | 2 players |
| --------- | -------------------------------------------------------------------------------- | --------: | --------: | --------: |
| declare   | lead a card that declares an ambition you alone lead, or tie for with 5+ cards   |      19.7 |      22.7 |      31.9 |
| lead      | otherwise lead the card with the most pips                                       |       4.0 |       7.0 |      12.7 |
| surpass   | surpass with the card with the most pips                                         |      19.0 |      32.7 |      48.8 |
| pivot     | otherwise pivot with a 1 or 2                                                    |      -0.3 |      -0.7 |       0.4 |
| copy      | otherwise copy with the lowest card                                              |       0.3 |       1.7 |       1.5 |
| seize     | at 4 players, seize to declare next round                                        |       0.7 |         – |         – |
| hold      | otherwise never seize or mulligan                                                |       9.6 |      17.6 |      25.8 |
| spend     | spend a resource whose ambition isn't declared for a good action                 |       4.8 |       6.0 |       5.4 |
| secure    | secure a Guild card a declared ambition counts, then the most Rival agents       |       8.1 |      11.9 |      18.3 |
| city      | build a city, on the planet whose resource you want most                         |      10.5 |      10.0 |      18.9 |
| battle    | battle a Rival with fewer ships: raid an ambition's leader, skirmish ships       |       9.4 |      10.7 |       8.9 |
| tax       | tax for a resource you want and can hold, or a Captive                           |      16.3 |      20.3 |      24.4 |
| influence | influence a card you don't lead, where one agent outnumbers or ties the Rivals   |      11.1 |      18.2 |      23.5 |
| ship      | build ships where Rivals are                                                     |       7.5 |       8.6 |       6.0 |
| move      | move fresh ships to take a planet with a Rival city or room to build             |      15.8 |      19.6 |      26.4 |
| repair    | repair, cities first                                                             |       1.4 |       1.2 |       1.5 |
| done      | end the turn                                                                     |      -0.8 |      -1.5 |      -3.7 |
| hit       | damage your own fresh ships first, destroy damaged Rival pieces first            |       0.9 |       1.0 |       0.6 |
| reroll    | reroll every blank skirmish die                                                  |       0.3 |       0.2 |      -0.6 |
| steal     | steal the resource you want most, from the leader                                |       6.9 |       8.1 |       8.3 |
| discard   | discard the resource you want least                                              |       0.4 |       0.4 |       0.3 |
| ambition  | declare an ambition you alone lead when a card offers one                        |       0.5 |       0.8 |       0.3 |
| stop      | stop whatever else a card offers                                                 |       0.5 |      -0.3 |       0.4 |

Ending a turn with pips left loses to a random action at every player count. So the default leaves pips unused that something could spend.

### Strategy guides

Arcs has few written guides. The advice below came from reviews at [Giant Brain](https://giantbrain.co.uk/2025/07/21/arcs-de-triomphe/) and [Space-Biff!](https://spacebiff.com/2024/04/23/arcs/), and from search snippets of BoardGameGeek threads, which refuse automated reading. Each piece became a variant, played against the league (80,000 games, ±0.4 points, or 20,000, ±0.7).

| advice                                               | 4 players | 3 players | 2 players | verdict                |
| ---------------------------------------------------- | --------: | --------: | --------: | ---------------------- |
| declare early: ties too, with 5 or more cards        |      +0.2 |      +0.1 |      +1.3 | adopted, with the next |
| secure Court cards whose suit your ambitions count   |      +0.5 |      +0.9 |      +0.5 | adopted, with the next |
| raid the Rival who leads an ambition                 |      +0.8 |      +0.5 |      +0.2 | adopted, with the rest |
| all three together                                   |      +1.6 |      +2.7 |      +1.8 | adopted as v8          |
| seize with the card with the fewest pips             |      +0.5 |       0.0 |       0.0 | within the noise       |
| keep the cards that declare your ambitions           |      +0.2 |      -0.7 |      -0.2 | within the noise       |
| building matters less after the early game: cities only in chapters 1–2 |      -4.6 |      -5.2 |      -3.4 | rejected               |
| the same, through chapter 3                          |      -2.2 |      -2.5 |      -0.8 | rejected               |
