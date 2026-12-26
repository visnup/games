# The bots

## Strategies

`src/strategies.ts` holds whole-game strategies in `STRATEGIES`, like magical-athlete's `RACERS`. Each has a comment on how it plays and a short definition. Most are `STEPS` in another order.

- `builder` (Easy online) lays down properties and builds houses and hotels before charging rent.
- `playouts` plays out the 5 moves `src/packed/model.ts` ranks highest on copies of the game. Each copy reshuffles the cards it can't see. Each playout stops after two rounds, and `chance` scores the board.
- `scripts/chance.ts` fits `chance`'s weights to default-player games. Refit them after changing `defaultPolicy`.
- `headToHead` seats one player against `defaultPolicy` everywhere else. `scripts/strategies.ts` runs it for each strategy, for "Which strategy wins" in `README.md`.

## Improving the default player

This follows magical-athlete's "Finding better choices".

1. `scripts/decisions.ts` plays out every legal move at each of the default player's decisions. It groups the decisions where playouts clearly disagree with the default. It rechecks each group on fresh deals: the best of 30 noisy estimates overstates its gain.
2. Write the pattern as a variant in `scripts/variants.ts`. Or reorder steps with `scripts/order.ts`. `order.ts` moves one step at a time. It keeps a move that gains over 2 to 5 players, summed.
3. Adopt the change in `STEPS` if it beats the default beyond the noise: ±0.3 points at 100,000 games. Keep the old behavior in `variants.ts` and mark it "(previous)".
4. Rerun the README's tables with `scripts/tables.sh`. Every table plays by or against the default.

## Analysis scripts

- `scripts/colors.ts`: the colors of winners' and losers' full sets at the end of a game.
- `scripts/decided.ts`: after each round, how often the player ahead by `chance` wins.
- `scripts/payments.ts` and `scripts/openings.ts`: who pays what, and wins by opening hand.
- `scripts/cards.ts`: each card's value, as the wins one more copy in an opening hand adds. A card worth less than nothing shows where the default player misplays it.
- `scripts/strong.ts`: findings rechecked with quick playouts in every other seat.
- `scripts/field.ts`: one player against learned players in every other seat.
- `scripts/plan.ts`: whether looking ahead to the end of the turn beats picking each move alone.
- `scripts/overrules.ts`: where a model's pick differs from the default's on a dataset's held-out decisions. It groups them by what each picks, with the stored value gained.
- `scripts/overruled.ts`: where the learned discard and Just Say No models differ from the default.
- `scripts/pay.ts` and `scripts/sayno.ts`: playouts at each of the default player's payments and Just Say No decisions. These decisions come mid-turn, and a copy can't play on from there. So `scripts/midturn.ts` reaches each one again by replaying the game from its seed.
- `scripts/charts.ts` draws `charts/*.svg` from the tables in `README.md`. Rerun it after updating a table.

## The learned player

`src/learned.ts` is the learned player (Hard online), with the features it scores moves by. It reads the models in `src/packed/` by default.

- `src/paying.ts` lists the ways to pay worth considering, each as numbers. `scripts/paydata.ts` plays each out into `dataset/pay/`. `learn.py … dataset/pay` fits `src/packed/pay.ts`. `paid()` in `learned.ts` pays by it, for the learned player and `playouts`.
- `src/refusing.ts` does the same for Just Say No. `scripts/saynodata.ts` plays out both answers at every chance into `dataset/sayno/`. `learn.py` fits `src/packed/sayno.ts`, and `said()` answers by it.
- `src/discarding.ts` does the same for discards past 7. `scripts/discarddata.ts` writes `dataset/discard/`. `learn.py` fits `src/packed/discard.ts`, and `discarded()` discards by it.
- `src/memory.ts` is card memory: what a player hasn't seen yet. The move, Just Say No and discard numbers end with it. `scripts/memory.sh` refits the Just Say No and discard models with it.

## Datasets and rounds

- `scripts/dataset.ts` writes every move decision of default games as JSONL shards in `dataset/data/` (or `--out`). Each move carries its two-round playout value. With `--model`, the learned player plays the games. With `--top`, it plays out only the model's top moves.
- `uv run dataset/parquet.py` joins the shards into Parquet. `dataset/README.md` is the Hugging Face dataset card. Publish with `uvx --from huggingface_hub hf upload visnup/monopoly-deal dataset . --repo-type dataset --include README.md --include 'data/*.parquet'`.
- `node scripts/learn.ts extract --data … --features …` turns shards into features. `uv run scripts/learn.py [trees] [out] [features directories…]` fits LightGBM trees. It needs `brew install libomp`. `uv run scripts/learn_mlx.py` fits a network on the GPU instead.
- Both fits read the features through `scripts/shards.py`. It holds out the last 8 shards of each player count in the last directory.
- `node scripts/learn.ts --model …` plays a model head to head. `scripts/compare.ts a.json b.json` plays two models on the same deals.
- `node ../../packages/kit/pack.ts <model.json> src/packed/<name>.ts` packs a model for `learned.ts` and `hard.ts`. Rerun it after retraining. The models' JSON stays in `dataset/`, out of git: `model-rN.json`, `model-pay.json`, `model-sayno.json`, `model-discard.json`.
- Each round trains on stronger play. Round N lives in `dataset/data-rN/`, `features-rN/` and `model-rN.json`.
- `scripts/round.sh N` runs the next round. Its header lists the knobs and stages. It writes its log, `run.json` (the knobs and stages) and `events.jsonl` (each stage's start and end) to `dataset/rN/`. `node scripts/status.ts` serves the newest round's progress and ETA from those two files.
- `STRONG=200` labels a round by playouts among learned players (`dataset.ts --strong`).
- Launch `round.sh` bare. Anything a round needs before or after belongs in it as a stage.
- Hugging Face holds rounds 0 to 8's data as `rounds/rN.tar.zst` (`tar -cf - -C dataset data-rN | zstd -9`). Only rounds 6 on are still on disk.

## Long runs

Anything that takes more than an hour (a round, a dataset, a big table) gets these. Then a mistake costs minutes instead of the night.

- **A smoke test first.** Run the whole pipeline end to end at a tiny size (a few dozen games, 2 deals) before the real run. `round.sh` and `tables.sh` do this.
- **Progress in a log file.** Append a line at least every 10 minutes to `dataset/rN/log.txt`, with what's written so far. Then a stall shows. `round.sh` does this during the data step.
- **A status page.** `node scripts/status.ts` shows a bar per stage and an ETA from the recent rate. It reads only what the run wrote for it: `run.json` and `events.jsonl`. A run it can't show is missing those files.
- **Timeouts sized to the run.** `HOURS=` sets `round.sh`'s data step. Time a sample first. `HISTORY.md` has a rollout estimate that was off by 3×.
- **No change to `src/`** while it runs, unless the change can't alter results. The round's workers load those files.
