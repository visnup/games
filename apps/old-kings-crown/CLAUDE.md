# old-kings-crown

A simulator of The Old King's Crown, the base game for 2 to 4 players. Eerie Idol Games published it. Wild Kingdom, Songs of Home and the Whispering Tower Boons aren't in. Node 26 (`.node-version`) runs the TypeScript directly, and the engine has no dependencies beyond `kit/rng.ts`.

The rules are Eerie Idol's rulebook, teaching guide, strategy guide and solo rulebook, as PDFs in `rules/`. The repo ignores `rules/*.pdf`. The card text is `cards.json`, Eerie Idol's card database (the source of cards.eerieidolgames.com). It lacks the Faction Cards' Action and Effect box text. The engine took that text from the copy of the database behind oldkingscrown.fly.dev, a fan site that plays the game online. That copy has it in `seasonrules`. `tts/` holds the Tabletop Simulator mod's assets, and the repo ignores it. `scripts/art.sh` builds `public/art/` from it with `cwebp`: each Faction's card sheet (5 × 4, the back last), the Kingdom Card sheet (9 × 6), the six landscape cards printed on their own, the board's window cut into one band a Region, the Councils and the tokens.

- `cards.ts`: the 76 Faction Cards (19 a Faction) and the 51 Kingdom Cards, parsed from `cards.json`. A card's Traits and Commands are bits (`INV`, `RES`, `PATH`, `AMBUSH`, …). The text past those is a `Rule`. `DECK[f][n]` is Faction `f`'s card numbered `n`, from 1, so `DECK[f][14]` is the Heir. `KC[n]` is Kingdom Card `KCn`'s id. Locations number 0 to 5, two a Region: `regionOf(loc)` is `loc >> 1`. Councils are `RELICS`, `SECRETS` and `OATHS`, in Suit order.
- `game.ts`: the engine. `Game` keeps all its state as plain data, so `clone()` copies a game at any decision. `clone()` copies tasks shallowly, so a task never mutates an array it holds. It replaces the array instead. Work waits on `stack`, a stack of tasks, innermost last. `decision()` runs tasks until one needs a choice and returns that choice's seat and options. It takes a lone option without asking. `apply(choice)` makes the choice. `run()` plays to the end with the `policies`. An action's piece-by-piece choices are `pick` tasks: `pickOptions` and `pick()` switch on their `what`. `actions(seat, step)` offers only actions with something to do, so a player can't waste a once-a-Round action. `p.acted` holds the Round's used actions by name. A Faction Card next to a Region is a `Slot`, which carries what it gained this Round and this Clash. The Night resolves all at once: `night()` works out who's Invulnerable and Resilient before it removes anything. A random game takes about 0.44 ms on one core.
- `players.ts`: the default player, Medium. `STEPS` are named rules, tried in order, and each picks an option or passes the decision on. `heuristic(...)` makes a player from any list of steps, and a random choice answers what none of them do. A default game takes 0.28, 0.34 and 0.43 ms at 2, 3 and 4 players on one core (v28), under 1 µs a decision. `scripts/bench.ts` times games on one core and hashes their results, so a speedup can show it changed nothing.
- `search.ts`: Hard. `redeal(g, seat, seed)` is a copy of the game as `seat` sees it. Each opponent's hand, Deck, face-down cards and unrevealed Bid are dealt again from their pool. Its own Deck is shuffled, and so is the Kingdom Deck under its face-up top card. `search(k, deals, rounds)` plays each option out on `deals` redeals with everyone on the default, `rounds` Rounds past this one, and takes the best Influence margin, plus 10 for a win. Options race on shared redeals and drop out once 2 standard errors behind the leader. Playouts apply the redealt game's option at the same index, since False Orders' options name the redealt face-down cards.
- `scripts/sim.ts` seats one player against a field (`--test`, `--field`: `random`, `default`, a variant, `-step` for the default without that step, or `hard:k:deals:rounds`) and prints its win rate. `--drops` measures every step by dropping it, and `--variants` plays every entry in `scripts/variants.ts`, both against defaults.
- `scripts/variants.ts` keeps each earlier version's steps that the next version changed, in `PREVIOUS`. `LEAGUE` is a default from every version, today's included. `--field league` seats them in turn, so each version is measured against all the others. A new version adds its replaced steps to `PREVIOUS`.
- `scripts/kingdom.ts` measures each Kingdom Card: one seat acquires it before Round 1, Occupied by the top card of its Deck, and plays the default against defaults. Each card's game `i` deals the same as the baseline's game `i`, so the differences are paired. `KINGDOM_WORTH` in `players.ts` is the average of its 4-player results on v17 and v25.
- `scripts/decisions.ts` plays default games and, at about one decision in `--every`, plays each option out on `--deals` redeals, everyone playing the default after. Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals. It groups the decisions where playouts clearly prefer another option by the step that made the pick.
- `node --test 'src/*.test.ts'` runs the rules tests. It also plays 300 random games and checks that every Faction Card, Kingdom Card and Supporter is in exactly one place after every decision, that a redeal keeps that true, and that playing a clone out leaves the game as it was.
- `TODO.md` is the plan.

