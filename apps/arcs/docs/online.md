# Playing online

The site is a Next.js (pages router) and Convex app like `../hilt`'s, at arcs.place. `pnpm dev` serves it at localhost:3050. Its local Convex backend is on 3250 and 3251.

## Games and replays

- `replay.ts`: a game is its seed and the option index picked at every decision, bots' too. Its state is the game replayed through them.
- A game saved with `campaign` replays as a `Campaign`. [`bots.md`](bots.md) names the player behind each level.
- A campaign saved with `kit` plays Campaign Kit One. Buried Giant's CDN doesn't have the kit's cards, so `public/kit/` does, by the id of the card each replaces. `scripts/kitcards.sh` cuts them from the kit's Tabletop Simulator sheets, and `scripts/fatecards.sh` the new Fates'. `scripts/vaultcards.sh` cuts Lost Vaults & Fated Leaders' cards from its PDF. `src/kit.json` has their words. `node scripts/notes.ts` writes it from `rules/kit-one.md`.
- A whole campaign replays in about 15 ms.
- Bots pick on a clone with dice of their own. So a bot's random fallback can't change the game's dice.
- `convex/games.ts`: `decide` checks that the pick is for the decision the game waits on, and saves it.
- When a bot is up, `decide` schedules `bots`. That action picks for the bots up to the next person. `record` saves those picks unless the game has moved on.
- When a person's last action ends their turn, the game is `held` until they call `confirm`. They can still undo until then, unless the action showed them something hidden. No bot or other person moves while it's held. Choosing "End my turn" needs no confirm.
- As your turn begins, the decision box lists what changed for you since your last one (`src/recap.ts`). That covers your pieces, control, and agents in the Court, ambitions, the initiative, Power, and a campaign's Fates, Laws, and Regents. A Rival who lost 3 fresh ships to hits near you is in it too. The same list grows while you wait. At "End my turn", the box lists what your own turn didn't do, and the control and ambition places it changed. A line names who did something, with the rules' verb, only when the log does.
- A game saved with `undo` at "any" lets its only person take back any of their picks (`undoTo` in `src/replay.ts`). A second person makes it play as "turn". Nobody can undo a finished game.

## Engines

- `engines/<id>.js` is an engine that has been live, bundled from `src/frozen.ts` and named by its hash. Its first line names the commit. `pnpm freeze` writes it, its query in `convex/engines/`, and the lists of them. A freeze replaces the newest file if it was never pushed.
- A game's log says which engine made its picks from each number on (`engines` in `convex/schema.ts`). Games from before 2026-12-26 say nothing: the first engine made all their picks.
- To load a game, each earlier engine plays its stretch and hands on its board and its count of dice drawn. The live engine loads the board (`src/board.ts`), skips that many dice, and goes on (`src/stretches.ts`). So a game is still only its seed and its picks.
- A game changes engines at its first pick after a deploy. Until then its log stays as it was. Nobody can take back a pick made on an earlier engine.
- Convex can't `import()` in a mutation. So each earlier engine is an internal query in its own file, and a call loads only those its game needs. On the local backend, a 529-pick campaign took 31 ms a call with an earlier engine and 23 without.
- The page loads earlier engines the same way (`src/past.ts`), and draws their boards as the live engine's games. When an engine can't replay a game's picks, the page says the game can't be opened and shows how it ended. A long campaign's log takes about a second to build, once.
- A review skips a decision whose options the live engine would offer differently.
- `decide` and `undo` refuse a page built with another engine, and the page asks for a reload. Bots caught mid-turn by a deploy pick again.

## The board

