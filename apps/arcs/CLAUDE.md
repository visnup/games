# arcs

A simulator of Arcs, the base game with or without Leaders & Lore, for 2 to 4 players. Cole Wehrle designed Arcs. Leder Games published it, and Buried Giant Studios owns it now. Node 26 (`.node-version`) runs the TypeScript directly, and the engine has no dependencies beyond `kit/rng.ts`.

The rules are Buried Giant's rules library, copied into `rules/rules.yml` and `rules/faq.yml` from [buriedgiantstudios/rules](https://github.com/buriedgiantstudios/rules) at d9915d3 (2026-02-11). That's the third base printing plus the pending fourth-printing changes. The rules are numbered there, and the library at rules.buriedgiant.com serves the same text. Prettier skips `rules/`, so an update diffs cleanly against upstream.

- `map.ts`: the 24 systems, each planet's type and building slots, adjacency, and the 12 setup cards. The planet data and setup cards come from arcs-ttpg's `map.json` and `setup.json`.
- `cards.ts`: the 28 action cards. Their pips are read off arcs-ttpg's `action.jpg`.
- `court.ts`: the 31 base Court cards with their text, from the cards repo's `arcsbasegame.yml`.
- `leaders.ts`: the base box's 8 leaders and 14 lore cards, from the same file. Each leader's starting pieces and resources come from arcs-ttpg's `leader.json`. `new Game({ leaders: true })` lays out players + 1 of each and drafts them in reverse turn order before placing pieces. `sim.ts --leaders` plays with them, and so does a game online when the lobby's box is ticked. Bots draft at random. The learned models never saw them. A game's `Player.leader` and `Player.lore` hold the cards' ids, and `game.is(seat, id)` and `game.knows(seat, id)` check them. Ancient Holdings adds a seventh slot, `slots[6]`, at 4 keys (`RAID[6]`). Gate Ports, Gate Stations and Cloud Cities build past a system's slots, so `buildings[s]` can be longer than `SLOTS[s]`. `raze` removes those instead of emptying them.
- `game.ts`: the engine. `Game` keeps all its state as plain data, so `clone()` copies a game at any decision. Work waits on `stack`, a stack of tasks, innermost last. `decision()` runs tasks until one needs a choice and returns that choice's seat and options. It takes a lone option without asking. `apply(choice)` makes the choice. `run()` plays to the end with the `policies`. A `Policy` picks an option by index, and `randomPolicy` picks at random. Court cards act by id: `game.ts` groups the Guild cards that share a rule (`LOYAL`, `UNIONS`, `CARTELS`, `INTERESTS`, `MUSTER`), and `preludes()`, `actions()` and `take()` hold the rest. A random game takes about 0.6 ms.
- `players.ts`: the default player. `STEPS` are named rules, tried in order, and each picks an option or passes the decision on. `heuristic(...)` makes a player from any list of steps, and a random choice answers what none of them do. A 4-player game of defaults takes about 1.3 ms on one core, and a 2-player game 0.7 ms. A 4-player game makes 349 decisions of 16 options on average, and the player's steps take half the time. `sim.ts` prints time a game across all 20 cores, about 0.15 ms. `scripts/bench.ts` times games on one core and hashes their results, so a speedup can show it changed nothing. On 2026-12-04, caching `actions()` lists per task and indexing options by kind each cost 6% and 15%: V8 scans these short arrays faster than it builds maps.
- `learned.ts`: the learned player. `board` and `option` turn a card decision (leading, following or seizing) into numbers. `learned(forest)` is the default with those decisions ranked by LightGBM trees. `hard.ts` seats the packed model in `src/packed/model.ts`: round 3, fit to v14's games and rounds 1 and 2's. It makes action decisions by a second model, `src/packed/actions.ts`: action round 3, fit to rounds 1 to 3's data. A model fit to one round's data alone lost 8 to 18 points to the model before it, on round 2's full-game data and on round 3's alike. `scripts/round.sh N` runs action round N, and `node scripts/status.ts` shows its progress at localhost:3051. `action` and `candidates` give that model its numbers and options. A 4-player Hard game takes about 23 ms on one core, and a 2-player game 13 ms. Scoring trees is about 60% of that. The action model's 377 trees are past `scoreFast`'s 300, so they score uncompiled. Compiling the card model's 499 trees too made games slower, 29 ms against 23, on 2026-12-05. `dataset.ts --actions 8` writes action decisions instead: the default's pick and up to 7 other candidates. From action round 3 on, `round.sh` plays them out only to the end of the chapter, on 32 redeals (`--chapters 0 --deals 32`). Those labels are on a smaller scale, so `round.sh` lists round 2 last: `learn.py` holds out the last directory and stops early on it. Holding out round 3 stopped the fit at 9 trees. On 2026-12-05 two independent sets of 16 full-game playouts agreed with a correlation of only 0.35 at 2 players and 0.20 at 4. End-of-chapter playouts on 32 redeals cost 0.4× as much and agreed with full-game ones better than another full-game set did. `scripts/dataset.ts` writes a seat's card decisions with each option's playout value as JSONL shards in `dataset/data/` (not committed). 1,500 games at each player count take about 28 minutes on 20 cores. With `--play <model.json>` the learned player plays every seat, in the playouts too, and that takes 71 minutes. `uv run scripts/learn.py` fits the trees to them and reports the held-out gain over the default's pick. `node ../../packages/kit/pack.ts dataset/model-rN.json` packs a model. `sim.ts` seats `hard`, or a model's JSON by its path.
- `search.ts`: `search(k, deals, chapters, scope, self, race)` is Hard, playing its models' top `k` options out on `deals` redeals (`redeal`) to the end of the chapter, everyone playing the default after, and taking the best Power margin. `expert`, the online Hard, searches only action decisions. It races its top 8 on up to 64 redeals, 8 at a time, and drops an option once it's 2 standard errors behind the leader. The action model's pick wins if it's still racing at the end. It takes 34 ms a decision on one core, 244 ms at most. Bots pick in `convex/games.ts`'s `bots` action, which has 10 minutes, rather than in a mutation's 1 second. Sims and the datasets still seat `hard`, which doesn't search. Against a Hard field on 2026-12-06 (1,000 or 2,000 games each):

  | player                            | 4 players | 3 players | 2 players |
  | --------------------------------- | --------- | --------- | --------- |
  | Hard                              | 23.9%     | 32.7%     | 49.2%     |
  | top 2 on 16 redeals               | 31.7%     | 43.4%     | 57.8%     |
  | top 3 on 32 redeals               | 37.9%     | 48.3%     | 65.3%     |
  | top 3 on 64 redeals               | 38.9%     |           |           |
  | top 4 on 32 redeals               | 36.4%     |           |           |
  | top 5, racing up to 64            | 40.3%     | 49.9%     | 68.9%     |
  | that, keeping the model's pick    | 42.9%     | 54.8%     | 68.1%     |
  | `expert`: that with the top 8     | 47.9%     | 55.5%     | 72.0%     |
  | that with the top 12              | 48.0%     |           |           |
  | that with every candidate         | 43.1%     |           |           |

  Against the league, `expert` won 91.0%, 97.4% and 99.2% at 4, 3 and 2 players, where Hard won 75.3%, 88.1% and 95.2% (2,000 games each). These lost or tied: searching card decisions too (55.9% at 2 players with the top 2), card decisions alone (47.4%), playouts to the end of the game (7 points worse), Hard playing the searching seat on in action search (a tie at 3 times the cost), adding the default's pick to the race, scoring a playout against the Rivals' mean Power instead of the strongest Rival's (45.0% at 4 players), keeping the model's pick only when it's within 1 standard error of the leader (44.9%), a win worth 30 instead of 10 (45.6%), each Guild card held worth 2 or 4 Power at the playout's end (49.0% and 45.8%), playing on to the next chapter's end with 1 or 2 cards left (+2.1, +0.7 and -1.9 at 1.6 times the cost), playing every option a chapter further when an influence or secure is among the top 8 (46.3%, 56.3% and 70.4%), and playing only those options further (38.7%, 47.0% and 62.9%). Card search that keeps the card model's pick unless the race drops it tied: 43.5%, 53.8% and 67.8%.
