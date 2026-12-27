# Motion

The plan for showing each play as it happens. Only the dice are built (`Dice.tsx`, `throw.ts`).

## What it's for

Others' plays show one at a time. On Fast, a big one waits 400 ms before it shows. On Slow, it waits 900 ms. Then the board snaps: ships vanish from one system and appear in another. You have to read the log to follow a turn. Motion should answer "what just happened?" without the log.

It must never slow a turn, hide a decision or show something secret.

## Rules for every motion

- **It plays in the pick's own wait.** The board already waits before it shows each pick (`showFor` in `Board.tsx`). The motion plays in that wait, and the board updates as it lands. The dice work this way too. No turn gets longer.
- **Only others' plays move.** You know what you just did, and your own picks have no wait.
- **Only a step forward moves.** Undo, a click in the log, "Skip ahead" and a hidden tab all snap. Cutting a motion short leaves the right board.
- **It never blocks a click.**
- **It draws only what the board shows.** A face-down card flies face down. A pick that the log words differently for you has no motion (`faceDown` in `describe.ts`, and Fates before everyone has picked).
- **Off means off.** The Off speed and `prefers-reduced-motion` both snap.
- **Anything without a motion snaps, as today.** So does a motion with either end off screen, as on a phone.

## Steps

Each step ships by itself.

1. **Ships move.** Every `move` pick carries its systems and its ships: a seat's own, Imperial ones, the Judge's and Flagships. A copy of the fleet flies from its system to the new one, with its count.
   - With counts on, which is the default, a fleet is one or two icons with a number. So the copy is small and flies from middle to middle.
   - The fleet it left stays as it was until the copy lands. If all of it is leaving, it hides.
   - `Map` works out where each fleet sits while it draws (`fleetAt`). Step 1 makes that available outside the drawing, and adds the Twisted Passage's fleets.
   - The path is a new curve. The arrows' curve stops at the system's border.
   - A move that breaks a gate snaps, because its ships end up in the Twisted Passage.
2. **Cards go to the table.** Another player's card flies from their board to its place beside it. The board measures both places before the card shows.
3. **Pieces change in place.** A built piece pops in. A hit piece shakes, and a destroyed one fades.
4. **Pieces cross the page.** An agent goes to its Court card. A secured card goes to its new owner. A taxed or stolen resource goes to its slot. These need a layer over the whole page.

Not planned: scoring, the chapter's end, and ships that a card, a Fate or cleanup moves without a `move` pick. Auto-zoom is its own TODO.

## First, a measurement

Step 1 needs to know where the copy can fly. Inside the map's SVG is simplest. But 13 systems pulsing there took Safari 23 ms a frame, against the 17 ms of a 60 Hz screen (eaa85797). One short flight may be fine. If it isn't, the copy flies in an HTML layer over the map, inside `Canvas`, so it still pans and zooms with it.

In Chrome, four plain circles crossing the map ran at 60 frames a second in both places. Safari isn't measured yet.

## Checks for each step

- Frame times in Chrome, in Safari and on an iPhone, with 4 players late in a campaign.
- The three window sizes, with the map zoomed in and panned.
- Undo, "Skip ahead", a click in the log and a hidden tab, each in the middle of a motion.
- A spec that the board after each motion matches the same board with speed off.

## Not known yet

- Whether 400 ms is long enough to follow a move on Fast.
- Whether a player wants their own moves to fly too.
