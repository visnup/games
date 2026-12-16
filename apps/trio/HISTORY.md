# History

What trio's work tried and measured, by date. `CLAUDE.md` says only how things stand.

## 2026-12-07: speed pass

- Medium took a default game from 1.36 ms to 0.16 ms at 3 players, and from 2.46 ms to 0.44 ms at 6, on one core. It now tries each reveal in place with `push` and `pop`. It keeps each hand's unknown block up to date. It scores the unknown middle cards once.
- One attempt worked out each hand's part of `complete` once per value. It redid only the revealed hand per option. That was slower: 0.25 ms a game.
- `playouts(32)` went from 2,695 ms to 155 ms a game at 3 players, and from 3,815 ms to 476 ms at 6, on one core. It now deals each copy once and clones it for every option. One unknown middle card stands for all. Options race in batches of 8 deals.

## 2026-12-08: no Hard bot

`playouts(512)` didn't beat Medium. The online game offers no Hard bot until something does.
