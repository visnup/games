# The bots

Online, Easy is the `face up` strategy: Medium without face-down plays. Medium is `defaultPolicy`. Hard is the learned model.

## Strategies

`src/strategies.ts` holds whole-game strategies in `STRATEGIES`.

- `playouts` plays out every legal play on copies of the game. `sample` deals the cards the player can't see again. `sample` respects `voids`.
- With `hands`, a playout stops at the end of the hand. `chance` scores it there: the win chance from the chips. `chance` is a softmax. `scripts/chance.ts` fits it. Refit it after you change the default.
- `headToHead` seats one player against `defaultPolicy` or a given field in every other seat. A shared win counts its share.

## The learned model

`src/learned.ts` is Hard. `board` and `move` turn a decision into numbers. LightGBM trees rank the plays. `kit/trees.ts` flattens the trees.

- The features are versioned. `dataset.ts` writes `VERSION` into each row. `learn.py` writes it into the model. `learned()` reads a model's version to pick `features(v)`. Models fit to older versions keep playing that way.
- Version 2 adds card counting (`board2`, `move2`).
- A new version can't train on older rounds' rows. Its first round sets `FROM=` to its own number.
- The "is the default's pick" flag stays the last number. `learn.py` looks for it there.
- Hard reads Medium's pick as a feature. A change to `STEPS` changes Hard too.
- `learned.ts` reads JSON models through `process.getBuiltinModule`. Convex's bundler can't take `node:fs`.

The pipeline:

- `scripts/dataset.ts` plays default games. It writes every decision as JSONL shards in `dataset/data-rN/`. Each row holds each play's hand-playout value. `--play <model>` has that model's learned player play the games. `--rollout <model>` plays the playouts with that model.
- `uv run scripts/learn.py [trees] [out] [directories…]` fits the trees. It holds out the last directory's last 8 shards of each player count. `LEAVES` sets the leaves a tree (63).
- A round's playouts use each model's rollout version: 50 trees of 31 leaves.

## Rounds

`scripts/round.sh N` runs round N end to end: data, train, compare and train rollout. A smoke test of the whole script runs first. `SMOKE=0` skips it. The script's header lists its knobs.

- The round writes `log.txt`, `run.json` and `events.jsonl` to `dataset/rN/`.
- `node scripts/status.ts` serves the newest round's progress.
- Don't edit `src/` while a round runs. Its workers load those files.

After you adopt a model, pack both versions for the site:

```sh
node ../../packages/kit/pack.ts dataset/model-rN.json
node ../../packages/kit/pack.ts dataset/model-rN-rollout.json src/packed/rollout.ts
```

## Scripts

- `scripts/sim.ts`: quick Monte Carlo of wins by seat, busts and 25s. `--log` prints every play.
- `scripts/strategies.ts`: one player of each strategy against the default in every other seat.
- `scripts/variants.ts`: one player of each variant against a field. `--field` picks it: `default`, `league`, `playouts`, `learned playouts` or `learned`. `league` is a default from every round so far (`LEAGUE`).
- `scripts/decisions.ts`: plays out every legal play at each of Medium's decisions. It groups the decisions where playouts clearly prefer another play. It groups them by situation and by what each play does: taking or under the trick, face up or down, trump, led or off color.
- `scripts/overrules.ts`: where Hard's pick differs from Medium's, grouped by Medium's step.
- `scripts/costly.ts`: Medium's costliest decisions in playouts. It writes them to `dataset/costly-Np.md` for a reader.
- `scripts/distill.ts` and `distill.py`: shallow trees fit to Hard's picks.
- `scripts/play.ts`: a game against bots from the command line, one play a call. It replays from `dataset/play.json` (or `$PLAY`) as the site does. Use it to probe the bots by hand or with a subagent. It hides the dealt hands that the log's "hand N:" lines show.
- `scripts/flips.ts`, `leads.ts`, `rules.ts` and `totals.ts`: the README's analysis tables.
- `scripts/puzzles.ts` writes `public/puzzles.json` for `/learn/puzzles`. `scripts/verify.ts` plays those puzzles again on fresh deals. It drops a puzzle whose stored best play isn't best any more.
- `scripts/charts.ts` draws `charts/` from the README's tables.

Scripts guard their main code with `if (import.meta.main)`.
