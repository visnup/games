# Playing online

The site is a Next.js (pages router) and Convex app copied from `../monopoly-deal`. `pnpm dev` runs both. The engine still runs on Node alone. The app's packages are only for the site.

- Locally, the site runs against an anonymous local Convex backend (`CONVEX_AGENT_MODE=anonymous`). `.claude/launch.json` starts it that way. That backend needs no Convex account.
- Vercel's build deploys Convex to production through `vercel.json`'s `buildCommand`. Production is hilt.visnup.com, from `main`. `CONVEX_DEPLOY_KEY` lives in Vercel's production environment.
- `vercel.json` names the framework. `.vercelignore` keeps `dataset/` out of CLI uploads.
- The site doesn't hide other players' hands from their browsers. It's for friends.

## The code

- `src/replay.ts`: a game is its seed plus every decision made in it. The decisions are the Favor holder's chip, each play or pass, and each discard on passing. The game's state is the game replayed through them, stopped at the next decision nobody has made. Bots decide for their seats as they come up: `first default` (Easy), `default` (Medium) or `learned` (Hard, `hard.ts`).
- `replay()` takes its `settle` wrapper back off the game it returns. Otherwise the game's clones would settle it instead of themselves.
- `src/review.ts` writes the "How you played" report at a game's end. It plays out every option at each decision a player made. It plays each option on 400 deals of the cards the player couldn't see, or 200 with Hard bots. Each bot plays at its level.
- `Review.tsx` splits the review across a web worker per core (`review.worker.ts`). Hard bots there play the 200-tree model in `src/packed/rollout.ts`. That model is 181 KB gzipped. Only the worker loads it, and only for a game with a Hard bot. After adopting a model, run `node ../../packages/kit/pack.ts dataset/model-<name>-200.json src/packed/rollout.ts`.
- `src/hard.ts` loads `src/packed/model.ts`. That file holds the model as base64 that Convex can bundle. After adopting a model, run `node ../../packages/kit/pack.ts dataset/model-<name>.json` to rewrite it.
- `learned.ts` reads JSON models through `process.getBuiltinModule`. It finds `src/packed/model.ts` lazily. Convex's bundler can't take `node:fs` or `import.meta` at load.
- `convex/`: `players` handles the join and ping. `games` holds the seed, the Favor's first seat and the seats. `decisions` holds every choice in order and whether a bot made it. `games.decide` checks a choice by replaying with it. Then it plays the bots up to the next person. Clients replay the log themselves.
- `src/components/`: `Game` joins and shows the lobby. `Board` shows the table and the prompt. Playwright specs sit next to the components.
- `src/pages/learn/` serves the README as `/learn`, with a cheat sheet, the cards and the puzzles.
- `src/read.ts` is what the board tells a player. `standing` gives the lowest force card that takes the lead, counting the tie-breaks. `leaders` gives the cards in hand that do. `gamePoints` gives who a chip would win the game for. `advice` is the Hint: Medium's move and its rule in words.
- A click or a released touch plays a card at once. Only a Bait with more than one card to take back asks which. The arrow keys, Enter or Space, P and H play from the keyboard.

## Turbopack

`next dev` under Turbopack goes stale in a long session. A new Tailwind class shows on the element with no CSS rule for it. Or a new export renders as "Element type is invalid … got: undefined". Restart the dev server.

We already use `@tailwindcss/postcss`. That's the fix for [tailwindcss#20581](https://github.com/tailwindlabs/tailwindcss/issues/20581). Others report the rest unsolved: [next.js#90034](https://github.com/vercel/next.js/discussions/90034).
