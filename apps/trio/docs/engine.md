# Engine

- `src/game.ts` is the engine. Card `id` 0 to 35 has `value(id)`: three of each 1 to 12. Hands hold ids, lowest first. `where[id]` is the seat holding a card, or `MIDDLE` or `TRIO`. `seen[id]` is the turn after the card's last reveal. Cards leave a place only into a trio. So a revealed card's place stays public.
- `decision()` offers each hand's low and high end and each face-down middle card. `apply(choice)` reveals the card. It ends the turn on a mismatch or a trio.
- `LINKS[v]` holds Spicy mode's corner numbers. Two numbers link when they add to 7 or differ by 7. So 6, 8 and 9 to 12 each link to one number.
- A game stops at 1,000 turns without a winner. Only random play gets there.
- `src/game.test.ts` holds the rules tests. One of them plays 300 games. It checks that every card is in one place after every decision.

## Interpretations

These are the engine's readings where the rules leave something open. The user confirmed them.

- A player can't stop revealing. The turn ends only on a mismatch or a trio.
- Seat 0 goes first.
- With one card left in a hand, the engine offers only its low end.
- Equal cards in a hand are interchangeable. The lowest reveals the first of them.
