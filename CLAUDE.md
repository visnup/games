# games

A pnpm workspace of game simulators, each with its own `CLAUDE.md`, `README.md` and `TODO.md`:
`apps/monopoly-deal`, `apps/hilt`, `apps/fives`, `apps/battleship`, `apps/arcs`, `apps/old-kings-crown` and `apps/trio`. Node 26 (`.node-version`,
linked into each app for fnm, and each Vercel project's Node setting) runs the TypeScript
directly. pnpm is the root `packageManager`, which Vercel reads too. Install once at the root
with `pnpm install`, and run an app's scripts from its own directory.

- The toolchain lives at the root, once: its `devDependencies` (TypeScript, ESLint, Prettier,
  Playwright, Tailwind, concurrently, jsdom, vercel), `eslint.config.mjs`, `.prettierrc.json`,
  `.prettierignore` and `tsconfig.base.json`, which each package's `tsconfig.json` extends. An
  app's `package.json` lists only what it runs. At the root, `pnpm lint`, `pnpm check` (tsc) and
  `pnpm test` run in every package, and `pnpm format` runs Prettier over everything. Playwright
  starts each app's `pnpm dev`, Convex included, unless it's already running.
- `packages/kit` is what the apps share, imported as `kit/<file>.ts`: `parallel.ts` and
  `worker.ts` (seeded chunks over a worker per core), `rng.ts` (the seeded generator and `shuffle`), `playwright.ts` (each app's Playwright config, by port), `trees.ts`
  (LightGBM trees as typed arrays and base64), `pack.ts` (a model's JSON into `src/packed/`),
  `markdown.ts` (the README tables `charts.ts` draws from), `readme.ts` and `learn.css` (the
  README as the `/learn` page, and pieces of it for the trainers), `status.ts` (a round's status page, which each
  app's `scripts/status.ts` configures), `chime.ts`, `speed.ts` (how fast others' plays show), `table.ts` (the markdown table header
  scripts print under), `words.ts` (table names) and `players.ts` (the Convex `players` table and
  the functions that seat people at a table). The Next apps list it in
  `transpilePackages`.
- A file moves to the kit once it's the same in every app that has it. Still copied, and
  drifting: `round.sh`, `learn.py`, `Game.tsx`, `Review.tsx` and the rest of `convex/`.
- Each app is its own Vercel project, rooted at `apps/<name>`, and each Next app has its own
  Convex deployment.
  `pnpm exec vercel` from an app's directory acts on its project. Each project skips
  deployments when nothing it depends on changed (Root Directory → Skip deployment). That
  needs a unique `name` in every workspace `package.json`. Don't add an `ignoreCommand` to
  `vercel.json`: with one, every skip counted as a build toward Hobby's 100 a day, so each push
  cost all five projects. On 2026-12-05 that was about 145 builds, and pushes were rate limited
  for a day.
- Batch pushes. Every push still creates a deployment in all six projects: a skip shows as
  canceled, and Hobby's 100 a day counts it. On 2026-12-08 the day before old-kings-crown's
  first deploy held 132 deployments, and only 25 built. That leaves about 16 pushes a day
  across all sessions. Commit each step. Push when I say so, or about once every few hours in a
  long autonomous run. Results-only commits stay local until a code change ships with them.
  During a rate limit, push nothing: refused pushes seem to count too.

## Working on several apps at once

One session per app, all in this checkout, each touching only its own `apps/<name>`. Worktrees
don't work here: `dataset/` is ignored and holds every model and shard.

- Commits: stage only your own app's paths (`git add apps/<name>`), never `git add -A` or
  `git commit -a`, which would take the other sessions' unfinished edits. Pull before pushing.

- Ports: app N's Next is on 30N0 and its round status page on 30N1. monopoly-deal is 3010 and
  3011, hilt 3020 and 3021, fives 3030 and 3031, arcs 3050 and 3051, old-kings-crown 3060, trio 3070.
- Local Convex backends: fives is on 3210 and 3211, hilt on 3220 and 3221, monopoly-deal on
  3230 and 3231, arcs on 3250 and 3251, old-kings-crown on 3260 and 3261, and trio on 3270 and 3271. Each app keeps its
  ports in its ignored `.convex/local/default/config.json`. Anonymous mode names every backend
  `anonymous-agent`, so a second app stored on a running app's port fails with "A local backend is
  still running". A new checkout needs its stored port changed by hand.
- Rounds run one at a time. Each `round.sh` calls `lock` from `packages/kit/lock.sh` before its
  smoke test, and waits until no other app's round is running. A round's data step stops after
  `HOURS`, so two sharing the cores would each quietly get half the data. A queued round
  starts within a minute of the last one exiting; with several queued, the order isn't
  first-come.
- Anything longer than a few minutes queues behind the round with
  `bash ../../packages/kit/queue.sh <command>`. That covers a strong-findings table, `tables.sh`
  and a 100,000-game variants run. `queue.sh` takes the same lock as a round. On 2026-11-21 a
  strong-findings rerun beside monopoly-deal's round 13 left round 13's 5-player data half done
  at `HOURS`.
- Start a round or a queued job with `nohup … &`. Claude Code kills its background jobs when
  its session ends: on 2026-12-03 that killed fives' round 12 six hours into its data. For the
  completion notice, wait on its pid in a second, tracked background command. `caffeinate -w`
  blocks until the pid exits. If the session ends, only the waiter dies.
  `nohup bash scripts/round.sh 12 >/dev/null 2>&1 & echo $!`, then
  `caffeinate -w <pid>; tail dataset/r12/log.txt` in the background
- Only quick checks run beside a round. Their results don't depend on the core count.
  `WORKERS=n` caps `parallel`'s workers to leave the round room.
- When I say to share cores with other sessions, prefix every `parallel` job with `WORKERS=n`.
  Take n as about 20 divided by the number of sessions: 6 for three. "Half the cores" means
  `WORKERS=10`. Run capped jobs one at a time. On 2026-12-07 old-kings-crown's uncapped runs
  pushed the load past 130 beside two other sessions. Timings from a loaded machine are noise.
  A speed check waits, or uses interleaved single-core `bench.ts` runs.
- While any round runs, nobody edits `packages/kit` or runs `pnpm up`: every app's workers load
  those files.

## Regular passes

Three passes recur in every app: a rules audit, a speed pass (below) and a cleanup pass (the
global instructions). Run each every so often, and before a long run or a rewrite of the
README's numbers.

- **A rules audit** reads every card and rule against the code that implements it. It looks for
  readings narrower or broader than the words: a filter by id prefix or card kind, "each" coded
  as "one", a "may" made mandatory or never offered, a choice the engine makes for the player,
  wrong timing or owner, and a count that misses a holding the words cover. A card's type is
  the word printed at its bottom. Split the audit by card set across parallel agents, then
  check each finding in the code before fixing it. Fix the findings in one batch, then rerun
  the baselines once: a result measured before the batch is on the old rules. arcs' first
  audit, on 2026-12-15, found about 45 misreadings, among them abilities missing entirely.

## Keeping the loop fast

The overriding goal is acceleration: how fast an idea becomes a measured result. Every rule,
strategy, feature and check costs a little in every game simulated, and the engine runs inside
everything else: playouts run it per move, datasets per playout, rounds per dataset. As ideas
accrete the sims slow down, each experiment gets fewer games or longer waits, and the rate of
improvement falls with them. A speedup compounds the other way, so it's part of the work, not
an afterthought.

### When

- **First in every plan.** A plan of bot experiments, overnight or not, orders its work speed,
  then measurements, then new ideas.
- **A speed pass every so often**, like a cleanup pass: profile the hot paths of each app (the
  engine, `playouts`, the learned player, dataset generation) and take what's cheap.
- **Before a long run.** A round or a playouts table is where a 2× pays most, and a timing run
  on a sample is due anyway (see monopoly-deal's "Long runs").
- **After adding to a hot path.** A new step in `STEPS`, a new feature or a new check runs
  millions of times. Time a game before and after, and if it got slower, say by how much in
  the commit.

### How

- **Measure, don't guess.** `node --cpu-prof` on a single-core run (`sim.ts --seed`), then
  open the profile; time a fixed benchmark of plain and playouts games before and after.
- **Same games, row for row.** A speedup must not change a result: run the same seeds before
  and after and compare every game or table row, and say so in the commit ("1.75× without
  changing a result"). A change that trades accuracy for speed is an experiment instead, and
  gets measured like one, against the noise.
- **Record the number.** Put the before and after in the commit message (ms a game, s a
  chunk, minutes a table), and the current figure in the app's `CLAUDE.md` when the engine's
  cost matters (fives: "a default game is about 0.1 ms").

### What has worked

- **Don't compute what can't change the decision.** Playouts stop after two rounds and score
  the board with `chance` instead of playing to the end (2.5× faster, and stronger); they race
  moves on shared deals and drop one once it's 2 standard errors behind (3.5 s to 1.5 s a
  game); the dataset can play out only the model's top moves; battleship's density skips
  placements a miss ruled out. Skip a step whose answer is already known: monopoly-deal skips
  `arrange` after banking, and Debt Collector doesn't pick a target without the card.
- **Compute once, use many times.** Memoize on exactly what the answer depends on
  (monopoly-deal's `arrange`); score each player once rather than once per comparison; work
  out a per-decision value once (fives' `top()`); fit weights from the full sample once
  instead of querying again (battleship's shooters).
- **Don't allocate in the inner loop.** Count, pay and key without building arrays; share
  immutable objects (fives' plays); copy bitsets only when they change; loops over sorts.
- **Flat data over objects.** The learned player's trees evaluate from typed arrays (1.7×
  in rollouts), and battleship keeps a bit per sample fleet.
- **Count instead of search.** Arranging wilds by counting colors was 3× faster than trying
  arrangements.

### Data shared between jobs

- **Write once, read many.** When several scripts need the same thing (dataset shards,
  features, playout values, sample fleets, a fitted model), one step writes it to `dataset/`
  and the others read it, instead of each regenerating it. Rounds already do this:
  `data-rN/` feeds `features-rN/`, which several `learn.py` fits read, holding out the same
  shards.
- **Rerun only what's stale.** battleship's `make` rebuilds what changed and skips what
  didn't; reach for the same before rerunning a whole pipeline by hand.
- **Make staleness visible.** Name outputs after what made them (round, model, knobs), and
  write the knobs beside them (`run.json`), so a changed upstream step can't be mistaken for
  the old one. A cache that can silently serve stale data costs more than it saves.
- **Keep what's expensive to remake.** Old rounds' data goes to Hugging Face rather than being
  deleted; a playouts table that took hours is worth a file.

### Smaller before slower

- Answer a question with the fewest games that can: a smoke test, a few thousand games, a
  held-out slice, `WORKERS=n` beside a round. Spend a full round or a 100,000-game table only
  on what survived that.
- Prefer the cheap player for exploring: the default costs minutes to improve, the learned
  model hours, playouts are for checking.

### Delete what lost

A strategy, variant, feature or rule that didn't help still costs time on every run, and its
features cost every model that reads them. Remove it, keep the result in `README.md` or the
commit, and keep the old behavior in `variants.ts` only when it's a baseline something is still
measured against.

## The README, once a game is near done

When the loop stops paying (rounds no longer gain, and new rules lose), rewrite the app's
`README.md` as a strategy guide for a new player. fives was the first.

- **The reader is a player, not a data scientist.** Explain every term the first time it comes
  up, in table words: a fair share, points of win rate, the noise. Call the bots by their names
  online (Easy, Medium, Hard), not `defaultPolicy` or "the learned model".
- **The order:**
  1. What the game is, and where to play it.
  2. The rules in a minute.
  3. Reading the numbers, before any chart that needs it.
  4. How to play well: a short cheat sheet of rules, then a section for each rule or question
     (what a hand looks like, when to flip, when to take, what a lead is worth).
  5. How much the rules are worth, and how the bots compare.
  6. An appendix on how it was built: the engine's readings of the rules, the players, where
     each rule came from, and a technical description of the learned model and its pipeline
     (features, trees, labels, rounds, what capped it).
- **Back every claim with a number, and tell the story with charts.** Each section leads with
  the advice, then the data, then a chart drawn by `charts.ts` from the README's own tables.
  Say how many games each number is from.
- **Measure the guide's numbers among strong players.** Rule worths are one player against a
  table of Medium bots, but what hands look like, who leads and when to flip come from Hard
  bots' games, which is how good play looks.
- **Check every rule before you write it down.** Measure what each rule in the cheat sheet is
  worth by dropping it. A rule worth nothing goes, and one that loses gets fixed first: in fives
  that rewrite found "take sure tricks" cost 4 points.
