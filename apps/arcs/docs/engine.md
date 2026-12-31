# The engine

## The base game's data

- `map.ts`: the 24 systems, each planet's type and building slots, adjacency, and the 12 setup cards. The planet data and setup cards come from arcs-ttpg's `map.json` and `setup.json`. `symbol(s)` is a planet's ID symbol (▲ ☾ ⬡). `describe.ts` adds it to a system's label in a campaign. `WithIcons` draws it as Phosphor's triangle, moon and hexagon.
- `cards.ts`: the 28 action cards. Their pips come from arcs-ttpg's `action.jpg`.
- `court.ts`: the 31 base Court cards with their text, from the cards repo's `arcsbasegame.yml`. The cards repo is checked out at `../../../buriedgiantstudios/cards`.
- `leaders.ts`: 16 leaders and 28 lore cards. The base box's 8 and 14 come from the same file. The Leaders & Lore pack's 8 and 14 come from `leaders-lore.yml`, with its errata. Each leader's starting pieces and resources come from arcs-ttpg's `leader.json` and `leader-2.json`.

## Lost Vaults & Fated Leaders

These come from the print-and-play, whose transcript is `rules/kit-three.md`. Each is an option of `new Game`.

- `vaults.ts`: the new Court deck, 31 cards (`vaults`).
- `artifacts.ts`: the 11 artifacts and the 10 new leaders, the four Fated Leaders included (`artifacts`).
- `politics.ts`: the 6 Reach Politics cards (`politics`).
- `features.ts`: the 4 Reach Features (`feature`).

## Leaders & Lore

- `new Game({ leaders: true })` lays out players + 1 of each, from all 16 leaders and 28 lore. Players draft them in reverse turn order before placing pieces. The map shows each player's A, B, and C systems while they do (`starts` in `Map.tsx`). Starting resources stay in the 2 leftmost slots. Games saved without `fixed` still let players arrange them.
- The campaign's lore deck holds all 28 lore cards. The campaign's setup says "Use the same lore deck as you use in the base game. You can add any lore cards you want from expansion packs."
- The Shaper's Mythic types live in `game.mythic`, read through `game.planet(s)`.
- `sim.ts --leaders` plays with them. So does a game online when the lobby's box is ticked.
- Bots draft the card worth the most in `WORTH` (`players.ts`). `scripts/lore.ts` measures `WORTH` with Hard in every seat, at 2 to 5 players. The packed models never saw leaders or lore.
- A game's `Player.leader` and `Player.lore` hold the cards' ids. `game.is(seat, id)` and `game.knows(seat, id)` check them.
- Ancient Holdings adds a seventh slot, `slots[6]`, at 4 keys (`RAID[6]`).
- Gate Ports, Gate Stations and Cloud Cities build past a system's slots. So `buildings[s]` can be longer than `SLOTS[s]`. `raze` removes those buildings. It empties the others.

## `game.ts`

