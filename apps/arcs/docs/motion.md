# Motion

How the board shows each play as it happens. The dice have their own (`Dice.tsx`, `throw.ts`).

## What it's for

Others' plays show one at a time. On Fast, a big one waits 400 ms before it shows. On Slow, it waits 2.4 seconds. Motion should answer "what just happened?" without the log. It must never hide a decision or show something secret.

## What moves

- **Ships fly to their new system.** They fly during the pick's wait, and the board updates as they land. The map packs both systems first, so ships and tokens make room during the same flight. Your own ships fly too, for 300 ms. Your next decision waits for them. Slipstream flies like a move. Ships that break a gate fly to the gate, then jump to the Twisted Passage.
- **A played card goes to its place beside the board.** Yours leaves your hand, and the rest of your hand closes the gap. Another player's fades in as it slides out from under their board, face down if they played it face down.
- **The map marks what changed.** A ring closes on a built or repaired piece. A white ring opens from a hit one. A copy of a destroyed one swells and fades. Ships and tokens that make room glide to their new places at the same time. More than 8 changes at once get no marks: that's a setup or a cleanup.
- **Pieces cross the page.** An agent goes to its place under its Court card, and the agents there make room. A secured or taken card goes to its new owner. A taxed or stolen resource goes to its slot. Rearranged resources slide between their slots. When another player takes something and then rearranges, both show as one step.
- **Spent resources wait on the played card.** One spent in the Prelude goes to its player's action card. When the Prelude ends, they all go to the supply. A resource spent or discarded at any other time goes straight there.

Ships move before the board updates. The others move just after, for 350 to 450 ms. After others' picks on Slow, they take 2.5 times as long (`DRAWN`), and ships fly for up to 1.2 seconds. On Fast, a small pick waits only 120 ms, so it can cut them short.

## Rules

- **Only a step forward moves.** Undo, a click in the log and "Skip ahead" snap. Cutting a motion short leaves the right board.
- **It never blocks a click.**
- **It draws only what the board shows.**
- **Off means off.** The Off speed and `prefers-reduced-motion` both snap.
- **Anything without a motion snaps.** So does a card or a piece that leaves from or lands off the screen, as the Court often is on a phone.

## Where it is

- `moving.ts` reads the ships a pick moves. `changes.ts` reads what a pick changed on the map (`changes`) and what it carried across the page (`crossing`). Each has a test that plays random games.
- `Map.tsx` flies the ships (`landed` packs both systems, `routes` pairs each ship with its new place, and `Glide` moves it) and draws the marks (`Marks`). Both sit in an HTML layer over the map, so they pan and zoom with it. Inside the map's SVG a flight took WebKit 24 to 41 ms a frame, against 17 ms in the layer.
- `Board.tsx` keeps `stepped`: the last pick that showed by itself, the board before it, and where things were. `Played` moves the card from there, and `Hand` closes its gap. `Crossing` flies a piece over the whole page.
- `data-spot` names a place on the map. `data-end` names one on the boards or in the Court.

## Not built

- Scoring and the chapter's end.
- Golems that change slots.
- Ships that a card, a Fate or a cleanup moves without a `move` pick. The map marks them as lost in one system and gained in the other.
- Agents that leave a secured card, captives and trophies.
