# Online

A Next.js (pages router) and Convex app like `../arcs`'s. It serves crown.visnup.com. The site draws the published game's art from `public/art/`.

## Deploy

`vercel.json` deploys Convex with the site. The Convex project is `old-kings-crown`, and its production deployment is `clever-roadrunner-887`. The Vercel project is `old-kings-crown`. Vercel's `CONVEX_DEPLOY_KEY` came straight from Convex, as in `../arcs/docs/online.md`.

## Games and replays

- `convex/games.ts` is arcs' without Leaders or campaigns. A game is its seed and every decision's pick.
- `decide` checks that a person's pick is for the decision the game waits on.
- When a bot is up, the `bots` action picks for the bots up to the next person. Bots are Medium (the default) or Hard (`search()`).
- `src/replay.ts` replays a game from its seed and picks. Bots pick on a copy with dice of their own. Their random picks don't change the game.
- `undoTo` lists the picks a player may take back. Those are their own picks since the last pick that showed something hidden, with only bots between. A shuffle, a draw, a Kingdom Card, a revealed card and the Bids each show something hidden.
- `src/describe.ts` puts decisions and options in words. `cardName` hides other players' face-down cards. `history` hides others' Bids, placements and tie-break cards.

## The board

- `src/components/Board.tsx` draws the table on a `Canvas`. The table holds the Great Road, the Regions on the board's window with their Heralds, Supporters and cards, the Councils, and the seats in turn order.
- Your hand sits over the canvas's bottom. The decision and a log sit beside it.
- A card is a cell of its sheet, picked with `background-position`.
- A decision's cards and Locations glow on the board. Clicking one picks it. Placement groups its options by card. To place, click a card in hand, then a Region.
- `src/components/Canvas.tsx` pans by scrolling or dragging. It zooms by pinching, Shift-scrolling or its buttons. A trackpad pinch arrives as a Ctrl-wheel, and in Safari as gesture events.
