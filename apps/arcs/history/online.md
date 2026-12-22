# Online

## Changes

- 2026-12-05: the site was titled Arcs, and the Court began showing each card's name and text.
- Fonts: Copperplate was too ugly for titles.
- `CONVEX_DEPLOY_KEY`: a copy and paste twice turned its `|` into `%7C`.
- 2026-12-13, the end-game review (`review.ts`): Hard's models in the reviewed seat cost 3.2× Medium there, with options racing in both. Cutting both models to 300 trees for the playouts saved 10% of the /bison review's time, and 200 trees saved 25%. Those cut models matched the full model's pick in 93 to 95% (300) and 90 to 92% (200) of the seat's decisions. They changed 6 of the review's 90 cost marks, and replaced the top cost. The review kept the full models.
- 2026-12-15, from the online TODO:
  - The Court discard pile shows its face-up cards in one overlapping row, newest on top. In simulated games the biggest pile had a median of 5 to 8 cards, and 18 at most.
  - Split Discard Piles (rule 22.8) is a lobby option, on by default. Sims keep one pile.
  - Ships draw one icon each, with no counts. A first try circled them around the system like fish, each ship keeping a direction as it moved. The user preferred tight parallel rows, as on arcs-ttpg's table: each seat's fresh and damaged ships group apart, four abreast, heading across the wedge. Each seat's fresh ships wear its screen print, cut from SCPT_Matt's Arcs Beyond the Reach PnP textures for Tabletop Playground.
  - Glass on the log's sticky headers was tried and reverted.
- 2026-12-15, the map's ships and a render pass:
  - Ship counts are a map option, on by default. Each seat's fleet packs as one block, the smallest fleet nearest the planet, with every other fleet heading the other way. Planets by 3 and 9 o'clock head their fleets in and out, so ships don't fall straight down or up. Squaring fleets by size was tried and reverted.
  - A Summit's proposal count leaked from a bot's clone into the real game, since clones share their tasks' arrays. Campaigns the bots played didn't replay from their log: 6 of 6 seeds broke between decisions 77 and 214.
  - A Map render took 79 ms in production React, re-deriving every border, rift and packing. Remembering them took a repeat render to 1.4 ms, with byte-identical output.
  - The log showed only the last 150 picks. It shows them all now. Two changes kept a server update cheap: unchanged entries keep their objects, and `who` depends on the names' contents, since every update brings new arrays. At 1,000 picks an update's log render fell from about 95 ms to 11 ms in dev. Either change alone left it at about 90 ms.

## How it started (moved from TODO.md on 2026-12-09)

Started on 2026-12-05: a Next and Convex table with original visuals, replaying a seed and its picks. A whole game plays through against Hard bots. It went live at arcs.visnup.com the same day. Next:

- Undo: since 2026-12-07 you can take back any of your picks since the last one that drew something hidden (a die, a shuffle or a Court card), past bots' picks but not another person's. The log marks each with "Undo to here".
- Hints: since 2026-12-07 a Hint button names Medium's pick, or `fated`'s in a campaign. Hard's pick needs its search, which takes seconds.
- Put decisions on the play area where they take effect, like moves and battles on the map. Since 2026-12-07, Court cards have their own Influence and Secure buttons. A resource you can spend pulses on your board, and a click spends it. A click on a card in your hand lists its plays under the hand. The prompt still lists all of these too.
- Chapter scoring: since 2026-12-18 the "Chapter N scored" box shows a table. It lists each player's Power before, what each ambition gave them, and their Power after. `/test/game?players=4&seed=8&at=115&then=135&seat=0` shows three ambitions scoring.
- Battles: since 2026-12-18 a panel in the decision box shows who attacks whom, each side's pieces and the dice. The map dashes the system's control border in both colors. A run of hits is one choice per outcome. The panel shows the pieces as the dice landed while you assign them. A reroll is two steppers.
- Catapult moves: since 2026-12-18 a Catapult's next leg asks "Keep moving?". It explains the Catapult, lights the systems the ships can move on to, and offers to stop at the gate.

- Reloading open pages after a deploy (2026-12-19). A page compares the versions it was built with to `/api/version`'s. Only a change to its kind of game's engine forces a reload. I hash the engine's behavior, not its source: today's cleanup touched `game.ts` without changing a replay, and a source hash would have reloaded every page. Tested locally by faking `/api/version`'s answer.
- Convex I/O (2026-12-20, 0ec61d1): each game's log moved from a `decisions` row per pick to one `logs` document. A row costs 134 bytes a pick (`getConvexSize`). The document costs 117 bytes plus 10 a pick, about 13 times less I/O for a long game. I backed production up to `dataset/production/2026-12-20` first. `games:pack` packed all 271 games with picks, and each log matched its rows. Six games from before launch that no longer replayed were deleted. On 2026-12-22 I checked production: every game with picks had a `logs` document, and the 8 games without one returned no picks through the fallback either. So I dropped `pack`, the fallback and the `decisions` table from the schema. I dropped `backfill` too: the 161 games without `progress` are all from before 2026-12-17 and don't replay. And I dropped `named`: no unfinished game has a seat missing a name its player has.
- Server errors (2026-12-20, e09061f): `decide` rejects a choice that isn't an option, and `play`, `start` and `undo` throw `ConvexError`s. Clients used to see only "Server Error". 12 of the day's 15 errors were those, in 5 games that each went on.
- Seats and people (2026-12-21): a browser keeps its player id per table in `localStorage`, where it used `sessionStorage`. A closed tab or a later day used to join as a new person, or as a watcher. The dashboard counted each of those as a new person: 334 of about 340 "people" had played 1 game. Device reports now carry the browser's id, and the Players table counts by it.
- Tab title and links (2026-12-21, ca8c5f3, 7a9dc15): a table's tab title says "Your turn", "Waiting on X" or "Game over". The home page has a title and description for search. The home page, the lobby and the log's header link the rules at buriedgiant.visnup.com/arcs.
- Secret Fates (2026-12-21): the log shows another seat's Fate pick as "Choose a Fate" until the last seat picks (21.6.2). The engine already revealed them together, and the bots pick from a fixed list.
- Favors (2026-12-21): each seat shows the Favors it holds beside its Captives, in each owner's color. Call to Order's force says how many Favors it returns.
- Preflight in the build (2026-12-21): Vercel's build runs `pnpm preflight` before `convex deploy` and fails if a live game breaks.
- Feedback (2026-12-20): "Send feedback" in the log's header, and "How was it?" with 👍 👎 at a game's end. Each saves to the `feedback` table with its game, seat and the pick on screen. The dashboard's Feedback tab links each to `/<table>/<n>?at=<pick>`, which opens the game at that pick, beside the sender's device. No third-party script: a hosted widget can't link a report to its replay.
- 2026-12-20, the campaign pieces the board didn't draw. The ambition boxes show the Believer's Ideal, the Commonwealth's marker and the Sponsored token, with arcs-ttpg's token art. The map shows the Prepared Hammer token. A seat's Fate line shows the Faithful stack's size, the buildings on Breaking Worlds and Commonwealth membership. At 2 players the boxes' resources came from the base game's out-of-play planets. In a campaign they come from the Imperial clusters now.
- The sky (2026-12-22): the landing page and a new table's lobby draw a sky behind their panel from the map's pieces: a planet of each resource in its colors, the gates' nebula at half its contrast, and their stars. `_app` keeps it mounted from one page to the next, so it fades in once.
