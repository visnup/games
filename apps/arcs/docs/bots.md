# The bots

Online, Medium is `defaultPolicy` (`players.ts`). Hard is `expert` (`search.ts`). In a campaign, Medium is `fated` and Hard is `campaignExpert` ([`campaign.md`](campaign.md)). `history/models.md` and `history/medium.md` have the settings that led here and the variations that lost.

## Medium: `players.ts`

- `STEPS` are named rules, tried in order. Each picks an option or passes the decision on.
- `heuristic(...)` makes a player from any list of steps. A random choice answers what none of them do.
- A 4-player game makes 349 decisions of 16 options on average. The player's steps take half the time.
- `scripts/bench.ts` plays 4-player games of Medium against the league on one core: about 1.4 ms a game. A 2-player game takes about 0.75 ms. `sim.ts` prints the time a game across all 20 cores, about 0.15 ms.
- `scripts/hardbench.ts --test default|hard|expert` times games with one player in every seat and hashes them. The online Hard's playouts are Medium games. So Medium's speed is the search's.

## The league: `scripts/sim.ts` and `scripts/variants.ts`

- `scripts/sim.ts` seats one player against a field and prints its win rate. `--test` and `--field` take `random`, `default`, `league`, a variant, or `-step` for the default without that step. `--test` takes a comma-separated list.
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

## Hard's models: `learned.ts` and `hard.ts`

- `board` and `option` turn a card decision (leading, following or seizing) into numbers. `learned(forest)` is the default with those decisions ranked by LightGBM trees.
- `hard.ts` seats the packed model in `src/packed/model.ts`: round 3's data plus 1,500 games of 5 played by Hard (`dataset/model-5p.json`).
- It makes action decisions by a second model, `src/packed/actions.ts`: action round 3, fit to rounds 1 to 3's data. `action` and `candidates` give that model its numbers and options.
- A 4-player Hard game takes about 28 ms on one core. Scoring trees is 77% of that. The action model's 377 trees are past `scoreFast`'s 300, so they score uncompiled.

## The rounds

- `scripts/round.sh N` runs action round N. Each round fits all the rounds' data. `node scripts/status.ts` shows its progress at localhost:3051.
- `scripts/dataset.ts` writes a seat's card decisions with each option's playout value. It writes them as JSONL shards in `dataset/data/`, which git ignores. 1,500 games at each player count take about 28 minutes on 20 cores.
- With `--play <model.json>`, the learned player plays every seat, in the playouts too. That takes 71 minutes.
- `dataset.ts --actions 8` writes action decisions instead: the default's pick and up to 7 other candidates. `round.sh` plays them out only to the end of the chapter, on 32 redeals (`--chapters 0 --deals 32`).
- Those labels are on a smaller scale than round 2's. So `round.sh` lists round 2 last: `learn.py` holds out the last directory and stops early on it.
- `uv run scripts/learn.py` fits the trees and reports the held-out gain over the default's pick. `node ../../packages/kit/pack.ts dataset/model-rN.json` packs a model.

## The search: `search.ts`

- `search(k, deals)` plays its models' top `k` actions out on `deals` redeals (`redeal`) to the end of the chapter. Everyone plays the default after. It scores a playout by Power margin. `campaignSearch` and the Review race the same way (`drop`).
- `expert`, the online Hard, searches only action decisions. It races its top 8 on up to 64 redeals, 8 at a time. It drops an option once it's 2 standard errors behind the leader. The action model's pick wins if it's still racing at the end.
- `expert` takes 34 ms a decision on one core, 244 ms at most. An online Hard game takes about 15 s, 92% of it in playouts.
- Against a Hard field, `expert` wins 47.9%, 55.5% and 72.0% at 4, 3 and 2 players.
- Sims and the datasets still seat `hard`, which doesn't search.
- Bots pick in `convex/games.ts`'s `bots` action. An action has 10 minutes. A mutation has only 1 second.
