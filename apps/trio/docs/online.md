# Online

The site is a Next.js (pages router) and Convex app like `../old-kings-crown`'s. `pnpm dev` serves it. It has no Vercel project or Convex production deployment yet.

- `convex/games.ts`: a game is its seed, its mode and every decision's pick. `decide` checks that a person's pick answers the decision the game waits on. When a bot is up, the internal action `bots` picks for the bots up to the next person. Bots are Easy or Medium. Medium is the default. The site has no Hard bot. The site has no undo: every reveal shows something hidden.
- `src/replay.ts` replays a game from its seed and picks. It lists every reveal with its result. Bots pick on a copy with a random generator of their own.
- `src/components/Board.tsx` draws the opponents, the middle on a felt, a tray of this turn's cards and your hand. Trio is a memory game. So the board has no log and no speed setting. Others' reveals step at a fixed pace (`STEP`). Every turn's end waits for Continue before its cards turn back or go to a trio. The bots play on in the meantime. The page catches up afterward. Only Playwright turns the pacing off, through kit's `step` in localStorage.
- The middle is a near-square grid. Each card keeps its slot after others leave for trios. The page leaves a face-down card's value out of its markup. Spicy mode puts each card's links at its foot.
- The look is our own Mexican folk-art theme. It doesn't copy the published game's art. It has papel picado (`Picado.tsx`), serape stripes on the panels (`src/serape.ts`), talavera card backs and cream cards with a stitched border. `src/sound.ts` plays the reveals, trios, misses and a win.
- `src/components/Game.spec.ts` deals against bots, reloads, and plays a whole game against Medium.
