# The bots

Online, Easy is `easy` (`easy.ts`), and campaigns don't offer it. Medium is `defaultPolicy` (`players.ts`). Hard is `expert` (`search.ts`). In a campaign, Medium is `fated` and Hard is `campaignExpert` ([`campaign.md`](campaign.md)). `history/models.md` and `history/medium.md` have the settings that led here and the variations that lost.

## Medium: `players.ts`

- `STEPS` are named rules, tried in order. Each picks an option or passes the decision on.
- `heuristic(...)` makes a player from any list of steps. A random choice answers what none of them do.
- `sensible(policy)` drops options that waste themselves (`idle`), like a move straight back. `replay` wraps every bot online in it. The sims and the searches' playouts don't use it. `sim.ts --test sensible+default` measures it.
- A 4-player game makes 349 decisions of 16 options on average. The player's steps take half the time.
- `scripts/bench.ts` plays 4-player games of Medium against the league on one core: about 2.0 ms a game. A 2-player game takes about 1.2 ms. `sim.ts` prints the time a game across all 20 cores, about 0.15 ms.
- `scripts/hardbench.ts --test default|hard|expert` times games with one player in every seat and hashes them. The online Hard's playouts are Medium games. So Medium's speed is the search's.

## More than one lore card each

- `sim.ts --leaders --lores 5` plays with 5 lore cards each. Medium and Hard draft and play them all.
- Their draft values (`WORTH`) come from games with 1 lore card each. Nobody has measured pairs that work well together.

## Easy: `easy.ts`

- It's Medium without the 11 steps that act in the Prelude. It battles a fleet at most half the size of its own, or buildings no ship defends. It never raids past a ship.
- It moves only to a planet with more Rival cities to tax or room to build, or from an idle planet to a gate. So its ships never move out and straight back in a turn. Medium's do in 13% to 14% of its turns with moves.
- Medium picks at random when no step answers. Easy leaves battles, moves, Prelude actions and spending out of that.
- At 4, 3 and 2 players, one Easy at a table of Medium wins 15.2%, 18.7% and 32.0%. One Medium at a table of Easy wins 40.6%, 52.7% and 67.8% (80,000 games each on 043bce46, ±0.4).

## The league: `scripts/sim.ts` and `scripts/variants.ts`

- `scripts/sim.ts` seats one player against a field and prints its win rate. `--test` and `--field` take `random`, `easy`, `default`, a variant, or `-step` for the default without that step. `--field` also takes `league`. `--test` takes a comma-separated list.
- `--drops` measures every step by dropping it. `--variants` plays every entry in `scripts/variants.ts`. Both play against defaults.
- `hard+<name>` seats the card model with `<name>` making the rest. `hard@<model.json>` seats the card model with that action model. `sim.ts` seats `hard`, or a model's JSON by its path.
- `scripts/variants.ts` holds `LEAGUE`, a default from every version (`v1` to today's). It rebuilds them from today's steps and the old ones in `PREVIOUS`. A `league` field seats them in turn.
- Rules cycle. So a new rule goes into `STEPS` only when it beats today's default against the league at 2, 3 and 4 players. Its comment gives the gain. Its old step goes into `PREVIOUS`, and a new version joins `CHANGES`. Delete a variant that lost, and record its result in `history/`.

## `scripts/decisions.ts`

- It plays default games. At about one decision in `--every`, it plays each option out on `--deals` redeals of the hidden cards, with everyone playing the default after.
- Options 2 standard errors behind drop out. The best then plays again against the default's pick on fresh redeals: the best of many noisy options looks better than it is.
- It groups the decisions where playouts clearly prefer another option by the step that made the pick.
- `--hard` plays `hard` everywhere and samples only the decisions it leaves to the rules.
- 300 games of 4 take 5 minutes on 8 cores. A rule from it still needs the league.

## `scripts/people.ts`

- It plays out people's picks in online games against Medium's pick at the same decision, on the same 96 redeals. Bots' picks in those games are the control.
- `node scripts/people.ts dataset/people/<date>.json --out dataset/people/gaps.json` takes 3.5 minutes for 305 games.

## Hard's models: `learned.ts` and `hard.ts`

- `board` and `option` turn a card decision (leading, following or seizing) into numbers. `learned(forest)` is the default with those decisions ranked by LightGBM trees.
- `hard.ts` seats the packed model in `src/packed/model.ts`: round 3's data plus 1,500 games of 5 played by Hard (`dataset/model-5p.json`).
- It makes action decisions by a second model, `src/packed/actions.ts`: action round 3, fit to rounds 1 to 3's data. `action` and `candidates` give that model its numbers and options.
- A 4-player Hard game takes about 28 ms on one core. Scoring trees is 77% of that. The action model's 377 trees are past `scoreFast`'s 300, so they score uncompiled.

## The rounds

- `scripts/round.sh N` runs action round N. Each round fits the data of all the rounds but 5 to 7. `node scripts/status.ts` shows its progress at localhost:3051.
- `scripts/dataset.ts` writes a seat's card decisions with each option's playout value. It writes them as JSONL shards in `dataset/data/`, which git ignores. 1,500 games at each player count take about 28 minutes on 20 cores.
- With `--play <model.json>`, the learned player plays every seat, in the playouts too. That takes 71 minutes.
- `dataset.ts --actions 8` writes action decisions instead: the default's pick and up to 7 other candidates. `round.sh` plays them out only to the end of the chapter, on 32 redeals (`--chapters 0 --deals 32`).
- Those labels are on a smaller scale than round 2's. So `round.sh` lists round 2 last: `learn.py` holds out the last directory and stops early on it.
- `uv run scripts/learn.py` fits the trees and reports the held-out gain over the default's pick. `node ../../packages/kit/pack.ts dataset/model-rN.json` packs a model.

## The search: `search.ts`

- `search(k, deals, cards, rest)` plays its models' top `k` actions, Hard's top `cards` card plays, and every option of any other decision of up to `rest` out on `deals` redeals (`redeal`) to the end of the chapter. Everyone plays the default after. It scores a playout by `chance` (`chance.ts`), which has a second model for games with artifacts. `campaignSearch` and the Review race the same way (`drop`).
- `expert`, the online Hard, is `search(8, 64, 4, 12)`. It races options 8 redeals at a time. It drops an option once it's 2 standard errors behind the leader. The models' or the default's own pick wins if it's still racing at the end.
- `chance` is a seat's chance of winning from the board as a chapter starts. `node scripts/basevalues.ts --n 200000` writes its rows, and `uv run scripts/basevalue.py` fits it. Then `node ../../packages/kit/pack.ts dataset/basevalue.json src/packed/chance.ts` packs it.
- A 4-player game of `expert` takes about 15 s on one core. Playouts are most of it.
- Against a Hard field, `expert` wins 65.6%, 78.7% and 86.6% at 4, 3 and 2 players. With Leaders & Lore it wins 72.4%, 79.0% and 87.9% (1,000 games each, ±3.0 at most).
- Sims and the datasets still seat `hard`, which doesn't search.
- Bots pick in `convex/games.ts`'s `bots` action. An action has 10 minutes. A mutation has only 1 second.
