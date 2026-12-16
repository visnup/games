# The engine

- `src/cards.ts` holds the 96 cards dealt. The Favor card never goes in the deck.
- `src/game.ts` is the engine. `Game` deals and plays one game. `run()` plays it out. `run(move)` makes a move first, so a player can play a move out on a `clone()`.
- A battle is `begin()`, `step()` per turn and `settle()`.
- A `Policy` makes every choice: which chip, play or pass, and whether to discard a hand of no force cards.
- `Rules` holds the readings the booklet leaves open. `scripts/rules.ts` plays default games with each `Rules` flag both ways.
- `src/game.test.ts` holds the deck and the booklet's rules as tests.

## Rules worth knowing

- A battle goes around the table from the Favor holder's left. Each turn you play a card or pass. Passing lasts the rest of the battle. The battle ends when everyone has passed, or at once on Crows or Doves.
- The Favor holder picks the chip. The Favor holder has the Favor's 1 strength in their row.
- Highest strength wins the chip and the Favor. Ties go to fewer cards played, then the highest single card, then clockwise from the Favor holder.
- Players discard the cards they played. Nobody draws until a battle leaves only one player with cards. That player discards theirs. Then everyone gets 10 cards again, plus one per chip.
- Winter (once a battle) makes every force card 1.
- Fury (once a player a battle) doubles your force cards. Under Winter, they're 2 each.
- Legend is 10 whatever happens.
- You discard Bait to take a force card from your row back to your hand.
- Three chips of a color, or one of each, wins.

## Interpretations

The user confirmed the first, second, fourth and fifth readings on 2026-11-24. Hilt reworks Condottiere. Condottiere's rules agree on the fifth. They're in `rules/condottiere.pdf`.

- Bait needs a force card in your row to take back. Without one, you can't play Bait.
- Fate cards played to your row (Fury, Legend, Crows, Doves) count as cards played for the tie-break. Bait and Winter don't stay in a row. They don't count. The Favor isn't a card played.
- "Highest single value card" means the card's value in the battle. Under Winter every force card is a 1. A Legend is still 10. CMYK ruled so in November 2026, after the user's confirmation.
- A Favor holder with no cards still has the Favor's 1 strength (`Rules.emptyFavor`).
- A battle that leaves nobody with cards also ends the round. Everyone reshuffles and gets a new deal.
- A player with no cards is out of a battle from its start. The engine never asks them to move.
- The engine checks for a winner each time a player wins a chip. It calls a game stalled after 500 battles with no winner. No game has stalled.
