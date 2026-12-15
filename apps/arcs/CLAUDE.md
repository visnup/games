# arcs

A simulator of Arcs, the base game with or without Leaders & Lore, for 2 to 5 players. Campaigns are for 2 to 4. Cole Wehrle designed Arcs. Leder Games published it, and Buried Giant Studios owns it now. Node 26 (`.node-version`) runs the TypeScript directly, and the engine has no dependencies beyond `kit/rng.ts`.

The rules are Buried Giant's rules library, copied into `rules/rules.yml` and `rules/faq.yml` from [buriedgiantstudios/rules](https://github.com/buriedgiantstudios/rules) at d9915d3 (2026-02-11). That's the third base printing plus the pending fourth-printing changes. The rules are numbered there, and the library at rules.buriedgiant.com serves the same text. Prettier skips `rules/`, so an update diffs cleanly against upstream.

- `map.ts`: the 24 systems, each planet's type and building slots, adjacency, and the 12 setup cards. The planet data and setup cards come from arcs-ttpg's `map.json` and `setup.json`.
- `cards.ts`: the 28 action cards. Their pips are read off arcs-ttpg's `action.jpg`.
- `court.ts`: the 31 base Court cards with their text, from the cards repo's `arcsbasegame.yml`.
- `leaders.ts`: the base box's 8 leaders and 14 lore cards, from the same file. Each leader's starting pieces and resources come from arcs-ttpg's `leader.json`. `new Game({ leaders: true })` lays out players + 1 of each and drafts them in reverse turn order before placing pieces. `sim.ts --leaders` plays with them, and so does a game online when the lobby's box is ticked. Bots draft the card worth the most in `WORTH` (`players.ts`), which `scripts/lore.ts` measures with Hard in every seat. The packed models never saw them. A game's `Player.leader` and `Player.lore` hold the cards' ids, and `game.is(seat, id)` and `game.knows(seat, id)` check them. Ancient Holdings adds a seventh slot, `slots[6]`, at 4 keys (`RAID[6]`). Gate Ports, Gate Stations and Cloud Cities build past a system's slots, so `buildings[s]` can be longer than `SLOTS[s]`. `raze` removes those instead of emptying them.
- `game.ts`: the engine. `Game` keeps all its state as plain data, so `clone()` copies a game at any decision. Work waits on `stack`, a stack of tasks, innermost last. `decision()` runs tasks until one needs a choice and returns that choice's seat and options. It takes a lone option without asking. `apply(choice)` makes the choice. `run()` plays to the end with the `policies`. A `Policy` picks an option by index, and `randomPolicy` picks at random. Court cards act by id: `game.ts` groups the Guild cards that share a rule (`LOYAL`, `UNIONS`, `CARTELS`, `INTERESTS`, `MUSTER`), and `preludes()`, `actions()` and `take()` hold the rest. A random game takes about 0.6 ms.
- `players.ts`: the default player. `STEPS` are named rules, tried in order, and each picks an option or passes the decision on. `heuristic(...)` makes a player from any list of steps, and a random choice answers what none of them do. A 4-player game of defaults takes about 1.3 ms on one core, and a 2-player game 0.7 ms. A 4-player game makes 349 decisions of 16 options on average, and the player's steps take half the time. `sim.ts` prints time a game across all 20 cores, about 0.15 ms. `scripts/bench.ts` times games on one core and hashes their results, so a speedup can show it changed nothing. `scripts/hardbench.ts --test default|hard|expert` times games with one player in every seat and hashes them: the online Hard's playouts are Medium games, so Medium's speed is the search's. A 4-player game of Medium alone takes 1.18 ms, and an online Hard game 14.7 s, 92% of it in playouts.
- `learned.ts`: the learned player. `board` and `option` turn a card decision (leading, following or seizing) into numbers. `learned(forest)` is the default with those decisions ranked by LightGBM trees. `hard.ts` seats the packed model in `src/packed/model.ts`: round 3, fit to v14's games and rounds 1 and 2's. It makes action decisions by a second model, `src/packed/actions.ts`: action round 3, fit to rounds 1 to 3's data. Each round fits all the rounds' data. `scripts/round.sh N` runs action round N, and `node scripts/status.ts` shows its progress at localhost:3051. `action` and `candidates` give that model its numbers and options. A 4-player Hard game takes about 27 ms on one core. Scoring trees is 77% of that. The action model's 377 trees are past `scoreFast`'s 300, so they score uncompiled. `dataset.ts --actions 8` writes action decisions instead: the default's pick and up to 7 other candidates. From action round 3 on, `round.sh` plays them out only to the end of the chapter, on 32 redeals (`--chapters 0 --deals 32`). Those labels are on a smaller scale, so `round.sh` lists round 2 last: `learn.py` holds out the last directory and stops early on it. `scripts/dataset.ts` writes a seat's card decisions with each option's playout value as JSONL shards in `dataset/data/` (not committed). 1,500 games at each player count take about 28 minutes on 20 cores. With `--play <model.json>` the learned player plays every seat, in the playouts too, and that takes 71 minutes. `uv run scripts/learn.py` fits the trees to them and reports the held-out gain over the default's pick. `node ../../packages/kit/pack.ts dataset/model-rN.json` packs a model. `sim.ts` seats `hard`, or a model's JSON by its path.
- `search.ts`: `search(k, deals, chapters, scope, self, race)` is Hard, playing its models' top `k` options out on `deals` redeals (`redeal`) to the end of the chapter, everyone playing the default after, and taking the best Power margin. `expert`, the online Hard, searches only action decisions. It races its top 8 on up to 64 redeals, 8 at a time, and drops an option once it's 2 standard errors behind the leader. The action model's pick wins if it's still racing at the end. It takes 34 ms a decision on one core, 244 ms at most. Bots pick in `convex/games.ts`'s `bots` action, which has 10 minutes, rather than in a mutation's 1 second. Sims and the datasets still seat `hard`, which doesn't search. Against a Hard field `expert` wins 47.9%, 55.5% and 72.0% at 4, 3 and 2 players. `HISTORY.md` has the table of settings that led there and the variations that lost.
- `scripts/sim.ts` seats one player against a field (`--test`, `--field`: `random`, `default`, `league`, a variant, or `-step` for the default without that step) and prints its win rate. `--test` takes a comma-separated list. `--drops` measures every step by dropping it, and `--variants` plays every entry in `scripts/variants.ts`, both against defaults. `hard+<name>` seats round 3's card model with `<name>` making the rest. `hard@<model.json>` seats round 3's card model with that action model.
- `scripts/variants.ts` holds `LEAGUE`, a default from every version (`v1` to today's), rebuilt from today's steps and the old ones in `PREVIOUS`. A `league` field seats them in turn. Rules cycle, so a new rule goes into `STEPS` only when it beats today's default against the league, at 2, 3 and 4 players. Its comment gives the gain, its old step goes into `PREVIOUS`, and a new version joins `CHANGES`. Variants that lost get deleted, and the README keeps their results.
- `scripts/decisions.ts` plays default games and, at about one decision in `--every`, plays each option out on `--deals` redeals of the hidden cards, everyone playing the default after. Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals, since the best of many noisy options looks better than it is. It groups the decisions where playouts clearly prefer another option by the step that made the pick. `--hard` plays `hard` everywhere and samples only the decisions it leaves to the rules. 300 games of 4 take 5 minutes on 8 cores. A rule from it still needs the league.
- `campaign.ts`: the Blighted Reach campaign, `class Campaign extends Game`. Cards and Fate data are in `fates.ts`, from the cards repo's `blightedreach.yml`. Objective start spaces, Faithful pips and the dice faces are read off arcs-ttpg's `campaign/` textures. The base game calls a few methods the campaign overrides (`controls`, `hostile`, `halts`, `cards`, `ends`, `following`, `scored`), so base sims run the same code as before. Imperial ships, Blight and Free buildings are seats `E`, `B` and `F` past the players in `fresh`, `damaged`, `buildings` and `trophies`. `new Campaign({ players, rng, fates })` sets up, deals Fates (or seats `fates`) and plays Acts I, II and III: 3 chapters each, and 4 in Act III. `intermission()` runs steps A to E after each Act. After Act I it also runs step F: each seat picks a Fate from `offered`, and `next()` sets up Act II. After Act II, step A runs `conclude(seat)`, the Fate's Act II Resolution card, and each seat that failed picks a C Fate (`C_FATES`, F17 to F24). `thirdSetup(seat)` is a Fate's Act III setup. `grand(seat)` is an A or B Fate's two grand ambitions, which score with the declared ones. `thirdEnd()` scores the C Fates' objectives after a chapter's scoring, and a completed one with at least 1 Power wins the game. Otherwise the most Power wins after Act III's fourth chapter. The Gate Wraith's Twisted Passage is a 25th system, `TWISTED`, which exists only once a Gate Wraith sets up. Loops over `SYSTEMS` skip it. Battles, Blight moves and Blight Crises loop to `fresh.length` to include it, and gate builds and taxes loop to `buildings.length`. `passages` are the gates with a Passage token: `breach(gate)` blocks the gate, joins its neighbors to the Passage in `adj` and moves its pieces there. `twist` is the event die's symbol beside the Passage, and `adj[TWISTED]` holds the planets with that symbol. `dead` is the ships on The Dead Live. The unit tests cover each C Fate. Random campaigns reach all 24 Fates only when the objectives are forced to 0. Summits are propose and accept: a `talks` task goes round the table, each proposal is an `offer` (what I do for you), an `ask` (what you do for me) and an `answer`, and a player makes at most 3 proposals a Summit. All 8 A Fates play (`READY`), and each seat is dealt 2. A Faithful action card is a `Card` with `faithful: true`. Its suit is the side it shows, `zeal` or `wisdom`, and `options` offers both sides of one in hand. `faith` is the stack, `joined` the Faithful cards in the action deck, and `burned` the action cards Teach scrapped. In the Court a Faithful card is a `Court` card of kind `faithful`, attached through `attachments`. `golems` holds the 4 Golem tokens, each in a system or with a seat. A token's `kind` indexes `GOLEMS`. A Sleeping Golem on the map hides its kind (`hidden`), and the search's redeals shuffle those kinds. The Hearth's holder keeps Golems on the card (`slot` null). A Rival's Golem fills resource slot `slot` on their board. `fit`, `empty` and the `arrange` options work around those slots, and an `arrange` choice's `golems` says where each goes. `flagship[seat]` is a Flagship: its system, and its board's 6 Upgrades with an Armor above each (`UPGRADES`, left to right as on the board in arcs-ttpg's `flagship-board.jpg`). The Flagship piece is one of the seat's fresh ships in that system, so control, presence and moves count it. `loose(s, seat)` is the fresh ships something can hit, cede or replace. A move with `flagship: true` counts the Flagship in `fresh`. A hit on `flagship N` hits column N's Armor, or its Upgrade once the Armor is gone. The Intermission's step A runs `resolve(seat)`, the Fate's Act I Resolution card. `RESOLUTION` in `fates.ts` holds the cards it adds to the Court deck. `secondSetup(seat)` is a kept A Fate's Act II setup card. Its objective starts at `FATES[].second`, read off the Act II Objective card in arcs-ttpg's `f0Nb.jpg`. All sixteen A and B Fates are in `SECOND`. A B Fate's start space is `B_FATES[].second`. `equip(seat)` is the part of a B Fate's setup that needs the Flagship. `next()` queues a `replenish` task for the Fates that refill to 8 ships. `secondEnd()` scores the objectives that advance at a chapter's end. A player who failed Act I can't keep their Fate, so only a completed objective reaches a Fate's Act II. `laws` holds the Fate cards in the rules booklet by id: Imperial Protectors (F108), Imperial Quorum (F113), Partisan Seizing (F616), Use Imperial Foundries (F703), the Magnate's F318 to F320, the Advocate's F413 and F414, the Caretaker's F514 and F515, and the Founder's F214, F215 and F222. The Magnate's Monopoly cards are `monopolies`. The Believer's Doctrine and Ideals are `doctrine` and `ideals`. The Commonwealth is `members`, `commonwealth` (the ambition box its marker is on) and `armistices`. `scored` rescores the Commonwealth's ambition with `share`. The B Fates' state: the Pathfinder's `portal`, `opened` and `clues`; the Hegemon's `banners`, `spirited`, `bodied` and `scuttled`; the Planet Breaker's `fragments`, `hammers`, `hammer`, `broken` and `rubble`; the Pirate's `hoard` and `looted`; the Pacifist's `witnesses`, `minted` and `well`; the Peacekeeper's `arsenal`; the Warden's `seats`, read through `lord(c)` and `vassal(seat, c)`. A `steal` or `spend` slot past the board is `WELL`, `ARSENAL` or `HOARD + i`. `TODO.md` lists what isn't in yet. Lore cards don't count a Flagship's buildings, except Hidden Harbors. Galactic Rifles rolls a die for the Flagship like any fresh ship. `map.ts`'s `symbol(s)` is a planet's ID symbol (▲ ☾ ⬡), which `describe.ts` adds to a system's label in a campaign and `WithIcons` draws as Phosphor's triangle, moon and hexagon.
- `scripts/funnel.ts` finds where a Fate's objective engine breaks. A sheet per Fate in `scripts/sheets/F<n>.ts` lists each way the objective advances, from the card text: the method that advances it, the event that gives it a chance, and the chain of links that must hold then. The funnel forces the Fate in one seat at 3 and 4 players (`--players` picks others), counts each source's triggers and how many pass each link, and prints its capacity: the spaces it would give if every link held. `--grant` makes a link true, to size what fixing it is worth. The method: a source with high capacity and a dead link gets sub-links until one names a fixable cause, then a grant, then grouped steps that make the links true. A source with no dead link but a low yield per passing trigger against its `per` needs each trigger to pay more. A grant must change what the advancing code reads: overriding `winning()` helps the Admiral's placements, which read it, and does nothing for ambitions scored at a chapter's end. `--test` and the steps' A/B decide adoption as before. Each link prints its rate given the links before it, then its rate alone. `--picks` prints how often the seat was offered each kind of choice and how often it took one. A choice the seat is offered often and never takes is the cheapest step to try: Dealmakers' Bargain, Parade Fleets and The Arbiter's gift each paid that way. Steps that change where the fleet goes have lost.
- `fated.ts`: `fated()` is Medium with campaign steps first: Fate choice by `WORTH`, each Act's setup, the Imperial Council, Flagship upgrades and a few C Fate steps. `scripts/campaign.ts --test fated` plays it in one seat against Medium, about 25 s for 40,000 campaigns. Its doc comment lists each step's worth and what lost. A step should judge when its play pays, as a good player would. Taking a play whenever it's offered is a draft (`TODO.md`'s goal 3). Each `campaign.ts` and `act.ts` run also saves a row per campaign in `dataset/runs/`: a `meta.json` with the commit and arguments, then a gzipped JSONL file per chunk (`Row` in the script). Each row holds every seat's Fates and Power, plus a row per chapter's end with `value`'s features, resource types, Favors and ambition counts. It takes about 1 KB a campaign. Read the rows with polars or DuckDB through `uv`. `node scripts/runs.ts` shows the newest runs at localhost:3052 (`arcs runs` in `.claude/launch.json`): chunks done, an ETA, and each Fate's wins and completion so far. Rows from different commits don't pool.
- `node --test 'src/*.test.ts'` runs the rules as tests, with a test for each Court card. It also plays 300 random games, the last 150 with Leaders & Lore, and checks that every ship, city, agent, resource, Court card and action card is somewhere.
- `TODO.md` is the plan. `HISTORY.md` is what was tried and measured, by topic. Read its section before a speed pass or a change to the search or the models. New results go there, and only how things stand goes here.
- When you mention a card, in docs or in a reply, link it to `https://buriedgiant.visnup.com/arcs/c/ARCS-<id>`, by the engine's id: [Merchant League](https://buriedgiant.visnup.com/arcs/c/ARCS-F302), [Court Enforcers](https://buriedgiant.visnup.com/arcs/c/ARCS-BC14).

## Playing online

The bots have a second goal beside the guide: to play challengingly, interestingly and for fun with people online. Hard isn't only the guide's simulator. Bot work weighs how a bot plays for a person (its speed, whether its moves make sense, Summits with people), along with its win rate.

A Next.js (pages router) and Convex app like `../hilt`'s, at localhost:3050 with `pnpm dev` (`arcs` in `.claude/launch.json`). `pnpm test` runs the Playwright specs in `src/components/Game.spec.ts` after the node tests, against `pnpm dev`. Its local Convex backend is on 3250 and 3251. The site is titled Arcs. It draws its own map, cards and pieces in `src/components/`. The Court shows each card's image from Buried Giant's card CDN (`cardImage` in `components/Resource.tsx`, by its printed id), with its name and text from `court.ts` as the alt text. A Court, leader or lore card's name shows the image on hover. Faithful cards have no image, so they show their text. The game sets FM Bolyar Pro for titles and Neue Kabel for text (arcs-ttpg's `assets/Fonts`). Those are commercial fonts, so the site doesn't serve them. Optima Bold in caps (`font-display`) and Avenir (`font-sans`) are the nearest that ship with Apple's systems. Marcellus SC, a free web font, is the user's other favorite for titles. Icons are Phosphor's duotone ones, in `components/Resource.tsx`. The map draws campaign tokens from arcs-ttpg's token sheets (`set.jpg`, `set-back.jpg` and `set-f22.png`), at half size in `public/tokens/`. It sizes them against cities as arcs-ttpg's templates do, and `/test/tokens` lays out every token. `vercel.json` deploys Convex (project `arcs`, production `accurate-peccary-135`) with the site (Vercel project `arcs`) from `main`, at arcs.visnup.com. Vercel's `CONVEX_DEPLOY_KEY` must keep its `|`: as `%7C` the build fails with "Please set CONVEX_DEPLOY_KEY to a new key". Setting it from the CLI works: `vercel env add CONVEX_DEPLOY_KEY --environment production --sensitive --force --yes --value "$(pnpm exec convex deployment token create <name> --deployment visnup:arcs:prod)"`. That command passes the key straight from Convex to Vercel. A bare `production` argument makes `env add` ignore piped input and prompt.

- `replay.ts`: a game is its seed and the option index picked at every decision, bots' too. Its state is the game replayed through them. A game saved with `campaign` replays as a `Campaign`, Its Medium bots play `fated`. Its Hard bots play `campaignExpert`, which races `fated`'s top actions and every card play to the chapter's end on 16 redeals (`campaignSearch` in `search.ts`). It takes about 20 s a campaign on one core (`scripts/campbench.ts`). It scores each playout's end by `value` (`value.ts`), a LightGBM model of a seat's chance to win the campaign from 39 numbers (`features`). `scripts/values.ts` writes its rows and `scripts/value.py` fits it. `node ../../packages/kit/pack.ts dataset/value.json src/packed/value.ts` packs it. A whole campaign replays in about 15 ms. Bots pick on a clone with dice of their own, so a bot's random fallback can't change the game's dice.
- `convex/games.ts`: `decide` checks that the pick is for the decision the game waits on and saves it. When a bot is up, it schedules `bots`, an action that picks for the bots up to the next person. `record` saves those picks unless the game has moved on. Bots are Medium (the default) or Hard (`expert` in `search.ts`). When a person's last action ends their turn, the game is `held` until they call `confirm`, so they can still undo. No bot or other person moves while it's held. Choosing "End my turn" needs no confirm.
- `describe.ts` says each option in words. `components/Prompt.tsx` lists your options, but for moves and battles, which you pick on the map. Click a lit system, then a lit neighbor to move there, and step the fresh and damaged ships. A battle steps its dice, starting from the default player's roll. The decision box offers every other option. Components offer some of them too, as shortcuts: plays and seizes on the hand's cards, Influence and Secure on Court cards, spends on your board's slots, and a lit system on the map. Nothing but moves and battles is offered only on a component.
- Others' picks show one at a time, at the lobby's speed (`kit/speed.ts`). Cards and actions take a full step, the rest a third. The log under the prompt says each pick in `describe.ts`'s words, and under it what followed: the engine's log lines (dice, hits, captures, Outrage, scoring), which `say` puts in the site's words. The map lights the last pick's systems. Bots go by their seat's color.

## Interpretations

These are the engine's readings where the rules or the components leave something open. The user confirmed all of them on 2026-12-04.

- Adjacency: systems sharing a thin border are adjacent (rule 4.3.2). In each cluster the planets form a chain, `c.1`–`c.2`–`c.3`, so `c.1` and `c.3` aren't adjacent. Neighboring clusters' planets share a thin border only at 2.3–3.1 and 5.3–6.1, which the FAQ confirms. Thick cracks separate clusters 1|2, 3|4, 4|5 and 6|1.
- A resource fills the leftmost empty open slot. A city returning to the board moves resources out of the slots it covers, into the leftmost empty ones. After every gain, and any discards it forces, the player arranges their resources (`arrange`), as rule 9.2.1 allows. The options fill the slots that cost a raid the most keys first, since an empty slot can't be raided. Options that only swap resources between slots of equal cost count as one. The user asked for this on 2026-12-05.
- A path marker over an out-of-play cluster joins the gates on either side of it. Over two out-of-play clusters side by side, the path joins the gates on either side of both.
- Pips by card, and the dice faces, come from arcs-ttpg's textures and dice templates.
- Surpassing with a 7 always seizes the initiative when nobody has seized it yet.
- Every Loyal ship in the battle system attacks, fresh or damaged.
- With no agent in supply, Outrage covers its slot with a placeholder (`owed`). The next agent to enter the supply replaces it, before the next decision (`settle`). Clearing Outrage clears placeholders first.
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

Five players follow the Beyond the Reach print-and-play's fifth-player kit: all 28 action cards, a 5-card deal plus each player's Mandate (`MANDATE` in `cards.ts`), 27 Power to win, and markers that pay a third place. The user ruled on 2026-12-14:

- A Mandate that leads gets 1 pip. A Mandate that pivots gets as many pips as the lead card.
- A Mandate may copy and may be discarded to seize. Its back names its owner, so it returns to them each chapter. Hard's redeals leave every Mandate where it is.
- The fifth color is pink.
- 5 Player Mix Up 2 prints a second "5C" on planet 6.2. It's 5B. Both the April kit and Kit Two print the typo.

Five-player readings not yet confirmed by the user:

- A Mandate that leads takes any action and may declare any ambition.
- Any card may Surpass a Mandate lead. Among Surpassers the highest number takes the initiative, and a tie goes to the tied player nearest the leader clockwise. A following Mandate never Surpasses.
- Players tied for a place each take the next place down, and nobody else takes it. Players tied for third get nothing.
- The Court row stays at 4 cards.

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

The campaign follows these rulings, from `rules/faq.yml` and the cards repo's `faq/arcs/en-US.yml` and `errata/arcs/en-US.yml` (read on 2026-12-07 at cards 9c23d34 and rules d9915d3). In the cards FAQ, each `faq:` block belongs to the `card:` line after it.

In the engine:

- "Like they are Loyal" means no control needed and, for a tax, no Captive (rule 23.1.15). Imperial Authority taxes that way.
- Securing the Council doesn't refill its place in the Court, and no attached card slides down. The Council never leaves the Court. It leaves only as a reminder (rule 16.3.3).
- Council Intrigue can flip a Council that's out of the Court. The Council returns to the Court and doesn't resolve that round.
- For an Imperial Demand, the First Regent alone picks which resource each Regent gives (rule 19.2).
- Objectives that advance at the end of a chapter advance after ambitions score (rule 6).
- An objective marker stops at 0 (rule 12.5.1).
- Free buildings past the supply are proxies (the Free States' Empty Supply rule). Any other replace does nothing when the supply is empty (rule 22.3.5).
- Song of Freedom frees only a city its securer controls. In its Crisis, a tie for the most Power goes to the tied player nearest the initiative in turn order.
- Diplomatic Fiasco counts agents after the card's own agents return.
- A Rival can force a resource off Merchant League by returning a Favor in the Call to Order.
- Frozen resources count as resources you have (rule 13.3.1), so Merchant League's count for ambitions.
- Guild Overseers counts second place in an ambition worth 0 Power. It blocks Guild cards' Prelude actions and new actions. It doesn't block abilities like Galactic Bards'.
- The Partisan doesn't advance for keeping the initiative. No Outrage stops the Partisan advancing for Tyrant.
- Informants: with several cards tied for the highest number, the giver picks. A hand of only Event cards can't spy.
- The Admiral advances for agents taken as Trophies when a battle's destroyed city ransacks the Court. The Admiral doesn't advance for an undeclared ambition.
- The Raid Dice Limit allows raid dice against the Empire and the Blight, since neither has a Loyal building on the map (rule 7.7.1). Their keys find nothing to steal.
- Golems aren't resources. Nobody trades them in a Summit in Act I. A raid can take them. The Hearth always has room, so a Rival's spent Golem can always go to the Hearth's holder. The Warrior Golem doesn't override the Truce Law.
- Spreading the Faith (errata): attach first, then scrap. No attach, no scrap.
- Destroying a Free city Provokes Outrage. Its ransack takes nothing, since a ransack secures cards with the defender's agents and the Free States have none.
- Dealmakers: the Court refills after the Rival secures, before the Bargain's influence and secure.
- Ancient Holdings' slot holds a Golem.
- Taking a Golem needs no empty slot. With none, it bumps a resource, and the taker discards (rule 9.2.1). That covers raids, Transfer Golem, Stone-Speakers and the Unstable cards' When Secured.
- Ancient Holdings transfers like other lore, with its resource or Golem (card FAQ, Knowledge Set Free).
- The Magnate's exception tracks pieces (`lent`): a Rival giving back a piece the Magnate gave them this Summit advances nothing.
- Stone-Speakers rolls the event die. Its Court Crises reroll both dice, since that roll wasn't for an Event card (rules, Court Crises).
- A protected Guild card has `keys: 0`, and no raid or steal takes it (rules, Protected Guild Cards).
- An attached Vox card resolves its When Secured when its card is secured (rules, Attaching Cards). Every Court removal so far names where its agents go (Crises, Breaking Worlds, Sate), so none slides agents onto an attached card.
- Players choose Fates secretly and reveal them together (`picked`).
- Act II setup tucks Partisan Seizing (03) under the map, so a later switch of Fate keeps the Outrage (card FAQ, Partisan Seizing).
- Command Chaos and Plot to Kidnap attach their card only from a player or the card play area (card FAQ).
- Counting covers everything in the play area (rules, Resources: Counting). Honor Guard's Weapons and Rebuke of the Keepers' Relics count the Hoard, Vault, Arsenal, Well, Cartels, Monopolies, Merchant League and the Trust.
- The Young Light may sit beside a card with a Union. A card takes one Union (card errata on the Unions). When a Union and The Young Light claim one card, the first in Choice Order draws it.
- Book of Liberation's "cannot harm" covers every harm: battles, the Warrior Golem, Break World and Breaking Gates.
- Disgrace: harming any Free building ends a membership (card errata). So does choosing the Free States as defender, even with no hits (card FAQ). That choice resolves after hits and before raids.
- The Armistice scatters its agents in When Secured, onto cards already in the Court, before the refill (rules, Secure).
- Banners are harmed and repaired like buildings (F1003). A destroyed Banner is a Trophy (`tattered`, `spoils`). Breaking Worlds puts Bunkers and Banners on its card (card FAQ).
- Break World harms every building on the planet with no hits. Its buildings go on the card, not to Trophies, and nobody ransacks (card errata).
- Witnesses the Pacifist controls ride along with any move of their Loyal ships, Catapults included (card FAQ).
- Claim Fief attaches only above a card with no attached card (rules, Attaching Cards). The Seat is mandatory when there's a city for it (card errata). A forced claim with no such card ignores that requirement (rules, Forced Attach).
- Feudal Law: a Lord who chooses their Vassal as defender in the Fief harms them, even with no hits, and so does a Vassal who chooses their Lord (card FAQ).
- Blight Society's Psionic is offered before Anger's Blight Crises too.
- The Arbiter's limit counts only resources. Trophies and Captives go to any Rival (card FAQ).
- Feudal Courts: a ransack is a secure, so the ransacker must be the Fief's Lord or a Vassal. A Seat that returns takes its Court token (card errata).
- The attacker picks which building takes each hit, the Bunker included. A destroyed Bunker is a Trophy (`wrecks`), and it counts for Warlord.
- The forced Forgive needs no empty slot. The Rival discards if full (card errata).
- Ire of the Tycoons bars the Guardian from Tycoon, but the Guardian may declare Tycoon as Edenguard (card FAQ). Its Tycoon declare is always Edenguard.
- The Twisted Passage: "Rival" means another player, so players may battle Imperial ships and Free buildings there. It's a gate, so Gate Stations and Gate Ports build there, and its cities are Psionic.
- Passage Storms hits each piece there once. Blight is Tough, so one hit does nothing. A Flagship takes its hit on its rightmost Armor, then Upgrade (rules, Flagships in Events). Nobody takes Trophies.
- The Believer's Act II advances by all the Power an untied first place gains, city bonus included. The card says to count it, with an example of 5 and 5 advancing 10.
- The Pacifist's Spread Empathy advances for each Psionic spent in the Prelude while Empath is declared. A resource spent as Psionic through Loyal Empaths counts too (card FAQ). HRF advances for any resource paid in the Prelude while Empath is declared (`game.scala:1182`), which the FAQ's question rules out. That reading took `fated`'s Pacifist from 13.5% complete to 30.8%, with wins unchanged at 68% (20,000 campaigns each, 2026-12-10). So HRF players' Pacifist rates are on an easier rule.
- The Warden's "each Seat you control" counts a Seat in a system the Warden controls. The card's next line says "Lord" where it means Lord, and HRF counts system control too (`fate-warden.scala:2314`).
- The Pirate's Embarrass Your Rivals with Riches advances 2 for each type, as the printed card shows (arcs-ttpg's `f12b.jpg`). The cards repo's text lost the 2 in its 2024-08-19 "symbol fixes" commit (f039aeb), which turned `symbol:2` into an empty clock. HRF advances 2 too.
- The Judge's Balance the Reach counts only declared ambitions. The rules define first place only for an ambition that scores, one with a marker in its box (rules, Scoring Ambitions). An ambition nobody qualifies for has no first place, so it never counts. HRF reads it the same way.

Not in the engine yet:

- A card can attach to the Council on its Decided side, even while it's tucked under a played card (rule 13.2). Recover offers only cards in the Court row.
- Frozen resources and protected Guild cards can't be given, even when a returned Favor forces it (rule 17.2.1.4). Merchant League is the exception above.
- Cards that hold resources have slots for them (rule 9.3.1).
- In the campaign, all hits resolve before effects that trigger from harm (rule 7.7.1).
- Rogue Admirals: a Regent with it may attack the Empire alone, and against another Regent adds any number of the Imperial ships. The rest defend.

Campaign readings no ruling covers, not yet confirmed by the user:

- Ships that a Blight Crisis or the intermission destroys return to their supplies. Nobody takes them as Trophies.
- A Regent may battle with Imperial ships alone where the Presence Law lets them act. Requiring a Loyal ship moved no Fate's wins or completion by more than about 2 points (2026-12-10).
- An Event card can't be the card discarded to seize. A 2-player mulligan keeps Event cards.
- A forced Promise Favor in Call to Order would return a Favor to gain one, so the engine doesn't offer it.
- Use Imperial Foundries replaces a damaged Loyal ship with a damaged Imperial ship. Bots get the choice in about 1 Admiral campaign in 200 (2026-12-10).
- Imperial Authority taxes without a Captive only where the Steward couldn't tax the city otherwise.
- A Regent with no resource, Trophy, Captive or agent for a Demand becomes an Outlaw only if the First Regent chooses. Always exiling moved `fated`'s fair share by -0.017 (±0.021, 40,000 campaigns, 2026-12-10).
- A Rival's Golem costs its slot's keys to raid. A flat 1 key moved a Golem-raiding Caretaker's fair share by +0.022 (±0.022, 2026-12-10). Medium never raids Golems.
- The player who spends or discards a Golem picks the Rival's empty slot it goes in. The Rival rearranges it the next time they take a resource or a Golem. The leftmost empty slot instead moved a Caretaker's fair share by -0.002 (±0.021, 2026-12-10).
- A player may discard a Golem in place of a resource only when a Rival has an empty slot or holds the Hearth. Otherwise they'd keep it. Bots never discard a Golem (none of 13,839 chances, 2026-12-10).
- A Golem in a slot that closes moves to an open slot, and the resource there joins the ones to discard.
- Dealmakers' Bargain: the Rival needs more agents on the card than each other player, the Steward included. The Rival resolves the card's When Secured. The Bargain's influences and secure are the plain actions. The Steward takes them if they can, and the influences stop when their agents run out.
- All 4 Golems flip to Awake in a Caretaker's Act II and Act III setup, those on the map too. Without a Caretaker they stay as they are. Among bots no Golem is on the map by then (1,500 campaigns, 2026-12-10).
- The Protector Golem repairs every damaged Loyal ship. Its spender picks other owners' ships by owner: all of an owner's or none.
- The Warrior Golem destroys every damaged ship in the system that its spender may harm. A Regent's Warrior spares Imperial ships, and Rival Regents' ships where Imperial ships are. Loyal ships return to the supply. It leaves Blight alone, since Blight aren't ships. Sparing nobody moved a smiting Caretaker by +0.008 (±0.021, 2026-12-10). Medium never smites.
- The spender picks which Rival gets a spent Golem. It goes there Sleeping.
- Stone-Speakers takes every Golem from Rivals, since the engine reads "any" as all. For a Caretaker who always hushes, taking one cut Act I completion from 28.8% to 22.7%, with wins flat (20,000 campaigns, 2026-12-10). Medium never hushes. On a declare before the turn begins, the turn never starts, Prelude included. On a declare mid-turn, the turn loses its pips and Prelude.
- Golem Beacon wakes the Golems it takes when its user is in first place alone for a declared ambition.
- A Faithful card copies face down, so the engine offers one copy for it. A Faithful card scrapped by Teach leaves the game.
- A Faithful 7 that Surpasses may still seize by discarding a second card.
- Faithful Disciples needs first place alone in the ambition just declared, counted after the declare.
- Teach's suit is any planet type where the Believer has a Loyal city.
- Act II setup: a gate with a Flagship has ships, so it gets no Blight.
- A Flagship builds its 1 ship a turn (2 with a Ship Crane) on top of what starports in its system build. The ship is damaged if a Rival controls the system.
- A Flagship that attacks with no fresh starport on its board collects no die. Other Loyal ships there still collect theirs.
- A hit on a Flagship with no Upgrade left does nothing. A destroyed Upgrade or Armor is a Trophy, like a building.
- In a Crisis, hits go to other fresh Loyal ships, then to the Flagship's Armor and Upgrades, then to damaged ships.
- Control Array taxes without a Captive only where its holder couldn't tax the city otherwise, like Imperial Authority.
- A player with no ships on the map places 3 ships at a gate of their choice, then the Flagship there (FAQ on rule 20.1.1). The FAQ says step D of the Intermission. The engine does it at the Flagship's setup, since players pick a Flagship Fate in step F.
- Tax Collectors: the taxer picks the supply or the Outlaw's board. The board is an option only when the Outlaw has that resource.
- Hunter Squads rerolls like Seeker Torpedoes: the attacker picks which assault faces to reroll, once.
- Empire Falls hits each Imperial ship once: fresh ones become damaged and damaged ones are destroyed.
- "Bury this if you're an Outlaw" also buries the card when an Outlaw secures it.
- The Regent who takes Imperial Quorum's Imperial Action picks Escalation's system.
- Imperial Protectors spares a system with a fresh Imperial ship, as its reminder says.
- The Partisan's "play an action card while you have the initiative" is leading. A follower who seizes does it after playing.
- People's Hero advances by the Partisan's Guild cards after the Outrage clears.
- Clearing Outrage returns an agent only if one is missing from everywhere else an agent can be.
- A Partisan who switches Fates after Act I scraps Partisan Seizing and clears their Outrage, as the card says.
- Outrage Spreads' Crisis reads the rolled planet as the rolled symbol's planet in the rolled cluster.
- Imperial Defectors replaces Imperial ships only as far as the Outlaw's supply goes. The rest stay. With no Outlaw it does nothing.
- An Outlaw who secures Command Chaos buries the attached Officers before they may become a Regent.
- The Admiral's Act II counts a Trophy taken in any battle, attacking or defending. Captives count from securing and from taxing.
- Monopolies: the holder's own supply counts toward "more than half". The total in play is 5 minus the resources on the 2-player ambition boxes. A deal needs consent only from a third-party holder. The engine doesn't offer a forced resource deal that needs consent, unless Call to Order compelled it.
- War Profiteering adds the Weapons the holder has. A Cartel's or a Monopoly's supply adds to its ambition.
- A scrapped Golem is nowhere. The Seeker moves the Flagship too. The Protector's Crisis repairs Rivals' and Imperial ships.
- Lore under Librarians' attachment counts as securing lore, so the Caretaker advances 2.
- Liaisons gain on every Copy of their action. The "may" is always taken. A Liaison's Prelude attaches to any Court card with no agents, the Council included.
- Guild Struggle gives to the next seat in turn order. A protected Guild card can't be forced in a Summit.
- Advocate's Demand: a Rival with no agents gives the card. An Advocate with no agents gives no Favor. Guild Overseers leaves before the failed Resolution counts suits. Its search treats cards of one id as one.
- Faithful cards print the any-ambition symbol, so they still declare any ambition after Pluralistic Faith goes. Doctrinal Faith covers every declare in a round where the player played a Faithful card, face down too.
- The Set Doctrine edict asks whoever holds The Young Light as a Guild card.
- Plot to Kidnap's When Secured shuffles the action discard pile.
- Political Intrigue: left is the next seat. A player with no agent gives no Favor. With 2 players the moon gives the one Rival 2 Favors.
- Book of Liberation builds a Free building where the Founder could build a Loyal one, outside Empire-controlled systems. It takes the Free States out of the Founder's battles.
- Commonwealth Membership: a Member taxes Free cities on planets, builds ships at Free starports, builds beside Free buildings, repairs them and Catapults from Free starports, wherever no fresh Imperial ship is. Those pieces are fresh.
- The Armistice stops a Member's battles against Members and the Free States, and their other harm. Securing it scatters the card's agents one at a time. The secured card's When Secured sees no Loyal agents. Any Member may hold the least Power alone, a lone Member included.
- The Commonwealth Ambition: the Founder places the marker on the ambition they just declared, once a chapter. A winning non-Member gains double first and second place plus their city bonus. A neutral win at 2 players gains nothing. The Founder's "win an ambition" still reads individual places.
- The player to the Pathfinder's right picks the Portal's planet (`hide`), any planet on the map, as the card says. Medium makes the Pathfinder's way there long: each hop costs 1, a hop into Blight or a Rival's system 1 more, and a cluster where the Pathfinder can't pay for a Clue 3 more. Players only see what a Clue's X or Check says, and the search's redeals draw the Portal from the planets the Clues allow. A third Clue takes the oldest off the map.
- The Pirate picks its Haven, then places its 2 True and 2 False Rumors, each on a different planet on the map (`rumors`). Medium hides the Haven farthest from Rivals' ships. It spreads the Rumors over as many clusters and symbols as it can, so they point at as many planets as can be. The search's redeals draw the Haven from the planets the Rumors a seat has seen allow.
- Blight doesn't stop a Banner. Blight is neither ships nor buildings ("Destroy all buildings in systems that have Blight and no ships"). HRF reads it the same way. Until 2026-12-08 the engine counted Blight, and no bot ever completed the Hegemon.
- The Planet Breaker's broken buildings go to `rubble`. A Rival answers the Hammer with a battle there, through `resist`.
- The Pirate always places stolen resources on the Hoard.
- The Pacifist's gained Psionic always goes to the Well. A flipped Witness is a sixth Psionic (`minted`).
- The Blight Speaker, Pacifist, Peacekeeper and Warden replenish 1 ship a system, each system once.
- The Peacekeeper's Weapons always go to Arsenal Keepers, stolen ones included. Oath of Peace returns every Trophy but Blight to its owner's supply. Warlord still scores, and then the Peacekeeper's Power goes back. With a Peacekeeper, no Weapon goes in the Warlord box in Act II at 2 players.
- The Warden: a Fief's cities are the cities on the map in the cluster, the gate's included, and no Flagship's. Feudal Law's harm is a hit or a choice of defender: a Lord's on a Vassal in the Fief, or a Vassal's on the Lord, Provokes Outrage of each planet type in the cluster that has a city. Raids aren't checked. A raid always follows a choice of defender, which already counts as harm. The Lord title cards aren't cards in the engine.

The user confirmed these campaign readings on 2026-12-07:

- A Regent adds all of the Imperial ships in the battle system or none.
- Act II setup, 2 players: each of the 2 number die rolls places its cluster's 3 resources, so the same cluster rolled twice places 3 of each of its types.
- Slipstream Drive's "other ships" take Imperial ships along under the Movement Law.
- The Steward's failed Resolution adds the Dealmakers from their Fate set, from wherever it is.
- Imperial Quorum: 0 can be the most, so a lone Regent has the most starports and the most cities, even with none built.
- The Pacifist's Forgive takes an Outrage slot's agent as the Favor even when the slot holds a placeholder.
- A Resettle with no ship in supply removes the Flagship without a ship in its place.

The user confirmed these campaign readings on 2026-12-09:

- The Guardian's Act III objective starts at 20, 18 or 16 at 2, 3 and 4 players, as the card prints. HRF (`../../../haunt-roll-fail`) starts it at 15.
- A declared ambition that nobody qualifies for is still declared, and it still scores ("Score each ambition that has any number of ambition markers"). The Qualifying rule's own example calls it declared. So it blocks "or it's not declared" for the Guardian, the Redeemer and the Naturalist, and its Conspiracies are revealed. With nobody in first place, each counts as wrong. HRF counts it as undeclared and leaves its Conspiracies facedown. HRF's reading changed no Fate's completion or wins by more than half a point (20,000 `fated` campaigns for each of those four Fates).

The user confirmed this campaign reading on 2026-12-10:

- A Guild card whose Prelude discards it may be discarded in the Prelude with no effect, as HRF allows ("Discard Guild Cards with No Effect", `game-common.scala:1234`). Rule 8.1.3 doesn't say the effect must happen, and the FAQ on rule 9.1 allows the same for resources. Guild Overseers' first-or-second-place limit applies. An Advocate holding Guild Overseers advances 3 for each. The engine offers these discards last among the Prelude's options, in campaigns only.

The user confirmed these campaign readings on 2026-12-11:

- Song of Freedom's Crisis frees any Loyal city of the player with the most Power, controlled or not. The card FAQ's "you must control it" covers the When Secured. HRF reads it the same way.
- Spore Guides: the Naturalist picks each agent that returns from the Court (`spores`, one `recall` at a time).
- A Flagship's starport Upgrades and Armor are Loyal starports in its system for Use Imperial Foundries and Escalation's fallback (rule 20.6.1, `starports`). Imperial Quorum's counts already include them (`built`).
- A player has the resources on their Cartel cards (card FAQ, Keeper's Trust), so `owned` counts a held Cartel's supply. Cartels and Monopolies never share a campaign: only a failed Magnate adds the Cartels, and only a kept one brings the Monopolies.

The user confirmed this campaign reading on 2026-12-14:

- Golem tokens' Sleeping sides are all the same. Only the Awake side shows the kind, so nobody knows a Sleeping Golem's kind on the map. A player's Golem shows its kind ("Its Awake side is public if a player holds it", F505). No Golem returns to the map. Two other campaign tokens hide information face down, and the engine already hides both: the Pirate's Rumors and the Conspirator's Conspiracies (arcs-ttpg's `set.jpg` and `set-back.jpg`). The other two-sided tokens show public state on both sides: the Believer's Ideals, the Pathfinder's Clues and Pilgrims, the Planet Breaker's Fragments, the Pacifist's Witnesses, the Peacekeeper's Ceasefires and Blight. Banners, Seats, Courts, Bunkers and the Portal print the same face on both sides.

Campaign Kit One plays with `KIT=1`. The user ruled on 2026-12-14:

- The kit's Vox cards replace every copy with their id, the Fate sets' copies included.
- Free States Revolt's securer picks how many resources to gain.

The user confirmed these Leaders & Lore readings on 2026-12-07:

- Cryptic's agents on the Material and Fuel Outrage slots are Outrage of both.
- Railgun Arrays' hit comes before the attacker picks dice, as the card says. After the hit, the attacker picks dice for the ships left (`railgun` task).
- Galactic Rifles rolls at most 6 dice, since there are only 6 skirmish dice. Everything after the roll happens as in a battle (rule 7.7.2 on): a city it destroys Provokes Outrage and ransacks.
- Gate Ports captures on a Sprinter Drives move too. Sprinter Drives grants another move, and Gate Ports triggers on moves.
- A gate city destroyed Provokes Outrage of each of its types. It ransacks once, since it's one city.

Act III readings no ruling covers, not yet confirmed by the user:

- Blight Society and Blight Fury: "Blight you control" is the Blight in a system you control. A Blight move is the move action's, one hop with any of the Blight there. Blight Society's agent scrap counts each action (a pip, a Guild card's action), so one battle scraps one agent. Its Psionic spares the systems with any of the Naturalist's Loyal ships, damaged ones too.
- Vow of Fairness offers each Trophy and Captive as its own steal for 1 key, after the raid's other steals are offered. The Arbiter's limit is the Rival's empty slots when scoring starts.
- Feudal Courts (`courts`): a Court token goes on the card just influenced, if it had no agents. The limit covers the influence and secure actions and Dealmakers' Bargain. A ransack takes a card with a token only in a battle in its Fief.
- The Caretaker's grand ambitions always scrap: their last lore card other than the Golem Hearth, and a Golem they have.
- Warden's Levy ships take 2 hits each, like ships. The first hit damages a fresh one, and once all are damaged the next destroys one (`scarred`).
- A Bunker's destroyer scraps a Survivalist's Captive of another Rival first, then one of their own. A repair clears all its hits. Blight Crises hit only ships, so they never harm a Bunker.
- Sower of Division: "get the initiative marker from Surpassing" means it changes hands. A Partisan who keeps it by Surpassing places nothing. The Rival's slot counts as their Outrage, without discards. When the Rival clears it, the agent goes back to the Partisan.
- Conspiracies: the secure's refill offers each of the Conspirator's Guild cards and each ambition box with no marker. A Council secure doesn't refill, so it offers nothing.
- A Rival who secures a Vox card with another Vox card attached guesses once for each, as HRF does.
- The Overlord's setup Outrage goes on any planet type, and its 2 ships on any planet of that type.
- A Psionic Monopoly holder who must consent to the forced Forgive and hasn't been forced blocks it.
- Judge's Chosen: nobody holds it until the first Judge Sets Agenda. The Chosen moves, battles with and repairs the Judge's ships the way a Regent does Imperial ships, without Loyal ships of their own. The Judge's Flagship rolls its die and moves with the last of the Judge's fresh ships that leave its system. The Chosen doesn't use the Flagship's board or take hits on it. A Chosen who is also a Regent acts with both fleets. Choices carry the Judge's ships in `judged`, apart from `imperial`. The Judge's ships ignore the Movement Law.
- Each Rival of the Pirate guesses the Haven among the planets they control, in turn order, before the winner is named. A Rival who controls no planet doesn't guess.
- The Redeemer's Relic scrap and the Haven guesses come after the chapter's other scoring. A completed objective is checked after the Relic scrap (`verdict`).
- Resettling is offered at the start of Act III's first chapter, to each C Fate with a Flagship.
- The Gate Wraith's Breaking Gates uses the Wraith's own starport first, then a Free one, then a Rival's (Catapult Overdrive). With no starport, it's the Flagship's Slipstream Drive.
- A Passage token's gate is out of play like a blocked cluster's. Its buildings return to their supplies. Its ships, Blight, Flagships, Golems and Witnesses go to the Twisted Passage.
- The setup's Passage goes on any gate the Wraith picks, and its pieces go to the Twisted Passage too.
- Blight a Crisis places on a gate with a Passage goes to the Twisted Passage, and so do ships the Golem of the rolled cluster's gate gathers. A Blight Crisis of a rolled cluster leaves the Twisted Passage alone, since it's in no cluster.
- Every ship destroyed while a Gate Wraith plays goes to The Dead Live, Imperial ships and Crisis losses included. Trophies of ships taken this chapter return there after scoring, whoever holds them.
- Blight in the Twisted Passage has Blight Crises, and Blight Society moves it out like ships. Players move out of it with the move action, and a ship or Blight leaving it rerolls the event die.
- Passage Storms' When Secured moves ships of the securer from the Twisted Passage to any planets, one move at a time, until they stop.