## Online

A Next.js (pages router) and Convex app like `../arcs`'s, at localhost:3060 with `pnpm dev` (`old-kings-crown` in the parent folder's `.claude/launch.json`). Its local Convex backend is on 3260 and 3261, stored in the ignored `.convex/local/default/config.json` and `.env.local`. `vercel.json` deploys Convex (project `old-kings-crown`, production `clever-roadrunner-887`) with the site (Vercel project `old-kings-crown`) from `main`, at crown.visnup.com. Vercel's `CONVEX_DEPLOY_KEY` came straight from Convex, as in `../arcs/docs/online.md`. The site draws the published game's art from `public/art/`.

- `convex/games.ts` is arcs' without Leaders or campaigns. A game is its seed and every decision's pick. `decide` checks a person's pick is for the decision the game waits on. When a bot is up, `bots`, an action, picks for the bots up to the next person. Bots are Medium (the default) or Hard (`search()`).
- `src/replay.ts` replays a game from its seed and picks. Bots pick on a copy with dice of their own, so their random picks don't change the game. `undoTo` lists the picks a player may take back: their own since the last pick that showed something hidden (a shuffle, a draw, a Kingdom Card, a revealed card or the Bids), with only bots between.
- `src/describe.ts` puts decisions and options in words. `cardName` hides other players' face-down cards, and `history` hides others' Bids, placements and tie-break cards.
- `src/components/Board.tsx` draws the table on a `Canvas`: the Great Road, the Regions on the board's window with their Heralds, Supporters and cards, the Councils, and the seats in turn order. Your hand sits over the canvas's bottom, and the decision and a log sit beside it. A card is a cell of its sheet, picked with `background-position`.
- `src/components/Canvas.tsx` pans by scrolling or dragging and zooms by pinching, Shift-scrolling or its buttons. A trackpad pinch arrives as a Ctrl-wheel, and in Safari as gesture events. Placement groups its options by card. A decision's cards and Locations pulse on the board, and clicking one picks it. To place, click a card in hand, then a Region.

## Interpretations

These are the engine's readings where the rules or the cards leave something open. The user hasn't confirmed them yet.

General rules:

- The starting order on the Order Track is random.
- The engine hides nothing. Keeping Bids and face-down cards secret is up to each policy. "Look at" effects do nothing: the Innkeeper's look and Spy Network's look.
- Simultaneous Steps run one seat at a time in turn order.
- A player with an empty Hand doesn't Bid.
- Drawing from an empty Deck with an empty Discard Pile does nothing. That player stops drawing and loses no Hand Size.
- Taking the Kingdom Deck's face-up card counts as taking a card from the Great Road. That Spring, the Great Road discards only its rightmost card. The next card stays face-down until the Great Road refills.
- Only the tied players take part in a tie-break Clash, and only they get its Day Action Steps.
- Newly revealed cards can Ambush again. The engine keeps revealing until no face-down cards remain in the Clash. Newly revealed cards offer only their Commands, not Day Actions.
- "The most" means strictly more than every opponent, for the Council of Oaths and School of the Storms.
- The Council of Relics pays only when your Herald is on the chosen Location.
- The Council of Oaths and Mustering Banner take Supporters from the Map first, in Region order, then from the Lost Pile. The player doesn't choose.
- The Council of Secrets places every marker its Votes grant. Claiming a Location with four or more markers is mandatory.
- The Necropolis draws from the shuffled Discard Pile. It stops when the Hand is full.
- Cards in a resolved Region stay Active until Winter.

