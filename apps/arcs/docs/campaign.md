# The Blighted Reach campaign

`campaign.ts` holds `class Campaign extends Game`. Cards and Fate data are in `fates.ts`, from the cards repo's `blightedreach.yml`. I read objective start spaces, Faithful pips and the dice faces off arcs-ttpg's `campaign/` textures. `RULINGS.md` lists what isn't in yet.

## Acts and Intermissions

- `new Campaign({ players, rng, fates })` sets up and deals Fates, or seats `fates`. Then it plays Acts I, II and III: 3 chapters each, and 4 in Act III.
- Each seat is dealt 2 of the 8 A Fates. `READY` lists all 8. Scripts import it.
- `intermission()` runs steps A to E after each Act.
- After Act I, step A runs `resolve(seat)`, the Fate's Act I Resolution card. `RESOLUTION` in `fates.ts` holds the cards it adds to the Court deck.
- After Act I, step F runs too: each seat picks a Fate from `offered`, and `next()` sets up Act II.
- A player who failed Act I can't keep their Fate. So only a completed objective reaches a Fate's Act II.
- `secondSetup(seat)` is a kept A Fate's Act II setup card, or a B Fate's. A kept A Fate's objective starts at `FATES[].second`, read off the Act II Objective card in arcs-ttpg's `f0Nb.jpg`. A B Fate's starts at `B_FATES[].second`.
- `equip(seat)` is the part of a B Fate's setup that needs the Flagship. `next()` queues a `replenish` task for the Fates that refill to 8 ships.
- `secondEnd()` scores the objectives that advance at a chapter's end.
- After Act II, step A runs `conclude(seat)`, the Fate's Act II Resolution card. Each seat that failed picks a C Fate (`C_FATES`, F17 to F24).
- `thirdSetup(seat)` is a Fate's Act III setup. `grand(seat)` is an A or B Fate's two grand ambitions, which score with the declared ones.
- `thirdEnd()` scores the C Fates' objectives after a chapter's scoring. A completed one with at least 1 Power wins the game. Otherwise the most Power wins after Act III's fourth chapter.
- Random campaigns reach all 24 Fates only when the objectives are forced to 0.

## Seats and pieces

- Imperial ships, Blight and Free buildings are seats `E`, `B` and `F`, past the players in `fresh`, `damaged`, `buildings` and `trophies`.
- The Gate Wraith's Twisted Passage is a 25th system, `TWISTED`. It exists only once a Gate Wraith sets up. Loops over `SYSTEMS` skip it. Battles, Blight moves and Blight Crises loop to `fresh.length` to include it. Gate builds and taxes loop to `buildings.length`.
- `passages` are the gates with a Passage token. `breach(gate)` blocks the gate, joins its neighbors to the Passage in `adj` and moves its pieces there.
- `twist` is the event die's symbol beside the Passage. `adj[TWISTED]` holds the planets with that symbol.
- `dead` is the ships on The Dead Live.

## Summits

Summits are propose and accept. A `talks` task goes round the table. Each proposal is an `offer` (what I do for you), an `ask` (what you do for me) and an `answer`. Before the `ask`, an `add` puts one more action on either side (17.2.2). `beside` finds what can still join, and `exchange` resolves the whole proposal. A player makes at most 3 proposals a Summit.

## Faith

- A Faithful action card is a `Card` with `faithful: true`. Its suit is the side it shows, `zeal` or `wisdom`. `options` offers both sides of one in hand.
- `faith` is the stack. `joined` is the Faithful cards in the action deck. `burned` is the action cards Teach scrapped.
- In the Court, a Faithful card is a `Court` card of kind `faithful`, attached through `attachments`.

## Golems

- `golems` holds the 4 Golem tokens, each in a system or with a seat. A token's `kind` indexes `GOLEMS`.
- A Sleeping Golem on the map hides its kind (`hidden`). The search's redeals shuffle those kinds.
- The Hearth's holder keeps Golems on the card (`slot` null). A Rival's Golem fills resource slot `slot` on their board.
- `fit`, `empty` and the `arrange` options work around those slots. An `arrange` choice's `golems` says where each goes.

## The Flagship

- `flagship[seat]` is a Flagship: its system, and its board's 6 Upgrades with an Armor above each. `UPGRADES` lists them left to right, as on the board in arcs-ttpg's `flagship-board.jpg`.
- The Flagship piece is one of the seat's fresh ships in that system. So control, presence and moves count it.
- `loose(s, seat)` is the fresh ships something can hit, cede or replace. A move with `flagship: true` counts the Flagship in `fresh`.
- A hit on `flagship N` hits column N's Armor, or its Upgrade once the Armor is gone.
- Lore cards don't count a Flagship's buildings, except Hidden Harbors. Galactic Rifles rolls a die for the Flagship like any fresh ship.

## Fates' state

