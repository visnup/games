# arcs

A simulator of Arcs for 2 to 5 players, the base game with or without Leaders & Lore. Campaigns are for 2 to 4. Cole Wehrle designed Arcs. Leder Games published it. Buried Giant Studios owns it now. Node 26 (`.node-version`) runs the TypeScript directly. The engine has no dependencies beyond `kit/rng.ts`.

The rules are Buried Giant's rules library, copied into `rules/rules.yml` and `rules/faq.yml` from [buriedgiantstudios/rules](https://github.com/buriedgiantstudios/rules) at d9915d3 (2026-02-11). That's the third base printing plus the pending fourth-printing changes. The library numbers its rules, and rules.buriedgiant.com serves the same text. Prettier skips `rules/`. That way an update diffs cleanly against upstream.

## Where things are

Read the topic's doc before working in it.

- [`docs/engine.md`](docs/engine.md): the base game's data (`map.ts`, `cards.ts`, `court.ts`, `leaders.ts`), the engine (`game.ts`) and the rules tests.
- [`docs/bots.md`](docs/bots.md): Medium (`players.ts`), Hard's models (`learned.ts`, `hard.ts`), the searches (`search.ts`, `campaign-search.ts`), the sims, the league and the rounds that fit the models.
- [`docs/campaign.md`](docs/campaign.md): the Blighted Reach (`campaign.ts`, `fates.ts`), Campaign Kit One, the campaign's Medium (`fated.ts`), and the scripts that measure Fates (`campaign.ts`, `act.ts`, `funnel.ts`).
- [`docs/online.md`](docs/online.md): the site at arcs.place. It covers replays, Convex, the board's components and the deploy.
- [`docs/motion.md`](docs/motion.md): how plays move on the board, and what has no motion yet.
- `TODO.md` is the plan and the known gaps.
- `HISTORY.md` indexes `history/`: what was tried and measured, by topic. Read a topic's file before a speed pass or a change to the search or the models. New results go there. The docs say only how things stand.
- `RULINGS.md` holds the engine's readings of the rules: the user's rulings, the FAQ and errata it follows, the readings nobody has confirmed, and the rules not in the engine yet. Add each new ruling there.
- `node scripts/lookup.ts BC09` prints everything the repo has on a card or a rule: its words, FAQ, rulings, engine lines and tests. Start an audit or a fix there, and read whole files only for what it lacks.
- `src/blocks.ts` lists what takes options away without a trace, with the line the board shows for each. A card whose record has a `cannot` or a `guards` gets a line from its own words. Add a row for anything else that stops something, or for better words. `scripts/fuzz.ts` checks the lines.
- The `ruling` skill rules on a question from the published texts: `rules/prompt.md` is what the agent gets, and `rules/corpus.md` is every text it may use.
- `rules/five.md`, `rules/kit-one.md` and `rules/kit-three.md` are transcripts of the print-and-play PDFs: the fifth player, Campaign Kit One, and Lost Vaults & Fated Leaders. [`docs/beyond-the-reach.md`](docs/beyond-the-reach.md) lists every release and what the engine has.
- `README.md` describes the online game and how to run it. `GUIDE-BASE.md` and `GUIDE-CAMPAIGN.md` are the strategy guides for players.

## Commands