Kingdom Cards:

- Emboldened Brigands pays every holder on any steal. When someone steals Brigands itself, the thief gains the 1 Influence.
- Mysterious Benefactor is discarded during Attrition instead of lowering the Hand Size.
- Royal Seal's 0 overrides White Watchtowers' +5 on a Bid.
- The Beacon's card is free. It costs no Lore.
- Midnight Court only Governs cards with Votes. Midnight Court and Merchants' Guild stay on the Map for the rest of the game.
- Merchants' Guild pays its holder on every claim of its Location Reward, the Council of Secrets' and Grand Tourney's claims included.
- Old King's Eye's two extra cards apply to Bids and to Old Enchantress, but not to Moonshine Cove.
- Old King's Lantern's "your Supply" returns Supporters to the Player Board, where the player can place them again.
- Blue Hour Bell puts all your Lost cards on the top of the Deck or all on the bottom. It never splits them.
- Grand Tourney compares printed Strength. Its winner claims any of the six Location Rewards, Influence included, without a Herald Reward.
- Shapeshifter's Mirror can copy any player's card in the Lost Pile.
- Book of True Names matches on printed Strength and printed Archetype.
- Clockwork Messengers' Spring use and Autumn use are separate Actions, each once a Round.
- Assassins' Guild pays 1 Influence for each Heir that Eliminates a card.
- Splendid Guard gives one Favour Action a Round without the Favour, and two with it. Only the holder's activations spend uses.
- Prototype Simulacrum can use any opponent Faction's Favour Action. Nobody needs to hold the Favour. It never rotates the disc.
- Rumours in the Dark can target its own holder.
- Forgotten Palace treats a partly used Tactic, such as Sea Lanes with a marker left, as Unexhausted.

Faction Cards:

- Moonshine Cove is a third Kingdom space for any acquisition. Cards its Autumn Action acquires must Occupy it.
- Ritual of the Eye picks the lowest total above 0. When no total is above 0, the highest total wins.
- A Champion treats the Occupying card as 0 Strength even with White Watchtowers' +5, so any Bid above 0 steals.
- Guerrilla Fighters blank opponents' Archetypes as well as their text. An opponent's Poisoner's Ball blanks Guerrilla Fighters.
- Syndicate and Bringer markers stay put when the Castle, Witch Trial or Courtier's Diary clears a Council. Only the Council of Relics removes them.
- Bringer markers stay on their Councils when the Bringer leaves. They count again once a Bringer is back in any Council.
- Royal Bank's and Tin Crowns' Votes count for Governing. With Royal Bank, every Faction Card can Govern.
- Wandering Embassy moves Flank cards from any Region into a Council.
- Ritual of the Tooth's additions last until Winter. They follow the card through a Flank.
- The Door in the Night's second marker lets that card Ambush from the Discard Pile until Winter.

Tactics:

- Royal Seal zeroes opponents' Bids. The Nobility decides after all Bids are placed.
- School of the Storms counts spent cards and spent Supporters. It pays even when a Region ends in a tie.
- School of the Streets pays at most once a Clash.
- Sea Lanes, Safehouses and Martial Law are Actions, each spending at most one marker a Round.
- River Runners is a move. It ignores Strength, White Watchtowers and Emboldened Brigands.
- Night Raids counts Moonshine Cove's space. Kingdom Cards in the Supply don't count.
- Martial Law blocks opponents' Ambush, Flank, Hidden Lanes, Out Beyond the Lights and School of the Stars into its Region. Tie-break Clashes there are unblocked.
- Witch Trial's move to the top of the Deck doesn't trigger Airship Docks or Wandering Embassy.
- School of the Stars brings its Lost card in face-up, into the current Clash at once.
- Out Beyond the Lights swaps cards only between different Regions.
- Moonlit Foragers must acquire one of its five cards.
- Curious Ring restores only an Exhausted Tactic, with its full markers.

Favours:

- Herald of the Moon is offered only when your Herald is on the Map with one of your Active cards in its Region.
- Prophet of the Waves can pull Supporters from resolved Regions. Moving the Herald is optional.
- Regal Guard's Invulnerable lasts the Round.
