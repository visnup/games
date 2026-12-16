# Playing online

The site at fives.visnup.com is a Next.js (pages router) and Convex app. `pnpm dev` runs both. Locally it runs against an anonymous local Convex backend (`CONVEX_AGENT_MODE=anonymous`). `.claude/launch.json` starts it that way.

`vercel.json` deploys Convex to production as part of Vercel's build. Vercel's production environment holds the `CONVEX_DEPLOY_KEY` for Convex project `fives` on team visnup.

Other players' hands aren't hidden from their browsers. The site is for friends.

- `src/replay.ts`: a game is its seed and every play made in it. A play is a card by its place in hand, and whether it's face down. A game's state is the game replayed through its plays. Bots decide for their seats as they come up: `face up` (Easy), `default` (Medium) or `learned` (Hard).
- `src/hard.ts` loads `src/packed/model.ts`: the model as base64 that Convex can bundle.
- `src/packed/rollout.ts` is the model's 50-tree rollout version. The review's workers, `bench.ts`, `puzzles.ts` and `verify.ts` load it. [`bots.md`](bots.md) says how to pack both.
- `src/review.ts` plays out every option at each decision with a choice. It makes the "How you played" report at a game's end. `src/components/Review.tsx` runs it in a web worker per core.
- `src/read.ts` holds `reason`. `reason` walks `STEPS` as `heuristic` does. It names the cheat sheet's rule that picks Medium's play. The Hint shows it.
- `src/pages/learn/` serves the README as `/learn`, with the cheat sheet, the flips and the puzzles.

## The board

`src/components/Board.tsx` draws the table as a 3×3 grid. The trick sits in the middle, with each card toward its player. The seats go around it, with you at the bottom.

- A hand's scores hold the playback until you continue.
- When you follow, each card that would take the trick shows your total after it. The card under the pointer says what it does.
- The lobby's "Count cards for me" makes the total solid when nothing unseen can beat the card. It also marks the colors each player has shown they're out of.
- The game sweeps a finished trick to its winner's seat before the next. A hand's tricks stay in the seats while its scores show.
- The arrow keys, Enter, F and H play from the keyboard.
- Face down turns every card that can be one into a magenta 5. F and a long press flip one card.
- Motion is CSS keyframes in `src/styles/globals.css`. `prefers-reduced-motion` turns it off.

Tailwind under Turbopack can miss a class you add while `pnpm dev` runs. Restart the dev server before you decide a class doesn't work.