- The site draws its own map, cards and pieces in `src/components/`.
- Each player's played card sits to the right of their board (`Played` in `Board.tsx`). On a phone it sits inside the board's right end. A row above it holds the gray crown of whoever takes the initiative next, and the tops of attached cards. Your hand is always above your own board. The action discard pile is a count at the end of the Supply row.
- The Court shows each card's image from Buried Giant's card CDN (`cardImage` in `components/Resource.tsx`, by its printed id). The image's alt text is the card's name and text from `court.ts`. The − and + in its header make the cards smaller or bigger by how many a row holds, and the browser remembers that (`courtWrap`). Until then a Court of 5 or more takes two rows.
- The left and right columns each have a + over a −, level with your hand, shown while the mouse is over the column (`useSize`). They make everything in the column smaller or bigger, and the browser remembers it (`leftSize`, `rightSize`). Clicked, the buttons hold still until the mouse leaves them. The columns are scaled with a transform, so an animation that measures the screen divides by `sized`.
- `node scripts/suits.ts` draws the action cards' faces into `public/suits/`: each suit's watercolor stripe, and its faint line drawing off the right edge. A Mandate has no drawing, and its stripe takes its owner's color. `/-/test/cards` shows them all.
- A card's name shows the card on hover. An option makes that wait for Alt. A card drawn as an image never waits. Faithful cards have no image, so they show their text. A token on the map shows the card that explains it. In a campaign, the token's state is the caption (`tokens` in `Map.tsx`).
- On touch, the first tap on a card's name in a button shows the card's preview. A second tap on the name while the preview is up goes through to the button. A tap beside the name goes through at once (`Tip.tsx`).
- A card's preview shows its errata and FAQ beside it, or under it on a phone. `node scripts/notes.ts` writes them to `src/notes.json` from the cards repo, by the id in the image's name. The page loads that file with the first preview.
- `describe.ts` says each option in words. Its `STOPS` holds what stopping does in each step, and the step's name for the prompt's header. A new step that offers `stop` needs an entry there. `components/Prompt.tsx` lists your options, except moves and battles. You pick those on the map. Its `ROWS` groups options that differ only in their last words into one row.
- To move, click a lit system, then a lit neighbor, and step the fresh and damaged ships. A battle steps its dice, starting from the default player's roll.
- Components offer some options too, as shortcuts: plays and seizes on the hand's cards, Influence and Secure on Court cards, spends on your board's slots, builds and repairs on your Flagship board's slots, and a lit system on the map. Only moves and battles need a component.
- Few people seize. So your turn opens on its actions, with "Seize the initiative…" as one option (`unseized` in `replay.ts`). Any other option saves two picks: not seizing, then that option. When Galactic Bards could declare first, the board asks about seizing on its own.
- Others' picks show one at a time, at the speed set in the lobby (`kit/speed.ts`). Cards, actions and rearranging take a full step. The rest take a third. On Slow they take two fifths, or two thirds if they change something. Slow's step is 2.4 seconds here (`STEPS` in `Board.tsx`). It also waits 0.8 seconds, up to 8, for each line that followed from the last pick, like a round's end. When what followed changed more than one place on the map, like a Crisis, the board steps through those places instead: 0.4 seconds each on Fast and 1.2 on Slow (`SCENE`). Your own picks take no time, except in a test game. A move takes 300 ms, while your ships fly ([`motion.md`](motion.md)). A roll of the dice takes 2.5 times as long on Slow. On Off, no dice are thrown, yours included.
- Under a battle's dice, "Odds" opens a table of the chance of at least so many of each symbol (`src/odds.ts`). It leaves out rerolls and cards that change a roll. Dice that could land more than 8 of a symbol skip some counts.
- At a Summit, you and a Rival trade offers in one box (`Haggle.tsx`) until someone takes one. The talk lives in `haggles`, one document for each pair in a Summit, and only people in a game read it during a person's turn at one. The log gets only the agreed trade, as a proposal and its answer: `games:strike` makes it between people. A bot's answer comes from `src/haggle.ts`, in a worker on its Rival's page. A bot makes 3 offers, then walks away for that Summit. Its first asks a lot, and the rest are good for both by its own count. Someone who's away gets a plain proposal.
- The dice picked for a battle lie on the map and change with their counts. A roll throws them up, spinning, before the board shows what they did. They look like flat, inked tiles and tumble as cubes (`src/components/throw.ts`). The dice and their counts stay on the map through any reroll until the last hit is assigned. Dice nobody picked here, like a bot's, fade in first. The engine logs each die's face (`die` in `game.ts`), and `dice` in `src/dice.ts` works out which dice are on the table after a reroll. `Roll` in `Dice.tsx` throws them. `throw.ts` draws them with a WebGL2 shader and no 3D library: rounded cubes with arcs-ttpg's textures, whose symbols it carves in. The symbols beside the counts are traced from arcs-ttpg's. An intercept's symbol holds the hits it lands (`interception` in the engine). Without WebGL2, cubes in CSS take their place, thrown the same way (`cssDice`). They also do for a week after the browser drops a context (`webglDropped` in `localStorage`). Chrome draws a dropped canvas as a white box. Each drop goes to the Errors tab, with the graphics chip and whether it came in the first frames. A click skips a roll. A browser that asks for reduced motion sees the dice already landed. `/-/test/dice` rolls any dice, and `?css` rolls the CSS ones.
- A reopened game resumes where you left it: each browser keeps how many picks it has shown, as `seen <game>` in `localStorage`. Picks that come in while the tab is hidden don't count as shown, and show again on return. A browser that never opened the game resumes after your own last pick. A line in the log marks the spot until you pick.
- The log, in the right column, says each pick in `describe.ts`'s words. Under each pick it shows what followed: the engine's log lines (dice, hits, captures, Outrage, scoring). `say` puts those in the site's words. `unsaid` drops the line that repeats the pick, and keeps an action the engine took as the only option. The engine doesn't log every kind: an automatic move, repair or influence still goes unsaid.
- The map lights the last pick's systems. Bots go by their seat's color.
- The map draws campaign tokens from arcs-ttpg's token sheets (`set.jpg` and `set-back.jpg`), as WebP in `public/tokens/`. It sizes them against cities as arcs-ttpg's templates do.

