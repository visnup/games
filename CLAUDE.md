# games

A pnpm workspace of game simulators: `apps/monopoly-deal`, `apps/hilt`, `apps/fives`,
`apps/battleship`, `apps/arcs`, `apps/old-kings-crown` and `apps/trio`. Each has its own
`CLAUDE.md`, `README.md` and `TODO.md`. Node 26 runs the TypeScript directly. The root's
`.node-version` pins it, linked into each app for fnm. Each Vercel project's Node setting
matches. pnpm is the root `packageManager`, and Vercel reads it too. Install once at the root
with `pnpm install`. Run an app's scripts from its own directory.

- The toolchain lives once, at the root. That's its `devDependencies` (TypeScript, ESLint,
  Prettier, Playwright, Tailwind, concurrently, esbuild, jsdom, vercel), `eslint.config.mjs`,
  `.prettierrc.json`, `.prettierignore` and `tsconfig.base.json`. Each package's
  `tsconfig.json` extends the base. An app's `package.json` lists only what it runs.
- At the root, `pnpm lint`, `pnpm check` (tsc) and `pnpm test` run in every package.
  `pnpm format` runs Prettier over everything. Playwright starts each app's `pnpm dev`, Convex
  included, unless it's already running.
- `packages/kit` is what the apps share, imported as `kit/<file>.ts`. The Next apps list it in
  `transpilePackages`.
  - `parallel.ts` and `worker.ts`: seeded chunks over a worker per core.
  - `rng.ts`: the seeded generator and `shuffle`.
  - `playwright.ts`: each app's Playwright config, by port.
  - `trees.ts`: LightGBM trees as typed arrays and base64. `pack.ts` packs a model's JSON into
    `src/packed/`.
  - `markdown.ts`: the README tables that `charts.ts` draws from.
  - `readme.ts` and `learn.css`: the README as the `/learn` page, and pieces of it for the
    trainers.
  - `status.ts`: a round's status page. Each app's `scripts/status.ts` configures it.
  - `chime.ts`, `speed.ts` (how fast others' plays show), `table.ts` (the markdown table header
    scripts print under) and `words.ts` (table names).
  - `players.ts`: the Convex `players` table and the functions that seat people at a table.
  - `seat.ts`: the lobbies' React hooks for a tab's seat, your name and who's at the table.
  - `common.css`: the styles fives, hilt and monopoly-deal share.
  - `pin.ts`: pins the point you click on a review's chart.
  - `log.ts`: finds the decision that wrote a line of a game's log.
  - `charts.ts`: writes the SVGs that each app's `charts.ts` draws.
- A file moves to the kit once it's the same in every app that has it. These are still copied,
  and drifting: `round.sh`, `learn.py`, `Game.tsx`, `Review.tsx` and the rest of `convex/`. The
  kit has `Game.tsx`'s seat hooks and `Review.tsx`'s chart pinning.
- Change an engine freely. Online games in progress don't block a rule or decision change. Old
  history and datasets matter only when the change means rerunning a baseline. arcs is the
  exception: people play it live since 2026-12-18 (its `CLAUDE.md`).

## Deploys

- Each app but trio is its own Vercel project, rooted at `apps/<name>`. Each of those Next apps
  has its own Convex deployment. `pnpm exec vercel` from an app's directory acts on its project,
  except for `deploy`. Trio is local only: it has no Vercel project.
- Only arcs deploys on a push. The other five projects are disconnected from GitHub since
  2026-12-22: each push made a deployment in all six, and the skipped ones seemed to use up
  Hobby's 100 a day. On 2026-12-20 a push was refused after 29 builds and 145 skips in 24 hours.
  Vercel's changelog of 2026-10-21 says skips don't count. `git.deploymentEnabled: false` in
  `vercel.json` stopped builds, but the skips still came.
- arcs skips a deployment when nothing it depends on changed (Root Directory → Skip deployment).
  That needs a unique `name` in every workspace `package.json`. Don't add an `ignoreCommand` to
  its `vercel.json`: each skip then counts as a build.
- Deploy another app with `bash packages/kit/deploy.sh <name>` when it changes, or when `packages/kit`
  or the lockfile does. It deploys the last commit. Ask me first.
- Batch pushes. Each one that changes arcs goes live.
- Commit each step. Push when I say so, or about once every few hours in a long autonomous run.
  Results-only commits stay local until a code change ships with them. During a rate limit,
  push nothing: refused pushes seem to count too.

## Working on several apps at once

One session per app, all in this checkout. Each session touches only its own `apps/<name>`.
Worktrees don't work here: `dataset/` is ignored and holds every model and shard.

- Stage only your own app's paths (`git add apps/<name>`). Never use `git add -A` or
  `git commit -a`: they take the other sessions' unfinished edits. Pull before pushing.
