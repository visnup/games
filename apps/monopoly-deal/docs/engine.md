# The engine

## The rules

The rules are the 2023 US edition's sheet (G0351, `rules/g0351.pdf`). It settles three things the 2014 sheet (B0965, `rules/b0965-*.jpg`) left open or read otherwise. Neither sheet is committed. The deck in `src/cards.ts` follows B0965's contents list. G0351's sheet has none. The values and rent tables come from photos of one card of each property color and each wild (`rules/properties.jpg`, `rules/wilds.jpg`).

## The code

- `src/cards.ts` holds the 106 playing cards.
- `src/game.ts` is the engine. `Game` deals and plays one game. `run()` plays it out.
- A `Policy` makes every choice: what to play, how to pay, when to Just Say No, what to discard.
- `defaultPolicy` is the hand-written player (Medium online). It tries the named rules in `STEPS` in order. Each step has a comment on why it's there. `heuristic(...)` makes a player from any list of steps.
- `arrange` moves wilds on your turn to make the most full sets.
- `Rules` holds the readings the sheet leaves open. `defaultRules` picks one of each.
- `moves` lists every legal move. `clone()` and `run(move)` let a player play a move out on a copy.
- `node scripts/sim.ts --n 100000 --players 4` prints wins by seat. `--log` prints every play, and `--csv` prints a row per game. Both run on one core with `--seed`.
- `scripts/sensitivity.ts` plays each game as read and again with one `Rules` flag flipped, from the same seed. It makes the "Rules questions" table in `README.md`.
- `node --test 'src/*.test.ts'` runs the tests. `cards.test.ts` checks the contents list. `game.test.ts` checks the sheet's rules and the default player's.

## Rules worth knowing

Some of these differ from house rules and other editions:

- A two-color Rent card charges every other player. The multicolored one charges one player.
- Overflow from the 7-card hand limit goes on the discard pile (`overflowToPile`). B0965 put it under the draw pile.
- An empty hand draws 5 at the start of a turn instead of 2.
- No one gives change. The payer pays from their bank and properties, in any mix they choose. Properties paid go into the receiver's collection.
- The two multicolored Property Wild Cards are worth nothing. Nobody can pay with them.
- You rearrange properties, wilds included, only on your own turn. You win only on your own turn.
- A house needs a full set. A hotel needs a house. Neither goes on railroads or utilities.
- Sly Deal and Forced Deal can't take a card from a full set. Deal Breaker takes a whole full set.
- Just Say No cancels any action against you. Another Just Say No can cancel it. On your own turn it counts as one of your three plays (`noIsPlay`).
- A house or hotel on a set that's no longer full goes to the discard pile (`stranded`).

## Interpretations

Hasbro publishes no FAQ, and fan sites disagree. `README.md` measures each reading below that has a `Rules` flag both ways.

- The engine checks for a win at the start of your turn, after it rearranges wilds. It checks again after each play except a bank or Pass Go.
- Double the Rent counts as a play. Two can go on one Rent card, for 4× rent (`doubles`).
- Deal Breaker takes the set's house and hotel with it (`breakerTakesBuildings`). G0351's card says so.
- A house or hotel paid as money goes to the receiver's bank.
- Extra properties of a color past a full set start a second set. Sly Deal and Forced Deal can take one of those.
- A set of only multicolored wilds isn't full (`wildOnlySets`).
- When the draw pile runs out, the engine shuffles the play pile into a new one (`reshuffle`). Neither sheet says what happens. The reshuffle is our house rule. Without it, a third of 5-player games run dry.
- A game with no winner after 200 turns (`MAX_TURNS`) counts as stalled.