## The table

- The lobby's settings are the table's (`convex/lobbies.ts`). Everyone at the table sees them and can change them. Each person has their own name and speed.
- "Start a table" on the home page copies the settings of the last table you played at (`lobbies:copy`). "Last" is the newest of your tables that isn't archived.
- Every browser that sits in a game, or sets a name or a speed, has an account (`convex/accounts.ts`), found by the random id it keeps (`src/browser.ts`). It holds the name, the speed and each table's seat. `useAccount` copies those to `localStorage`, where the board reads them as it first draws. Card sizes and how far you've watched a game stay in `localStorage`. A name or speed nobody set stays unset in Convex.
- A passkey signs another browser in to an account (`convex/passkeys.ts`, with SimpleWebAuthn). The passkey carries the account's Convex id, so sign-in needs no name or email. The browser keeps `<account id>.<secret>` as `session` in `localStorage`, and the account keeps the secret's hash. Signing in adds the browser's own tables to the account, and drops nothing. Signing out goes back to the browser's own account. A browser that made its account and signs out starts a new one.
- Passkeys work only on arcs.place, for good: another domain would lock everyone out. In development they work on localhost:3050, and not at another machine's name. Playing never needs one, and no function but those of `accounts` and `passkeys` reads an account.
- The ✕ on "Your tables" archives a table for you: it moves to the Archived list until you bring it back or open it. Nothing is deleted, and the dashboard still shows its games. A reply in a chat there puts a dot on "Archived".
- Until a person picks, a started game's decision box has a "Change game settings" button. It takes everyone back to the lobby with the settings kept (`games:drop`). The game stays in the database, marked `dropped`, so feedback sent from it keeps its chat.
- A campaign or a Leaders & Lore game has a "Redeal" button there too. It drops the game and starts another at the table with the same settings and shuffled seats (`games:redeal`).
- A picked setup card belongs to one player count. When the count changes, the lobby shows Random, and the pick comes back with the count.
- People come before bots: a bot gives up its seat when a person needs it. A sixth person waits, and sits down once someone leaves.
- Closing a tab or going to another page marks you away at once (`players:leave`). Otherwise a person is away 30 seconds after their last ping. The lobby keeps them for 12 hours and says how long they've been away: friends open a table's link at different times. Starting the game includes them. Anyone can remove them, and the ✕ on your own row takes you off (`players:remove`). At a full table, someone new gets the seat of whoever has been away longest.
- "Add a friend" shares the link and makes the lobby wait for one more person (`lobbies.people`, how many it expects). If the last of them arrives while someone else is there, one of them presses Start. If nobody else is there, the Start button counts down 60 seconds, and then the server starts the game even if they've left (`games:fill` and `games:launch`). Changing a setting restarts the countdown, and anyone else arriving ends it. Start is off while the lobby waits. To start without someone, take their seat back with its ✕.
- `gameOf` (`src/lobby.ts`) turns a lobby's settings into the game they make, for the Start button, `games:fill`, and the home page.
- Once the game waits on a gone person, anyone else seated can replace them with Medium.
- "Your tables" also lists a lobby while it keeps you, with an ✕ to leave it (`players:held`). Its row shows who else is there, its settings, and its bots, live. `accounts.tables` marks it `lobby`, and a later visit drops it once the lobby no longer keeps you.
- `turn` on a game is the seat it waits on. "Your tables" on the home page lists the games between people that wait on you first.
- Someone who opens a running game watches it. They can take a bot's seat, or a gone person's once the game waits on it.

