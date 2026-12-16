# The engine

The rules are the How to Play booklet from gamers-hq.de. Git ignores my copy at `rules/fives.pdf`. The booklet's last page has the components and a summary.

## The code

- `src/cards.ts` holds the 52 cards in `DECK`. A card's `id` is its place in `DECK`. `deck(3)` drops the 10s to 13s.
- `src/game.ts` is the engine. `Game` deals and plays one game of four hands. `run()` plays the game out. `run(play)` makes a play first. `run(play, 1)` stops once the game deals the next hand.
- A play is a card face up or `down`. A card played `down` counts as the magenta 5 on its back. `legal()` lists a player's plays. `allowed()` checks one.
- A `Policy` picks each play. `defaultPolicy` is Medium. Medium tries the named rules in `STEPS` in order. `heuristic(...)` makes a player from any list of steps.
- `Rules` holds the readings the booklet leaves open.
- A player's `voids` are the colors they've shown they're out of. Their `hidden` are the cards they played face down. Only that player knows those cards.

`node --test 'src/*.test.ts'` runs the booklet's rules and scoring example as tests. It also tests replays, the review and the packed Hard bot.

## Speed

Everything else runs the engine. Plays are shared objects (`up()`, `down()`). `top()` works out the highest unseen card of each color once a decision. The steps loop. They don't sort.

`node scripts/bench.ts [games] [default|learned|rollout|playouts]` times games on one core. It prints a checksum of the winners. A speedup must leave the checksum alone. Profile a change with `node --cpu-prof`.

| game                                                        | time a game |
| ----------------------------------------------------------- | ----------- |
| default players                                             | 0.1 ms      |
| round 9's learned players                                   | 22 ms       |
| round 9's rollout players                                   | 2.1 ms      |
| one 16-deal hand-playouts player among round 9's rollout players | 1.6 s  |

Scoring trees takes 90% of a learned game. `scoreAll` in `kit/trees.ts` scores all of a decision's plays at once. `scoreFast` compiles a forest of up to 300 trees to JavaScript. The learned player scores through `scoreFast`.

## Rules worth knowing

- The magenta 0's holder leads the first trick of each hand, with any card. You must follow the led color if you can. Silver is trump. The highest silver wins the trick. With no silver in it, the highest card of the led color wins. The winner keeps the card they played as a scoring card. The winner leads next.
- You may play any card face down as a magenta 5. A trick holds at most one. You may flip when you lead, when someone leads magenta, when you can't follow, or when your one card of the led color is the one you flip. You may flip on a magenta lead even holding magenta.
- A hand's total is the cards that won tricks for you. The player closest to 25 without going over scores most: 3, 2 and 1 at 4 players, and 2 and 1 at 3. Exactly 25 earns 1 more. A player who busts gives a chip to the closest player. If the closest players tie, the chip goes to a pot for the next hand's closest.
- After four hands, the most chips wins. A tie goes to the player closest to 25 in the last hand. A tie there shares the win.

## Interpretations

- Players tied for a place all take the lowest of the places they tie for, as the booklet says. The engine reads that as holding for first place too (`Rules.tiesLow`).
- A bust with no chips gives nothing. When everyone busts, the chips go to the pot.
- Nobody wins a pot that's left after the last hand.
- Chips are unlimited. The box's 42 never run out in practice.