- `scripts/sim.ts` seats one player against a field (`--test`, `--field`: `random`, `default`, `league`, a variant, or `-step` for the default without that step) and prints its win rate. `--test` takes a comma-separated list. `--drops` measures every step by dropping it, and `--variants` plays every entry in `scripts/variants.ts`, both against defaults. `hard+<name>` seats round 3's card model with `<name>` making the rest. `hard@<model.json>` seats round 3's card model with that action model.
- `scripts/variants.ts` holds `LEAGUE`, a default from every version (`v1` to today's), rebuilt from today's steps and the old ones in `PREVIOUS`. A `league` field seats them in turn. Rules cycle: seizing won against defaults that never seized, then lost once every default seized. So a new rule goes into `STEPS` only when it beats today's default against the league, at 2, 3 and 4 players. Its comment gives the gain, its old step goes into `PREVIOUS`, and a new version joins `CHANGES`. Variants that lost get deleted, and the README keeps their results.
- `scripts/decisions.ts` plays default games and, at about one decision in `--every`, plays each option out on `--deals` redeals of the hidden cards, everyone playing the default after. Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals, since the best of many noisy options looks better than it is. It groups the decisions where playouts clearly prefer another option by the step that made the pick. `--hard` plays `hard` everywhere and samples only the decisions it leaves to the rules. 300 games of 4 take 5 minutes on 8 cores. A rule from it still needs the league: moving instead of influencing played out better at 1 influence decision in 8, and a default that always moves first lost 3 to 4 points.
- `node --test 'src/*.test.ts'` runs the rules as tests, with a test for each Court card. It also plays 300 random games, the last 150 with Leaders & Lore, and checks that every ship, city, agent, resource, Court card and action card is somewhere.
- `TODO.md` is the plan.

## Playing online

A Next.js (pages router) and Convex app like `../hilt`'s, at localhost:3050 with `pnpm dev` (`arcs` in `.claude/launch.json`). `pnpm test` runs the Playwright specs in `src/components/Game.spec.ts` after the node tests, against `pnpm dev`. Its local Convex backend is on 3250 and 3251. The site is titled Arcs, since 2026-12-05. It draws its own map, cards and pieces in `src/components/`. It doesn't use the published game's art. The Court shows each card's name and text from `court.ts`, since 2026-12-05. The game sets FM Bolyar Pro for titles and Neue Kabel for text (arcs-ttpg's `assets/Fonts`). Those are commercial fonts, so the site doesn't serve them. Optima Bold in caps (`font-display`) and Avenir (`font-sans`) are the nearest that ship with Apple's systems. Copperplate was too ugly. Marcellus SC, a free web font, is the user's other favorite for titles. Icons are Phosphor's duotone ones, in `components/Resource.tsx`. `vercel.json` deploys Convex (project `arcs`, production `accurate-peccary-135`) with the site (Vercel project `arcs`) from `main`, at arcs.visnup.com. Vercel's `CONVEX_DEPLOY_KEY` must keep its `|`: a copy and paste twice turned it into `%7C`, and the build then fails with "Please set CONVEX_DEPLOY_KEY to a new key". Setting it from the CLI works: `vercel env add CONVEX_DEPLOY_KEY --environment production --sensitive --force --yes --value "$(pnpm exec convex deployment token create <name> --deployment visnup:arcs:prod)"`. That command passes the key straight from Convex to Vercel. A bare `production` argument makes `env add` ignore piped input and prompt.

- `replay.ts`: a game is its seed and the option index picked at every decision, bots' too. Its state is the game replayed through them. Bots pick on a clone with dice of their own, so a bot's random fallback can't change the game's dice.
- `convex/games.ts`: `decide` checks that the pick is for the decision the game waits on and saves it. When a bot is up, it schedules `bots`, an action that picks for the bots up to the next person. `record` saves those picks unless the game has moved on. Bots are Medium (the default) or Hard (`expert` in `search.ts`).
- `describe.ts` says each option in words. `components/Prompt.tsx` lists your options, but for moves and battles, which you pick on the map. Click a lit system, then a lit neighbor to move there, and step the fresh and damaged ships. A battle steps its dice, starting from the default player's roll.
- Others' picks show one at a time, at the lobby's speed (`kit/speed.ts`). Cards and actions take a full step, the rest a third. The log under the prompt says each pick in `describe.ts`'s words, and under it what followed: the engine's log lines (dice, hits, captures, Outrage, scoring), which `say` puts in the site's words. The map lights the last pick's systems. Bots go by their seat's color.

## Interpretations

These are the engine's readings where the rules or the components leave something open. The user confirmed all of them on 2026-12-04.

- Adjacency: systems sharing a thin border are adjacent (rule 4.3.2). In each cluster the planets form a chain, `c.1`–`c.2`–`c.3`, so `c.1` and `c.3` aren't adjacent. Neighboring clusters' planets share a thin border only at 2.3–3.1 and 5.3–6.1, which the FAQ confirms. Thick cracks separate clusters 1|2, 3|4, 4|5 and 6|1.
- A resource fills the leftmost empty open slot. A city returning to the board moves resources out of the slots it covers, into the leftmost empty ones. After every gain, and any discards it forces, the player arranges their resources (`arrange`), as rule 9.2.1 allows. The options fill the slots that cost a raid the most keys first, since an empty slot can't be raided. Options that only swap resources between slots of equal cost count as one. The user asked for this on 2026-12-05.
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

Leaders & Lore follows Leder's FAQ and errata, in `../../../cards/content/{faq,errata}/arcs/en-US.yml` (read at its 2026-11-16 commit):

- Attuned and Insatiable gain on a Copy or Pivot's tax or Nurture that a pip paid for. A tax of an empty stack still gains them.
- Tactical and Charismatic: the engine offers only a move or influence that leaves a legal battle or secure. The FAQ undoes any other. The Tactical move may catapult.
- Committed's 2 dice are mandatory.
- Sprinter Drives moves any group of the fresh ships that just moved, from a gate they were dropped in too. It catapults from a Loyal starport. It isn't recursive.
- Gate Stations: a gate city with no other city in its cluster has no type. Taxing it gains nothing but still takes a Captive. Destroying it Provokes no Outrage.
- A gate holds at most one starport and one city. Cloud Cities holds one per planet, and is offered even when a slot is free.
- Signal Breaker ignores a rolled intercept. Mirror Plating's added intercept still counts.
- Galactic Rifles ignores battle modifiers.
- Prune swaps only buildings in a planet's slots.

Readings no ruling covers, not yet confirmed by the user:

- Cryptic's agents on the Material and Fuel Outrage slots are Outrage of both.
- Railgun Arrays' hit comes after the attacker picks dice. If it destroys a ship, the roll drops the dice past the ships left: raid dice first, then skirmish, then assault.
- Galactic Rifles rolls at most 6 dice. A city it destroys Provokes Outrage and ransacks, as in a battle.
- Gate Ports captures on a Sprinter Drives move too.
- A gate city destroyed Provokes Outrage of each of its types, and ransacks once.
