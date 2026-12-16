# The engine

## Sources

The rules are Eerie Idol's rulebook, teaching guide, strategy guide and solo rulebook. They're PDFs in `rules/`, and the repo ignores `rules/*.pdf`.

The card text is `cards.json`, Eerie Idol's card database. It's the source of cards.eerieidolgames.com. It lacks the Faction Cards' Action and Effect box text. The engine took that text from `seasonrules` in another copy of the database. That copy sits behind oldkingscrown.fly.dev, a fan site that plays the game online.

`tts/` holds the Tabletop Simulator mod's assets, and the repo ignores it. `scripts/art.sh` builds `public/art/` from it with `cwebp`. The art holds each Faction's card sheet (5 × 4, the back last) and the Kingdom Card sheet (9 × 6). It also holds the six landscape cards printed on their own, the board's window cut into one band a Region, the Councils and the tokens.

## `cards.ts`

- `cards.ts` parses the 76 Faction Cards (19 a Faction) and the 51 Kingdom Cards from `cards.json`.
- A card's Traits and Commands are bits (`INV`, `RES`, `PATH`, `AMBUSH`, …). The text past those is a `Rule`.
- `DECK[f][n]` is Faction `f`'s card numbered `n`, from 1. `DECK[f][14]` is the Heir.
- `KC[n]` is Kingdom Card `KCn`'s id.
- Locations number 0 to 5, two a Region. `regionOf(loc)` in `game.ts` is `loc >> 1`.
- Councils are `RELICS`, `SECRETS` and `OATHS`, in Suit order.

## `game.ts`

- `Game` keeps all its state as plain data. `clone()` copies a game at any decision.
- `clone()` copies tasks shallowly. A task never mutates an array it holds. It replaces the array instead.
- Work waits on `stack`, a stack of tasks. The innermost task is last.
- `decision()` runs tasks until one needs a choice. It returns that choice's seat and options. It takes a lone option without asking.
- `apply(choice)` makes the choice. `run()` plays to the end with the `policies`.
- An action's piece-by-piece choices are `pick` tasks. `pickOptions` and `pick()` switch on their `what`.
- `actions(seat, step)` offers only actions with something to do. A player can't waste a once-a-Round action.
- `p.acted` holds the Round's used actions by name.
- A Faction Card next to a Region is a `Slot`. A `Slot` carries what it gained this Round and this Clash.
- The Night resolves all at once. `night()` works out who's Invulnerable and Resilient before it removes anything.

## The rules tests

`src/game.test.ts` checks the rules. It also plays 300 random games. After every decision it checks that every Faction Card, Kingdom Card and Supporter is in exactly one place. It checks that a redeal keeps that true, and that playing a clone out leaves the game as it was.