- Ports. App N's Next is on 30N0 and its round status page on 30N1. Each app keeps its Convex
  ports in its ignored `.convex/local/default/config.json`.

  | app             | Next | status | Convex     |
  | --------------- | ---- | ------ | ---------- |
  | monopoly-deal   | 3010 | 3011   | 3230, 3231 |
  | hilt            | 3020 | 3021   | 3220, 3221 |
  | fives           | 3030 | 3031   | 3210, 3211 |
  | arcs            | 3050 | 3051   | 3250, 3251 |
  | old-kings-crown | 3060 |        | 3260, 3261 |
  | trio            | 3070 |        | 3270, 3271 |

- Anonymous mode names every local Convex backend `anonymous-agent`. So a second app stored on
  a running app's port fails with "A local backend is still running". A new checkout needs its
  stored port changed by hand.
- Rounds run one at a time. Each `round.sh` calls `lock` from `packages/kit/lock.sh` before its
  smoke test. It waits until no other app's round is running. A round's data step stops after
  `HOURS`. Two rounds sharing the cores would each quietly get half the data.
- A queued round starts within a minute of the last one exiting. With several queued, the
  order isn't first-come.
- When a round starts, open its status page in the browser pane: `<app> status` in the parent
  folder's `.claude/launch.json`.
- Anything longer than a few minutes queues behind the round with
  `bash ../../packages/kit/queue.sh <command>`. That covers a strong-findings table, `tables.sh`
  and a 100,000-game variants run. `queue.sh` takes the same lock as a round.
- Start a round or a queued job with `nohup … &`. Claude Code kills its background jobs when its
  session ends: on 2026-12-03 that killed fives' round 12 six hours into its data. For the
  completion notice, wait on its pid in a second, tracked background command. `caffeinate -w`
  blocks until the pid exits. If the session ends, only the waiter dies.
  `nohup bash scripts/round.sh 12 >/dev/null 2>&1 & echo $!`, then
  `caffeinate -w <pid>; tail dataset/r12/log.txt` in the background.
- Only quick checks run beside a round, ones whose results don't depend on the core count.
  `WORKERS=n` caps `parallel`'s workers to leave the round room.
- When I say to share cores with other sessions, prefix every `parallel` job with `WORKERS=n`.
  Take n as about 20 divided by the number of sessions: 6 for three. "Half the cores" means
  `WORKERS=10`. Run capped jobs one at a time.
- Timings from a loaded machine are noise. A speed check waits, or uses interleaved
  single-core `bench.ts` runs.
- While any round runs, nobody edits `packages/kit` or runs `pnpm up`. Every app's workers load
  those files.

## Rules

Publishers like Buried Giant word their rules and cards precisely. "Up to", "may", "steal" and
"take", "control", "provoke Outrage" and "destroy a city" each mean something exact. The same
noun always names the same thing.

- Never treat two different words as synonyms: Loyal, Rival, Regent, Outlaw, Free, Imperial;
  gain, take, steal, give; place, replace.
- Take each word at its glossary meaning. Offer the player every choice the wording allows.
  Prefer the literal reading over what a player would usually want.
- List the leftover ambiguities for me to rule on.

## Regular passes

Three passes recur in every app: a rules audit, a speed pass (below) and a cleanup pass (the
global instructions). Run each every so often, and before a long run or a rewrite of the
README's numbers.

A rules audit reads every card and rule against the code that implements it. It looks for
readings narrower or broader than the words:

- a filter by id prefix or card kind
- "each" coded as "one"
- a "may" made mandatory, or never offered
- a choice the engine makes for the player
- the wrong timing or owner
- a count that misses a holding the words cover

A card's type is the word printed at its bottom. Split the audit by card set across parallel
agents. Check each finding in the code before fixing it. A fix that changes an existing test's
expected value quotes the rule or FAQ it follows in that test. Review each such change by hand
before committing: on 2026-12-15 a fix flipped a test along with the bug it brought in, against
the FAQ. Fix the findings in one batch, then
rerun the baselines once: a result measured before the batch is on the old rules. arcs' first
audit, on 2026-12-15, found about 45 misreadings. Some were abilities missing entirely.

## Keeping the loop fast

The overriding goal is acceleration: how fast an idea becomes a measured result. Every rule,
strategy, feature and check costs a little in every game simulated. The engine runs inside
everything else: playouts run it per move, datasets per playout, rounds per dataset. As ideas
accrete, the sims slow down. Each experiment gets fewer games or longer waits, and the rate of
improvement falls. A speedup compounds the other way. So speed is part of the work.

### When

- **First in every plan.** A plan of bot experiments, overnight or not, orders its work speed
  first, then measurements, then new ideas.
- **A speed pass every so often**, like a cleanup pass. Profile the hot paths of each app (the
  engine, `playouts`, the learned player, dataset generation) and take what's cheap.
- **Before a long run.** A round or a playouts table is where a 2× pays most. A timing run on
  a sample is due anyway.