- `laws` holds the Fate cards in the rules booklet by id: Imperial Protectors (F108), Imperial Quorum (F113), Partisan Seizing (F616), Use Imperial Foundries (F703), the Magnate's F318 to F320, the Advocate's F413 and F414, the Caretaker's F514 and F515, and the Founder's F214, F215 and F222.
- The Magnate's Monopoly cards are `monopolies`.
- The Believer's Doctrine and Ideals are `doctrine` and `ideals`.
- The Commonwealth is `members`, `commonwealth` (the ambition box its marker is on) and `armistices`. `scored` rescores the Commonwealth's ambition with `share`.
- The Pathfinder's state is `portal`, `opened` and `clues`.
- The Hegemon's is `banners`, `spirited`, `bodied` and `scuttled`.
- The Planet Breaker's is `fragments`, `hammers`, `hammer`, `broken` and `rubble`.
- The Pirate's is `hoard` and `looted`. The Pacifist's is `witnesses`, `minted` and `well`. The Peacekeeper's is `arsenal`.
- The Warden's is `seats`, read through `lord(c)` and `vassal(seat, c)`.
- A `steal` or `spend` slot past the board is `WELL`, `ARSENAL` or `HOARD + i`. A `steal` slot can also be `TRUST + i`.
- `grant(seat, id)` and `hire(seat, card)` give a seat a Fate's lore or Guild card, and count it in `issued`. `forget(id)` takes a lore card back.

## Campaign Kit One

A `Campaign` made with `kit: true` plays Buried Giant's Campaign Kit One. Online, the lobby sets it for each game. `KIT=1` in the environment turns it on for a script's `new Campaign`. A replayed game goes by its own `kit`. `src/kit.test.ts` sets it before importing the engine. `halls: true` adds the kit's seven new Fates (`src/halls.ts`), dealt before the others. `HALLS=1` does it for a script. `HRF=1` plays Haunt Roll Fail's readings where they differ from ours, only for comparing with people's numbers (`scripts/reality.ts`).

## The campaign's Medium: `fated.ts`

- `fated()` is Medium with campaign steps first: Fate choice by `WORTH`, each Act's setup, the Imperial Council, Flagship upgrades and a few C Fate steps.
- Its doc comment lists each step's worth and what lost.
- A step should judge when its play pays, as a good player would. Taking a play whenever it's offered is a draft (`TODO.md`).
- The campaign's Hard, `campaignExpert`, races `fated`'s top actions and every card play to the chapter's end on 16 redeals (`campaignSearch` in `campaign-search.ts`). It takes about 20 s a campaign on one core (`scripts/campbench.ts`).
- It scores each playout's end by `value` (`value.ts`), a LightGBM model of a seat's chance to win the campaign from 39 numbers (`features`). `scripts/values.ts` writes its rows, and `scripts/value.py` fits it. `node ../../packages/kit/pack.ts dataset/value.json src/packed/value.ts` packs it.

## Measuring Fates

- `scripts/campaign.ts --test fated` plays `fated` in one seat against Medium. 40,000 campaigns take about 25 s.
- Each `campaign.ts` and `act.ts` run also saves a row per campaign in `dataset/runs/`: a `meta.json` with the commit and arguments, then a gzipped JSONL file per chunk (`Row` in the script). It takes about 1 KB a campaign. Rows from different commits don't pool.
- Each row holds every seat's Fates and Power. It adds a row per chapter's end with `value`'s features, resource types, Favors and ambition counts. Read the rows with polars or DuckDB through `uv`.
- `node scripts/runs.ts` shows the newest runs at localhost:3052 (`arcs runs` in `.claude/launch.json`): chunks done, an ETA, and each Fate's wins and completion so far.

## The funnel: `scripts/funnel.ts`

- The funnel finds where a Fate's objective engine breaks. A sheet per Fate in `scripts/sheets/F<n>.ts` lists each way the objective advances, from the card text. Each source names the method that advances it, the event that gives it a chance, and the chain of links that must hold then.
- The funnel forces the Fate in one seat at 3 and 4 players. `--players` picks others. It counts each source's triggers and how many pass each link. It prints the source's capacity: the spaces it would give if every link held.
- Each link prints its rate given the links before it, then its rate alone.
- `--grant` makes a link true, to size what fixing it is worth. A grant must change what the advancing code reads. Overriding `winning()` helps the Admiral's placements, which read it. It does nothing for ambitions scored at a chapter's end.
- `--picks` prints how often the seat was offered each kind of choice, and how often it took one. A choice the seat is offered often and never takes is the cheapest step to try.
- The method: give a source with high capacity and a dead link sub-links until one names a fixable cause. Then try a grant, then grouped steps that make the links true. A source with no dead link but a low yield per passing trigger against its `per` needs each trigger to pay more.
- `--test` and the steps' A/B decide adoption.