- `Game` keeps all its state as plain data. So `clone()` copies a game at any decision.
- Work waits on `stack`, a stack of tasks, innermost last.
- `decision()` runs tasks until one needs a choice. It returns that choice's seat and options. It takes a lone option without asking.
- `apply(choice)` makes the choice. `run()` plays to the end with the `policies`.
- A `Policy` picks an option by index. `randomPolicy` picks at random.
- Court cards act by id where no record holds their rule yet. `game.ts` groups the Guild cards that share one (`LOYAL`, `CARTELS`, `AUDITORS`). `actions()` and `take()` hold the rest.
- `src/cards/` holds a record for each card that has moved out of the engine. `rule.ts` lists a record's parts. Each part quotes the card's words in `says`, and `says.test.ts` holds each quote to the repo's text.
  - `cards/acts.ts` holds each Fate, an Act at a time: its setup card and its Resolution card as numbered steps, what its objective card says about winning an ambition, and the ability cards its player plays by. A card is named by its heading in `rules/corpus.md`. Every Fate's three Acts are in. `fateSetup`, `secondSetup`, `equip`, `thirdSetup`, `resolve` and `conclude` loop over the steps. An A or B Fate's Act III objective holds its two grand ambitions, and `grand` asks each whether it's met. An objective card's `won`, `scored` and `ends` lines say how far its player advances when they win an ambition, when one scores and at a chapter's end. Players' objective cards advance in turn order. An objective line about any other moment is still an `advance` call where that moment happens.
  - A record's `taxed` part says what its holder's tax changes: whether it takes a Captive, and where its resource comes from.
  - A record's `edict` part is an Edict: its printed number, and what it does and which tasks it opens when that number comes up. An Edict resolves while it's a Law, or while its `if` holds. `skips` is the number of the Edict it resolves in place of. `Campaign.edict` loops over the records and names no card.
  - `gone(seat, id)` is a card that left its holder, buried, discarded or scrapped: the resources on it return to the supply (9.3.2). `unstock(id)` empties a card's store. A store with `lapses` waits until nobody holds its card.
  - `Rule<Game>` is a card the base game plays: `base.ts`, `lore.ts` and `vaults.ts`. `Rule` is a card that needs a campaign. `BASE` in `rules.ts` holds the first kind, and `RULES` holds both.
  - A record's `tasks` part holds each task that only its card opens: the task's choices in `options`, what each kind of pick does in `apply`, and what it does with nobody asked in `auto`. `options`, `auto` and `apply` ask `owned(t, printing)` for that entry before their own switches. A Fate card's step or objective card holds the tasks it opens the same way. Cards that share a rule quote their own words over one shared entry. A task has one entry in each of three games: the base game, a campaign, and a campaign with Campaign Kit One. A campaign's card takes a task over from the base game's card, as Song of Freedom's does, and a Kit print's entry replaces its card's.
  - A record's `prelude` part is a Guild card's or a lore card's Prelude action: `offers` adds its choices, and `does` carries one out. The base game's Guild cards offer theirs first, in the order the player got them. Lore's come in the cards' order. A campaign's own Guild cards come after its Golems, then the Laws' and the Fate's ability cards'. A Prelude with a `kind` adds choices of its own, like the Witnesses' flip: `PRELUDES` finds its record for `apply`.
  - A record's `cannot` part lists what its holder cannot do: declare an ambition, declare at all (`declares`, which `canDeclare` asks), use the actions on Guild cards (`guild`), or tax their Loyal cities in a system. `Game.ire` asks it for a city. With `any`, the card says "cities", so it bars a Rival's city taxed with Empath's Bond too. Each quote in a record is on the card as the repo holds it, or in `rules/corpus.md` where the errata correct the card.
  - A record's `battle` part is what its card changes about a battle's dice: dice beyond one a ship (`more`, and `always` where the card has no "may"), Wary's limit, the raid dice allowed where no building defends, and a defender's bar on raid dice. `Game.dicing` gathers them for a seat, and `extraDice`, `boarding`, and `harbored` ask them.
  - A record's `rerolls` part is the dice its holder may reroll after they roll as the attacker: the kind of die, and the most of them. `Game.rerolls` asks one card.
  - A record's `powers` part holds the powers its holder may use at a moment the engine names: as they seize, pass, play a card, or declare, or after they battle or tax. `offers` adds a power's choices to the `when` task, and `does` carries one out. `moved` and `picked` carry out a choice that isn't a "use", like the Oracle's question. `Game.powers` asks the player's Guild cards, then their artifacts, Evergreen Vaults, and their leader. `cards/artifacts.ts` holds the artifacts' records.
  - A record's `fought` part is what follows a battle that its holder is in: the task that waits for the battle's end (`after`), and whether that makes a battle with no dice worth starting (`drills`). `Game.aftermath` asks both sides' cards.
  - A record's `counts` part is what its card changes about an ambition's count: what it adds for its holder (`adds`), and the Guild cards' suits it makes count (`icon`). `Campaign.count` sums them, and `Campaign.icon` asks them for Guild Supremacy.
  - A record's `deals` part is the Negotiation actions its card adds to a Summit. Its holder is the player who gives, or with `taker` the one who gets, as with a Council Seat's Shape Policy. `Campaign.deals` asks the taker's records, then the giver's. A store with `summits` is one its holder may give from in a Summit, like Merchant League's.
  - A record's `scoring` part is what its card changes as an ambition scores: what it adds to its holder's value (`adds`), a task that asks its holder first (`asks`), a task that scores in the engine's place for the winner (`wins`), second place's Power for first (`second`), Power for first place only (`first`), whether undeclared ambitions score (`undeclared`), and what follows the scoring (`after`). `Game.tallied` runs the Cartels' discards and each `after` once a scoring is done: at a chapter's end, after Early Auditors, and after Herald's Trumpet. `scored` is what happens once the Power is in. `cleanup` is a card's "In cleanup".
  - A leader's `chosen` part is its "When chosen". An artifact's record says what happens as a player first takes it (`found`) and when a player steals it (`stolen`), the marker it keeps (`keeps`), and the ambitions its holder's Rivals declare with the lowest marker (`humbles`). An artifact's Prelude action is a `prelude` part like a Guild card's.
  - A record's `taxes` part is the cities its holder may tax again in a turn (`again`). `bonds` is Empath's Bond: any city and starport like a Loyal one. Inspiring's Rival cities and empty slots are tax choices in its `actions`.
  - A record's `moving` part is what its card changes about its holder's moves: the most ships at a time (`most`), one more move for fresh ships (`again`), Catapult moves from gates (`catapult`) or with a Rival's starport (`borrows`), what no longer ends a Catapult move (`through`), systems that count as adjacent (`lanes`), and what follows a Rival's move into its holder's system (`entered`). `Game.travels` gathers them for a seat.
  - A record's `guards` part is what its holder's Rivals cannot steal: everything but the card (`all`), a resource (`resource`), or a Guild card of a suit (`card`). `stolen.goes` is where a stolen Guild card goes in place of the thief's play area. `present` is where its holder has Loyal pieces of another kind.
  - A record's `declared` part is its "When you declare an ambition". With `placed`, it answers as the marker is placed (`Game.declares`). Without it, a campaign's card waits for the choice between the ambition and its tile (`Campaign.follow`). `early` offers a card again, ahead of what the cards asked after it queued (22.1.2), as Farseers' does.
  - Five small parts replace tables that `game.ts` keyed by id. `clears` is a lore card's Prelude that discards it to clear Outrage. `played` is what follows its holder's Copy, Pivot, or Surpass, like Pretentious's discard. `pairs` is Tactical's and Charismatic's second action. `taxed.along` is the resource that Attuned, Insatiable, and Firebrand add to a tax. An action's `gains` is the resource a Smuggler's choice gains.
  - A record's `ignores` part lists the Empire's Laws that don't bind its holder. `Campaign.ignores` asks it. With `taxing`, it holds only for a tax, as Imperial Authority's does.
  - A record's `leaves` part is its "Bury this if" or "Scrap this if", on a card in a play area. `Campaign.sheds` carries it out for a seat, and `shun` calls that before every task.
  - A record's `securing` part is what follows when its holder secures a card: a task for any card (`card`), or for a Guild card (`guild`). `Campaign.securing` asks the holder's cards before the secure, so the secured card's own words miss it (card FAQ).
  - A record's `shuns` part is its "Discard this if you declare", or with `goes` its "Bury this". `waits` is the task that sends the card off later, as Whisperers' does while Finder's power is on offer. `provoked` is what happens when its holder provokes Outrage: a task that asks them first (`asks`), the card's own discard (`discards`), the card staying (`stays`), or every Guild card staying (`keeps`). `taxed.after` is what follows its holder's tax.
  - A record's `secured` part is its card's When Secured, a step at a time. A Guild card's works too, like Guild Overseers'. When a secured card and its attached card both have one, the `whens` task asks which comes first (13.2.2).
  - `game.records(seat)` lists the records in play for a seat: their leader, their lore, then their Guild cards. A campaign has no leaders, and adds the Laws and the Fate's ability cards.
  - `cards/order.ts` holds the one order the engine asks cards in when several act at one moment: a battle's end, an attacker's rerolls, a declared ambition, Crises, and Edicts of one number. Rule 22.1.2 gives that choice to the player taking their turn, and the engine never asks. Resilient is the exception: its `resilient` task asks the attacker whether it repairs before their own move or card (`lingers`, `defer`). `game.ordered(seat)` is `records(seat)` in that order, and every loop that queues the cards' tasks asks it. A card the list doesn't name keeps its place in `records(seat)`, after the ones it names.
  - `campaign.role(name)` is the seat of the player that cards call by a Fate's name, like "the Magnate". The engine and the records ask who has a Fate only there. `src/roles.test.ts` holds each name to a Fate.
  - `game.print(id)` is a card's record. `record(card)` is a Court card's: a Fate's copy of a card (`print`) has its own record where its words differ, like the Blight Speaker's Blight Looms. `ADDED` finds the record that carries out a choice.
  - `game.actions` lists a standard action's choices. `standard` adds the engine's own. Then each record in play adds its `actions` for that action, in the order `records(seat)` gives. `bars` takes out what a Law, a title, or a card forbids. A card's action that only widens a standard action, like the Whisperers' Whisper, is a choice of an engine kind with no `does`.
  - A kind of choice that several cards add, like the Refugees' Resettle, is carried out by any of their records. So `does` reads the choice.
  - `node scripts/quotes.ts` lists the sentences no record quotes. That covers a Fate's cards too. `node scripts/lookup.ts F1201A` lists a Fate card's quotes by the id its heading ends with.