- **After adding to a hot path.** A new step in `STEPS`, a new feature or a new check runs
  millions of times. Time a game before and after. If it got slower, say by how much in the
  commit.

### How

- **Measure, don't guess.** Run `node --cpu-prof` on a single-core run (`sim.ts --seed`), then
  open the profile. Time a fixed benchmark of plain and playouts games before and after.
- **Same games, row for row.** A speedup must not change a result. Run the same seeds before
  and after, compare every game or table row, and say so in the commit ("1.75× without
  changing a result"). A change that trades accuracy for speed is an experiment. Measure it
  like one, against the noise.
- **Record the number.** Put the before and after in the commit message (ms a game, s a chunk,
  minutes a table). Put the current figure in the app's docs when the engine's cost matters
  (fives: "a default game is about 0.1 ms").

### What has worked

- **Don't compute what can't change the decision.**
  - Playouts stop after two rounds and score the board with `chance`. That was 2.5× faster,
    and stronger.
  - Playouts race moves on shared deals and drop one once it's 2 standard errors behind: 3.5 s
    to 1.5 s a game.
  - The dataset can play out only the model's top moves. battleship's density skips placements
    a miss ruled out.
  - Skip a step whose answer is already known. monopoly-deal skips `arrange` after banking.
    Debt Collector doesn't pick a target without the card.
- **Compute once, use many times.** Memoize on exactly what the answer depends on
  (monopoly-deal's `arrange`). Score each player once, not once per comparison. Work out a
  per-decision value once (fives' `top()`). Fit weights from the full sample once (battleship's
  shooters).
- **Don't allocate in the inner loop.** Count, pay and key without building arrays. Share
  immutable objects (fives' plays). Copy bitsets only when they change. Prefer loops to sorts.
- **Flat data over objects.** The learned player's trees evaluate from typed arrays: 1.7× in
  rollouts. battleship keeps a bit per sample fleet.
- **Count instead of search.** Arranging wilds by counting colors was 3× faster than trying
  arrangements.

### Data shared between jobs

- **Write once, read many.** When several scripts need the same thing (dataset shards,
  features, playout values, sample fleets, a fitted model), one step writes it to `dataset/`.
  The others read it. Rounds already do this: `data-rN/` feeds `features-rN/`, and several
  `learn.py` fits read it, holding out the same shards.
- **Rerun only what's stale.** battleship's `make` rebuilds what changed and skips what didn't.
  Reach for the same before rerunning a whole pipeline by hand.
- **Make staleness visible.** Name outputs after what made them (round, model, knobs). Write the
  knobs beside them (`run.json`). Then nobody mistakes a changed upstream step for the old one.
  A cache that can silently serve stale data costs more than it saves.
- **Keep what's expensive to remake.** Old rounds' data goes to Hugging Face. A playouts table
  that took hours is worth a file.

### Smaller before slower

- Answer a question with the fewest games that can: a smoke test, a few thousand games, a
  held-out slice, `WORKERS=n` beside a round. Spend a full round or a 100,000-game table only
  on what survived that.
- Prefer the cheap player for exploring. The default costs minutes to improve, and the learned
  model hours. Playouts are for checking.

### Delete what lost

A strategy, variant, feature or rule that didn't help still costs time on every run. Its
features cost every model that reads them. Remove it, and record its result in `HISTORY.md` or
the commit. Keep the old behavior in `variants.ts` only when something is still measured
against it.

## The README, once a game is near done

When the loop stops paying, rewrite the app's `README.md` as a strategy guide for a new player.
The loop has stopped paying when rounds no longer gain and new rules lose. fives was the first.

- **The reader is a player, not a data scientist.** Explain every term the first time it comes
  up, in table words: a fair share, points of win rate, the noise. Call the bots by their names
  online (Easy, Medium, Hard). Don't call them `defaultPolicy` or "the learned model".
- **The order:**
  1. What the game is, and where to play it.
  2. The rules in a minute.
  3. Reading the numbers, before any chart that needs it.
  4. How to play well: a short cheat sheet of rules, then a section for each rule or question
     (what a hand looks like, when to flip, when to take, what a lead is worth).
  5. How much the rules are worth, and how the bots compare.
  6. An appendix on how it was built: the engine's readings of the rules, the players, where
     each rule came from, and the learned model and its pipeline (features, trees, labels,
     rounds, what capped it).
- **Back every claim with a number, and tell the story with charts.** Each section leads with
  the advice, then the data, then a chart drawn by `charts.ts` from the README's own tables.
  Say how many games each number is from.
- **Measure the guide's numbers among strong players.** Rule worths are one player against a
  table of Medium bots. What hands look like, who leads and when to flip come from Hard bots'
  games. That's how good play looks.
- **Check every rule before you write it down.** Measure what each rule in the cheat sheet is
  worth by dropping it. A rule worth nothing goes. Fix a rule that loses before you write it
  down: in fives, that check found "take sure tricks" cost 4 points.