- `node --test 'src/**/*.test.ts'` runs the rules as tests.
- `pnpm dev` serves the site at localhost:3050 (`arcs` in the workspace's `.claude/launch.json`). Its local Convex backend is on 3250 and 3251. `pnpm test` runs the node tests, then the Playwright specs in `src/components/Game.spec.ts` against `pnpm dev`.
- `node scripts/sim.ts --test <player>` plays base games. `node scripts/campaign.ts --test <player>` plays campaigns.
- `scripts/bench.ts`, `scripts/hardbench.ts` and `scripts/campbench.ts` time games on one core and hash their results. A speedup must leave the hash alone.
- `scripts/round.sh N` runs action round N. `node scripts/status.ts` shows its progress at localhost:3051. `node scripts/runs.ts` shows the newest campaign runs at localhost:3052.

## Live players

People play at arcs.place since a Reddit post on 2026-12-18.

- A push to `main` goes live at once, Convex included. Batch pushes.
- A saved game is its seed and the option index of each pick, in stretches by the engine that made them (`docs/online.md`, Engines). Each stretch replays on its own frozen engine in `engines/`. So a rules change can add, drop or reorder options without breaking a game. Never edit or delete a file in `engines/` or `convex/engines/`: saved games need it for good.
- After committing a change to the engine, run `pnpm freeze` and commit what it writes. Vercel's build fails if the newest frozen engine isn't this checkout's. When a change adds, renames or drops a field of `Game` or `Campaign`, an older board won't load until `ADDED`, `DROPPED` or a conversion in `src/board.ts` covers it. A field that changes meaning needs a conversion too, and nothing catches that one.
- Every engine that goes live uses up space for good. Convex caps a deployment's code at 230 MB, and we know no way to raise that. Each engine takes about 0.4 MB. At the cap, old games would have to stop opening. They should open for as long as possible, so freeze as rarely as you can:
  - Batch engine changes on the `next-engine` branch, and put as many as you can into one freeze. A bug that breaks live games can go alone.
  - Before the first engine change after a freeze goes live, start the branch: `git fetch origin`, then `git switch -c next-engine origin/main`. If `next-engine` exists, switch to it. Delete it once its engine is live on `main`.
  - Changes that leave the engine alone go to `main`. Merge `main` into `next-engine` after each one.
  - Before the freeze, bring me every open ruling that could change the engine, and wait for my answers. Ask what else should go in.
  - When you ask to push, say whether the push adds an engine and what's in it.
  - A freeze replaces an engine that `origin/main` doesn't have. Refreeze as often as you like before a push.
- `bash scripts/release.sh check <seed>` runs every check before a push: rules tests, preflight and the browser tests. With a new engine it also runs the fuzz and `compare.ts` (`docs/engine.md`). Give it a seed that `history/rulings.md` doesn't list. Commit first, and don't edit the checkout while it runs. Fix what it finds before the push. `bash scripts/release.sh push` then pushes, waits until it's live, and runs the smoke test. Going from the decision to live should take 8 minutes.
- Before pushing an engine or rules change, run `pnpm preflight`. It has this checkout take over production's live games, with its bots playing any bot turn that's up. A game is live for 48 hours after its last pick, or 7 days with two or more people. It reads only those games, through `games:live`. Vercel's build runs it too, before `convex deploy`, and fails the deploy if a game breaks. `scripts/export.ts` checks a whole export the same way.
- Convex is on a paid plan since 2026-12-19, after database I/O passed the free plan's 1 GB a month on 2026-12-18. I/O still costs money. `games:get` reruns for every viewer on every pick, and reads the game's whole log. Don't add reads to `games:get`, and keep admin pages off live queries.
- Keep the Convex schema tight and idiomatic. Performance and database I/O come first. Next come plain meaning and simplicity. Before adding a table or a query, try to put the data on a document a query already reads. Names, for example, live on a game's seats.
- `/-/dashboard` lists the games for its owner, signed in with a passkey, with summaries in tabs. Its Errors tab lists the errors from browsers, Next's server and the bots, each once with its count. Resolve one once it's fixed: a report from a newer build reopens it. `pnpm errors` prints the last day's open ones.

## Conventions

- Check a UI change at three window sizes: 1500×900 (a typical desktop), 1280×700 (a short one) and 411×732 (a phone, in portrait). They come from the 60 devices in finished games on 2026-12-26: 65% desktops and 35% phones. Height is what desktops run short of: 9 of 29 people had less than 800 px.
- Line text up. Labels, names, and values in a column share one left edge, and so do the dots or icons before them. That holds across boxes with different padding: a heading, a field, a button, and an open menu over the row it came from. Outdenting the box is often the fix: a negative margin as wide as its padding and border lets the box stick out and puts its text on the line. When a row has no icon, keep its place so the text still lines up. Text on one line shares a baseline, across fonts and sizes, and icons sit on it too. Measure the edges and baselines in the browser: a few pixels off shows.
- After changing how `Sky.tsx` looks, redraw the site's share card. With `pnpm dev` running, run `node scripts/share.ts`. Look at `public/share.jpg`, and commit it. The server draws the tables' cards, so those follow the map on their own. It can't read `globals.css`: a new CSS variable or a color from a class in the map needs a matching edit in `src/components/art.tsx`.
- When you mention a card, in docs or in a reply, link it to `https://buriedgiant.visnup.com/arcs/c/ARCS-<id>`, by the engine's id: [Merchant League](https://buriedgiant.visnup.com/arcs/c/ARCS-F302), [Court Enforcers](https://buriedgiant.visnup.com/arcs/c/ARCS-BC14).
- The bots have a second goal beside the guide: to play challengingly, interestingly and for fun with people online. Bot work weighs how a bot plays for a person, along with its win rate. That covers its speed, whether its moves make sense, and Summits with people.
- People's numbers are a gut check. They're Haunt Roll Fail's count of about 200 finished campaigns, from a BGG post of 2026-05-13. `PEOPLE` in `scripts/reality.ts` holds them. BGG blocks automated fetches. Read them from `reality.ts`. One group's 31 campaigns at 4 players, from [r/Arcs](https://www.reddit.com/r/Arcs/s/NfPhrDBMho), are a second gut check. The campaign guide quotes them. `PEOPLE` doesn't hold them.
  - Never fit a bot to them. Never reject a step for adding wins. Judge a rule by the card text, and a bot's choice by whether a good player would make it. That holds for every hidden choice too: the Portal, the Haven and its Rumors, and the Conspiracies.
  - A bot that wins because its Rivals leave it uncontested is a real problem. The fix goes in the Rivals' play.
  - Keep people's numbers out of the tools that find bot weaknesses, like `funnel.ts`.
  - When a Fate or rule dominates among bots, say "among bots" in the guide. Set people's numbers beside it, and name what about the bots makes it easy. Bots won 61% to 66% with the Conspirator, for example. People won 39% against a fair 29%.
