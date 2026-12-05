# arcs

A simulator of Arcs, the base game without Leaders & Lore, for 2 to 4 players. Cole Wehrle designed Arcs. Leder Games published it, and Buried Giant Studios owns it now. Node 26 (`.node-version`) runs the TypeScript directly, and the engine has no dependencies beyond `kit/rng.ts`.

The rules are Buried Giant's rules library, copied into `rules/rules.yml` and `rules/faq.yml` from [buriedgiantstudios/rules](https://github.com/buriedgiantstudios/rules) at d9915d3 (2026-02-11). That's the third base printing plus the pending fourth-printing changes. The rules are numbered there, and the library at rules.buriedgiant.com serves the same text. Prettier skips `rules/`, so an update diffs cleanly against upstream.

- `map.ts`: the 24 systems, each planet's type and building slots, adjacency, and the 12 setup cards. The planet data and setup cards come from arcs-ttpg's `map.json` and `setup.json`.
- `cards.ts`: the 28 action cards. Their pips are read off arcs-ttpg's `action.jpg`.
- `court.ts`: the 31 base Court cards with their text, from the cards repo's `arcsbasegame.yml`.
- `game.ts`: the engine. `Game` keeps all its state as plain data, so `clone()` copies a game at any decision. Work waits on `stack`, a stack of tasks, innermost last. `decision()` runs tasks until one needs a choice and returns that choice's seat and options. It takes a lone option without asking. `apply(choice)` makes the choice. `run()` plays to the end with the `policies`. A `Policy` picks an option by index, and `randomPolicy` picks at random. Court cards act by id: `game.ts` groups the Guild cards that share a rule (`LOYAL`, `UNIONS`, `CARTELS`, `INTERESTS`, `MUSTER`), and `preludes()`, `actions()` and `take()` hold the rest. A random game takes about 0.6 ms.
- `players.ts`: the default player. `STEPS` are named rules, tried in order, and each picks an option or passes the decision on. `heuristic(...)` makes a player from any list of steps, and a random choice answers what none of them do. A 4-player game of defaults takes about 1.3 ms on one core, and a 2-player game 0.7 ms. A 4-player game makes 349 decisions of 16 options on average, and the player's steps take half the time. `sim.ts` prints time a game across all 20 cores, about 0.15 ms. `scripts/bench.ts` times games on one core and hashes their results, so a speedup can show it changed nothing. On 2026-12-04, caching `actions()` lists per task and indexing options by kind each cost 6% and 15%: V8 scans these short arrays faster than it builds maps.
- `learned.ts`: the learned player. `board` and `option` turn a card decision (leading, following or seizing) into numbers. `learned(forest)` is the default with those decisions ranked by LightGBM trees. `hard.ts` seats the packed model in `src/packed/model.ts`: round 3, fit to v14's games and rounds 1 and 2's. It makes action decisions by a second model, `src/packed/actions.ts`. `action` and `candidates` give that model its numbers and options. `dataset.ts --actions 8` writes action decisions instead: the default's pick and up to 7 other candidates. `scripts/dataset.ts` writes a seat's card decisions with each option's playout value as JSONL shards in `dataset/data/` (not committed). 1,500 games at each player count take about 28 minutes on 20 cores. With `--play <model.json>` the learned player plays every seat, in the playouts too, and that takes 71 minutes. `uv run scripts/learn.py` fits the trees to them and reports the held-out gain over the default's pick. `node ../../packages/kit/pack.ts dataset/model-rN.json` packs a model. `sim.ts` seats `hard`, or a model's JSON by its path.
- `scripts/sim.ts` seats one player against a field (`--test`, `--field`: `random`, `default`, `league`, a variant, or `-step` for the default without that step) and prints its win rate. `--test` takes a comma-separated list. `--drops` measures every step by dropping it, and `--variants` plays every entry in `scripts/variants.ts`, both against defaults. `hard+<name>` seats round 3's card model with `<name>` making the rest. `hard@<model.json>` seats round 3's card model with that action model.
- `scripts/variants.ts` holds `LEAGUE`, a default from every version (`v1` to today's), rebuilt from today's steps and the old ones in `PREVIOUS`. A `league` field seats them in turn. Rules cycle: seizing won against defaults that never seized, then lost once every default seized. So a new rule goes into `STEPS` only when it beats today's default against the league, at 2, 3 and 4 players. Its comment gives the gain, its old step goes into `PREVIOUS`, and a new version joins `CHANGES`. Variants that lost get deleted, and the README keeps their results.
- `scripts/decisions.ts` plays default games and, at about one decision in `--every`, plays each option out on `--deals` redeals of the hidden cards, everyone playing the default after. Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals, since the best of many noisy options looks better than it is. It groups the decisions where playouts clearly prefer another option by the step that made the pick. `--hard` plays `hard` everywhere and samples only the decisions it leaves to the rules. 300 games of 4 take 5 minutes on 8 cores. A rule from it still needs the league: moving instead of influencing played out better at 1 influence decision in 8, and a default that always moves first lost 3 to 4 points.
- `node --test 'src/*.test.ts'` runs the rules as tests, with a test for each Court card. It also plays 150 random games and checks that every ship, city, agent, resource, Court card and action card is somewhere.
- `TODO.md` is the plan.

## Playing online

A Next.js (pages router) and Convex app like `../hilt`'s, at localhost:3050 with `pnpm dev` (`arcs` in `.claude/launch.json`). `pnpm test` runs the Playwright specs in `src/components/Game.spec.ts` after the node tests, against `pnpm dev`. Its local Convex backend is on 3250 and 3251. The site is called Reach and uses only its own visuals: the map, cards and pieces are drawn in `src/components/`, and `src/labels.ts` gives the Court cards the site's own names and summaries. It doesn't use the published game's art or names. `vercel.json` deploys Convex (project `reach`, production `accurate-peccary-135`) with the site (Vercel project `reach`) from `main`, at arcs.visnup.com. Vercel's `CONVEX_DEPLOY_KEY` must keep its `|`: a paste into the dashboard twice lost it, and the build then fails with "Please set CONVEX_DEPLOY_KEY to a new key". Setting it from the CLI works: `vercel env add CONVEX_DEPLOY_KEY --environment production --sensitive --force --yes --value "$(pnpm exec convex deployment token create <name> --deployment visnup:reach:prod)"`. That command passes the key straight from Convex to Vercel. A bare `production` argument makes `env add` ignore piped input and prompt.

- `replay.ts`: a game is its seed and the option index picked at every decision, bots' too. Its state is the game replayed through them. Bots pick on a clone with dice of their own, so a bot's random fallback can't change the game's dice.
- `convex/games.ts`: `decide` checks that the pick is for the decision the game waits on, then plays the bots up to the next person. Bots are Medium (the default) or Hard (`hard.ts`).
- `describe.ts` says each option in words. `components/Prompt.tsx` lists your options, but for moves and battles, which you pick on the map. Click a lit system, then a lit neighbor to move there, and step the fresh and damaged ships. A battle steps its dice, starting from the default player's roll.
- Others' picks show one at a time, at the lobby's speed (`kit/speed.ts`). Cards and actions take a full step, the rest a third. The log under the prompt says each pick in `describe.ts`'s words, and under it what followed: the engine's log lines (dice, hits, captures, Outrage, scoring), which `say` puts in the site's words. The map lights the last pick's systems. Bots go by their seat's color.

## Interpretations

These are the engine's readings where the rules or the components leave something open. The user confirmed all of them on 2026-12-04.

- Adjacency: systems sharing a thin border are adjacent (rule 4.3.2). In each cluster the planets form a chain, `c.1`–`c.2`–`c.3`, so `c.1` and `c.3` aren't adjacent. Neighboring clusters' planets share a thin border only at 2.3–3.1 and 5.3–6.1, which the FAQ confirms. Thick cracks separate clusters 1|2, 3|4, 4|5 and 6|1.
- Resources fill a player board's open slots from left to right. A city returning to the board moves resources out of the slots it covers, into the leftmost empty ones. Players don't rearrange their slots otherwise, though the rules let them whenever they take a resource.
- A path marker over an out-of-play cluster joins the gates on either side of it. Over two out-of-play clusters side by side, the path joins the gates on either side of both.
- Pips by card, and the dice faces, come from arcs-ttpg's textures and dice templates.
- Surpassing with a 7 always seizes the initiative when nobody has seized it yet.
- Every Loyal ship in the battle system attacks, fresh or damaged.
- With no agent in supply, Outrage covers its slot without one. The rules ask for a placeholder that becomes an agent later. The engine never places that agent.
- A catapult stops after 30 hops, so a random player can't bounce forever.
- When the Court deck runs out, the Court row stays short.

The user confirmed all the Court card readings on 2026-12-04:

- Populist Demands declares without the zero marker.
- Ransacking takes only Guild cards. Nobody holds a Vox, so nobody can ransack one.
- Skirmishers may reroll any skirmish dice, hits too.
- Elder Broker's Trade needs both halves: a resource of the city's type to take, and one of yours the Rival lacks to give. Trade replaces a tax, so it uses up that city's tax for the turn.
- A Union leaves its owner's Guild cards while it waits by a played card. Nobody can steal it then, and it counts for no ambition.
- A Cartel's supply goes with the card when someone steals it. Nobody can steal from the supply itself (FAQ, rule 23.1.12).
- A 2-player mulligan draws the top 6 of the action discard pile, then puts the old hand on the bottom.
- Farseers' swap is one choice: a Rival, a card to give and a card to take.
- Mining and Shipping Interest gain as many as the player picks, up to their empty slots. They steal what the supply lacks one resource at a time, from the Rivals the player picks.
- Outrage Spreads provokes Outrage in turn order, without ransacking.
- Pressgang may return a Captive for nothing. The rules forbid gaining from an empty supply, but nothing forbids the return.
- Abduct needs a card with at least 1 Rival agent. Abduct on an empty card captures nothing, which is the same as leaving the pip unused.