- A random game takes about 0.6 ms.
- `Campaign` extends `Game` and overrides about 70 of its methods, like `controls`, `hostile`, `cards` and `ends`. Base sims run the same code either way.
- Each change of hands has one method, and `Campaign` adds its triggers there. `src/writes.test.ts` names the methods that may write directly.
  - Resources: `gain` from the supply, `stolen` from a Rival, `hold` for any arrival. `vacate` empties a slot, a card's included. `usable` lists what a cost can use, on the board and on cards. `expend` discards. `restock` returns a resource without discarding it.
  - Trophies: `mount` and `relinquish`. Captives: `capture`, `imprison` and `release`. `retain` keeps a Captive at cleanup without capturing anyone.
  - Pieces: `restore` to a supply, `disperse` for a card's agents, `perish` for destroyed ships, `convert` for a building that changes owner.
  - Court cards: `ditch` to the discard pile, `bury` to the bottom of the deck. `drop` and `inter` do the same with a player's Guild card. `issue` adds new cards to the deck.
  - `shun` sends off a card whose text says to bury or scrap it, before every task. An arrival needn't check.

## Tests

`node --test 'src/**/*.test.ts'` runs the rules as tests.

- `src/rules/<section>.test.ts` covers the rules by section. `src/cards/<id>.test.ts` covers each base game and Leaders & Lore card. `src/meta.test.ts` checks that each of those cards has a test.
- `src/game.test.ts` also plays 300 random games, the last 150 with Leaders & Lore. After each, it checks that every ship, city, agent, resource, Court card and action card is somewhere.
- `src/campaign.test.ts` covers the campaign, with a test for each C Fate. `src/kit.test.ts` covers Campaign Kit One, and `src/halls.test.ts` its new Fates.
- `src/vaults.test.ts`, `src/artifacts.test.ts`, `src/fated-leaders.test.ts`, `src/politics.test.ts` and `src/features.test.ts` cover Lost Vaults & Fated Leaders.
- `node scripts/fuzz.ts --n 2000` plays campaigns with Medium's picks and random ones mixed, and `--base` plays base games with the expansions. After every pick it counts every piece, and flags a resource taken without asking when the player keeps a copy that's cheaper to raid. On a sample of picks it also checks that clones, saved boards and redeals agree, and that every option and prompt reads as words. `--seed 12` replays one game with its last picks. A run prints each failure once, with seeds that show it. 3,000 campaigns take about 7 minutes on 17 cores. 6,000 base games take 16 seconds. 3,000 campaigns catch 95% of the bugs that show up in 1 of 1,000. Longer runs are for overnight.
- `node scripts/compare.ts --n 200` plays the same picks and dice on the newest frozen engine and this checkout's, and lists each difference once with its seeds. `--base` plays base games. Run it before a freeze, and match each line to a change you meant.
- `src/hidden.test.ts` checks that Hard's picks don't depend on what its seat can't see. `src/purity.test.ts` checks that a bot's choice leaves its game unchanged.
- `src/stop.test.ts` lists each option kind that no bot step names, with its reason.
- `src/replay.test.ts` covers replays and undo.