## Reloading after a deploy

- `src/version.ts` names the engine, by its id in `engines/`. It also hashes each online bot's picks along seeded games. The dev server skips Hard's hashes, which take seconds.
- `next.config.ts` bakes those and the git commit into both bundles. `/api/version` serves the live ones. Each new game saves them in `versions`.
- The site plays on Chrome from 110, Safari from 16.4 and Firefox from 115. An older browser gets a message in place of every page (`_app.tsx`). `instrumentation-client.ts` fills in `groupBy` for the oldest of those.
- `useUpdate` checks on focus and after each pick. A hidden tab reloads on any change, unless a feedback message is half written. When the engine changed under a visible game, a dialog stops the game until the player reloads. A finished game shows no dialog. A game that opens on an old page, like one left in the lobby, reloads at once.
- Convex goes live before the site: 6 seconds before, in one engine deploy on 2026-12-27. A page whose pick was refused in that gap checks every 2 seconds, and its Reload button waits for the new site. A page that gets a pick from an engine it doesn't have says "Updating…" and reloads by itself.

## The dashboard

`/-/dashboard` lists every game that wasn't dropped, with summaries in tabs. The Feedback tab keeps a dropped game's chat.

- Each day's game count shows its change from the same day last week. Today compares with last week up to the same time.
- Each game saves its `progress` (its act in a campaign, its chapter and the chapter's round) and each seat's `power` whenever a pick changes them.
- A game is `idle` until a person makes a pick. The list dims idle games.
- The `reviews` table holds each finished game's review: one document for everyone's lines, and one for each seat's marks. While someone plays, `useIdleReview` works out the lines and their own marks in one worker and keeps them in `localStorage`. At the end, up to 8 workers do what's missing and `reviews:save` keeps the result. Everyone after that reads it. A review from an older engine or bots shows with a "Recalculate" button. A phone finishes on its own only when 40 decisions or fewer are missing. A game with no review waits for someone to click "Review … plays".
- The `devices` table holds each person's device per game: window and screen size, pixel ratio, `pointer: coarse`, `hover` and the last pointer they used. `useDevice` saves it on arrival, after a resize and when the pointer changes. Games from before 2026-12-19 have no `progress`, `power` or device.
- Each game saves its `step`: what it waits on, like an action card (`follow`), pips to spend (`pips`) or a battle's hits (`hits`). The Games tab shows it for an abandoned game.
- `games:decide` times each pick a person makes, from the last pick by anyone. The seat's device keeps the seconds by `step`, in `paces`. They stay off `logs`: every viewer rereads the log on every pick.
- The Progress tab has four sections (`src/components/Progress.tsx`). Players gives each person with 2 games or a shared one a row, over the days. What brings people back splits everyone by their first game. Games draws each game to where it stopped, under the share still playing and over what it stopped at. Features draws each game with each option. A tick marks each build, from the first game started on it. Click one to split Games before and after it. A game with an error within half an hour of its last pick shows red. It reads nothing past `usage:games` and `errors:list`.
- The Live tab lists the unfinished games with someone there now and a pick in the last hour, however old the game is (`usage:live`). It asks again every 10 seconds while it shows. It isn't a live query, which would rerun on every pick and ping.
- An open dashboard gets the newest 50 games again every 10 minutes, while its tab shows. A hidden tab catches up when you come back to it.
- `usage:games` leaves out the browser tests' tables (`test-…`).
- The Bots and Devices tabs draw a mark per game (`src/components/Panels.tsx`). Opening Devices reads the logs of games from before picks were timed, for their average pace.
- Each browser keeps a random id in `localStorage` (`src/browser.ts`). Each device report carries it, so the Progress tab counts a person's games across tables. Games from before 2026-12-21 have no id. Each of their seats counts as someone new at each table.
- The Errors tab lists the errors that browsers, Next's server, and the bots reported, and counts the open ones. It updates live. Its games' links load once. Resolve hides one. Each report carries its build's time (`BUILT`). A report from a build made after the resolve reopens the error. A page left open on an older build only adds to its count.
- The `chats` table holds one feedback chat per game. The people seated at the game share it with the site's owner. "Send feedback" at the table opens it, and so does "Your feedback" under the table on the home page. A gold dot on each means a message you haven't read, from the owner or from others at the table. Closing the chat at a table, or opening it on the home page, marks it read for your seat (`seen`). Someone watching has no chat.
- Each message keeps the pick its sender had on screen. A 👍 or 👎 at a game's end saves on its click, as a message with no words.
- The Feedback tab lists the chats, the latest first, and updates live. The names and devices load once. It counts those where a player had the last word. Resolve takes one off the count without a reply, until someone says more. Edit changes your newest message. `pnpm feedback` prints the chats waiting for a reply, and `--reply` sends one.
- `bash scripts/pull.sh` replaces the local database with production's, for work on the dashboard. It leaves out `accounts`. The browser tests add their own games to the same database, so run it again after them. It deletes every local game.
- The dashboard's queries and mutations check that you signed in with a passkey to the account that Convex's `OWNER` env var names (`convex/owner.ts`). Anyone else sees only a sign-in line. The browser that made the account has to sign in too. A local backend with no `OWNER` lets anyone in. `localStorage.session` starts with a browser's account id, before the dot. `pnpm exec convex env set OWNER <id> --deployment visnup:arcs:prod` moves the dashboard to another account.

## Test pages

`/-/test/*` pages are diagnostics.

- `/-/test/game?seed=n` replays a game of Medium bots. `&at=` stops at a decision, `&seat=` picks whose view it is, `&speed=` sets how fast plays show, and `&campaign` plays a campaign. `&kit` plays it with Campaign Kit One, and `&halls` adds the kit's new Fates. A base game takes `&leaders`, `&lores=`, `&vaults`, `&artifacts`, `&politics=` and `&feature=`. `&players=` and `&card=` set the count and the setup card.
- `/-/test/tokens` lays out every token, `/-/test/cards` every card and `/-/test/planets` every planet.
- `/-/test/ships` packs an example into every gate and planet system: mostly common mixes from Medium's games, with a few of their fullest systems. `?out=2,5` takes clusters out of play, `?counts` draws each kind of ship once with its count, and `?boxes` outlines the fleets. `src/components/Map.spec.ts` compares the page with the screenshots beside it, taken on a Mac: plain, with two clusters out, and with counts. `/-/test/crowds` shows each of the most crowded systems from 280 of Medium's games as it was. `scripts/crowded.ts` finds them.
- To rearrange resources, you drag them between slots in the decision box (`src/components/Swap.tsx`). The ones between shift toward the gap, as far as the first empty slot. Tapping two slots swaps them. Your board follows, and undo takes back one move at a time. Nothing goes to the server until you press Keep. `/-/test/arrange` has cases to try.
- `src/components/arrange.ts` places the ships and tokens in a system with rivals, or one too full for its fleet's usual block. Each fleet is a block that faces its biggest rival. The blocks move at random to the spots that score best. A system starts from its last arrangement, so its fleets stay put as ships come and go.
- `/-/test/arrows` draws the move arrows.
- `/-/test/turns` shows those lists for every turn of a 5-player game, from `?seat=`.
- `/-/test/decisions` draws the decision box for every kind of option that random games reach in 10 seconds. `?kind=build` shows 24 decisions with that kind. `?seed=2` plays other games, and "More boxes" goes to the next seed.

## Share cards

- `Share.tsx` writes a page's preview tags. Previews don't run JavaScript, so `getInitialProps` gives `/<table>` and `/<table>/<n>` their names on the server. The CDN keeps those pages until the next deploy.
- `/api/card?table=` draws a table's card: its board, its name, the kind of game, how far it got, and each seat's name and Power. `&n=` draws its `n`th game. Before a game, it shows who's in the lobby. A card is cached for a minute.
- `src/components/art.tsx` draws the board. It renders `Map` to an SVG and draws that with `sharp`, without a browser. `sharp` doesn't know `color-mix` or CSS variables, so `art` works those out first. It drops the map's words, since the server has no fonts. A table with no game yet gets the board of a quick bot game, base or campaign. So does one whose board can't be drawn.
- `node scripts/share.ts` redraws `public/share.jpg` for the site, which is the home page's sky, and `public/share-title.png`, the title on the tables' cards. They're saved images, since the server has neither Optima nor Avenir. The other words are in Geist, the font `next/og` comes with.

## Look

- The game sets FM Bolyar Pro for titles and Neue Kabel for text (arcs-ttpg's `assets/Fonts`). Those are commercial fonts. The site doesn't serve them.
- Optima Bold in caps (`font-display`) and Avenir (`font-sans`) are the nearest that ship with Apple's systems. Marcellus SC, a free web font, is the user's other favorite for titles.
- Icons are Phosphor's duotone ones, in `components/Resource.tsx`.
- `globals.css` holds the shared classes. `.panel`, `.seat` and `.glass` are the three glass surfaces. `.label` is a small-caps heading. `.tip` underlines text that has a tooltip. `.count` is an icon beside its count. Buttons are `primary`, `quiet`, `option` or `zoom`.
- Text is white at three strengths: `opacity-75` for secondary text, `opacity-60` for faint and `opacity-50` or `opacity-40` for empty or gone. `text-2xs` (11px) is the smallest HTML text.
- Corners: `rounded-xl` for a panel or a card's tooltip, `rounded-lg` for fields and blocks inside one, `rounded-md` for text bubbles and `rounded-sm` for a clickable row's hover. A button's is 0.5em, so it scales with its text.
- Spacing: `p-2` in the board's side columns, `p-4` in a floating panel and `p-6` in the home page's and lobby's. Sections sit 12px apart, and 8px separates a heading from what's under it. Lengths in `em` are only for cards, which scale. In a row of counts, 2px separates an icon from its number, 8px separates two counts and 4px separates a label from the first.
- `Piece` in `components/Resource.tsx` draws a piece by its `shape` (`components/seats.ts`): an Imperial ship has its own shape, and Blight is its token. The words follow the cards: "Blight" and "Blight Trophy", never a ship.
- People pick their color in the lobby. `players.color` holds the wish, and the account and `localStorage` keep it for the next table. `games.start` saves each person's on their seat, and whoever sat first keeps a color two people want. A seat without one gets its own number's color, or the first one free (`src/colors.ts`). A campaign has no pink: its Conspiracy tokens don't.
- The keyboard's keys go by where they sit, so other layouts work (`components/keys.ts`, `Canvas.tsx`).
  - WASD, X, and the arrows move the map. `-`, `+`, and `0` zoom and fit it.
  - The dashed hint about the map lists the lit systems when clicked, for a move, its destination, and a battle.
  - Enter and Space press the button that's all there is to do: "End my turn" once you're out of actions, "Start the next chapter", or "Continue". They leave a move, a battle, and a reroll alone. A button that Tab reached gets the key instead.
  - Cmd+Z or Ctrl+Z is the undo arrow. A second press takes back the pick that the first one shows.
  - Escape leaves a system or an earlier pick. With none of those, it folds the decision box.
- `components/seats.ts` holds the seats' colors and names. `SEATS` and `tint` are CSS variables that `Board` sets to the game's colors. What a color alone can't draw reads the `Colors` context: names, ship prints, and Conspiracy tokens. A heading in your own color uses `text-accent`: the board sets `--accent` to your seat's color.

## Deploy

- `vercel.json` deploys Convex (project `arcs`, production `accurate-peccary-135`) with the site (Vercel project `arcs`) from `main`.
- Vercel's `CONVEX_DEPLOY_KEY` must keep its `|`. As `%7C`, the build fails with "Please set CONVEX_DEPLOY_KEY to a new key".
- Setting it from the CLI works. The command passes the key straight from Convex to Vercel:
  `vercel env add CONVEX_DEPLOY_KEY --environment production --sensitive --force --yes --value "$(pnpm exec convex deployment token create <name> --deployment visnup:arcs:prod)"`
- A bare `production` argument makes `env add` ignore piped input and prompt.
