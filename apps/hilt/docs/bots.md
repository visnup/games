# The bots

## The players

- Easy plays `STRATEGIES["first default"]`. That's the first hand-written player.
- Medium plays `defaultPolicy` from `src/game.ts`. `defaultPolicy` is a list of named rules, `STEPS`, tried in order. Each step's comment says why it's there, what it gains and where it came from. `heuristic(...)` makes a player from any list of steps.
- Hard plays the learned player from `src/learned.ts`, through `src/hard.ts`.
- `src/strategies.ts` holds whole-game strategies in `STRATEGIES`. Each one's comment says how it plays.
- `playouts` plays every legal move out to the end on copies of the game. Each copy deals again the cards the player can't see. With `z` above 0, moves race on shared deals. A move drops out once it's `z` standard errors behind.
- `headToHead` seats one player against a field in every other seat. The field defaults to `defaultPolicy`.

## The learned model

`board` and `move` in `src/learned.ts` turn a decision into numbers. LightGBM trees in `src/packed/model.ts` rank the moves. `kit/trees.ts` flattens the trees.

- The features carry a version, as in `../fives`. `dataset.ts` writes `VERSION` into each row. `learn.py` writes it into the model. `ranked()` reads a model's version to pick `features(v)`. That way older models keep playing.
- Version 2 adds card counting: how many of each kind are unseen, and how many unseen cards beat the card played. `V1=1 uv run scripts/learn.py` fits version 2's rows without those numbers, for an A/B on the same games.
- One of a move's numbers says whether the move is the default's pick. `hint` is the default the models trained with. It predates `hold`. Don't make `hint` follow `STEPS`: Hard would read a pick it wasn't trained on. A plain round never plays the default. The default reaches Hard only through `hint`.
- Hard is round 11: rounds 3–9, `o1` to `o4` and `c1` fit together on version 2 features. The README's "Hard: the learned model" describes it. Its JSON is `dataset/model-r3456789o1234c.json`. `src/packed/rollout.ts` holds its 200-tree version.

## Data and rounds

- `scripts/dataset.ts` writes every decision of default games as JSONL shards in `dataset/data*/`. Each row holds each move's playout value.
  - `--play <model>` has that model's learned player play the games.
  - `--rollout <model>` has that model's learned player play inside the playouts.
  - `--mixed` fills each other seat with the rollout player or a default from `LEAGUE`, evenly. Each seat plays on as it really plays.
- `uv run scripts/learn.py [trees] [out] [directories…]` fits the trees. It holds out the last directory's last 8 shards of each player count.
- `scripts/round.sh N` runs round N end to end. It starts with a half-minute smoke test of itself. `SMOKE=0` skips the smoke test. `MIXED=1` makes a mixed round. `NAME` names it, like `o5`. The round writes `log.txt`, `run.json` and `events.jsonl` to `dataset/rN/`.
- `node scripts/status.ts` (`hilt status` in `.claude/launch.json`) serves the newest round's progress and ETA at localhost:3021.
- A model's file names the rounds it was fit to. From round 4, round N's model fits rounds 3 to N's games: `model-r345678s` is round 8. An `s` marks labels from learned players in the playouts. `-200` marks the 200-tree rollout model.
- `scripts/variants.ts` names each model in `dataset/` `learned <name>`, as in `learned r34s`.
- Each new round gets one row in the README's rounds tables. `charts.ts` draws them as `charts/rounds.svg`.

## Analysis scripts

- `scripts/decisions.ts` plays out every legal move at each of the default's decisions. It groups the ones where playouts clearly prefer another move, by situation.
- `scripts/overrules.ts` groups the decisions where the learned model's pick differs from the default's. It groups them by the default rule that made the pick. It also lists the model's most-used features.
- `scripts/fates.ts --card <fate>` plays out a fate card against the move without it, at every chance to play it. It groups the results by situation and by whether the default already plays the card there.
- `scripts/variants.ts` plays each variant against `--field`: `default`, `league`, `playouts`, `learned` or any variant. `LEAGUE` in `variants.ts` holds every earlier default.
- `scripts/cards.ts` measures each card's value: the wins one more copy in an opening hand adds. It plays the same deal both ways. `--hard` plays among Hard bots. The README uses `--hard`.
- `node scripts/sim.ts --n 100000 --players 4` prints wins by seat among Medium bots. `--hard` plays Hard bots. `--log` prints every play. `--csv` prints a row per game. Both run on one core with `--seed`.
- `scripts/strategies.ts` seats one player of each strategy against the default in every other seat.
- `scripts/battles.ts` shows what battles and games look like among Hard bots.
- `scripts/play.ts` plays a game against bots from the command line, one decision a call. It replays the game from `dataset/play.json` (or `$PLAY`) as the site does. Use it to probe the bots by hand or with a subagent. It hides the dealt hands that the log's "round" lines show.
- `scripts/puzzles.ts` reviews Hard games. It keeps the decisions where the best option beats the next by `--gap`. It writes them to `public/puzzles.json` for the `/learn` pages. `scripts/verify.ts` plays each puzzle again on fresh deals. It returns null for a puzzle whose stored best isn't best any more.
- `ROUND=tN bash ../../packages/kit/queue.sh bash scripts/tables.sh` reruns every README table played by or against the default. It logs to `dataset/rtN/`. It leaves the rounds' own tables alone.
- `scripts/charts.ts` draws `charts/*.svg` from the README's tables with Observable Plot and jsdom. It follows magical-athlete's chart rules. A loss or gain runs from magenta through white to blue. Player counts get shades of magenta. Rerun it after updating a table.

## The loop

The goals, in order:

1. **A faithful engine.** The booklet's rules are tests. Every reading the booklet leaves open is a `Rules` flag or an entry in [engine.md](engine.md)'s "Interpretations". Every number depends on this.
2. **Know how to play Hilt well, and say so to people.** The README is for someone who wants to play better. Its rules list, strategies and prose say what wins and why, in a player's words.
3. **Strong bots online.** Easy, Medium and Hard.

The tools, cheapest first:

- **The default** is rules a person can follow. It costs minutes to improve. A better default is a stronger Medium.
- **Playouts** are the upper bound. They're too slow for anything but checking.
- **The learned model** trains in rounds on stronger and stronger play (`round.sh`). A round takes about 50 minutes.

The steps:

1. **Find a candidate rule.** There are three sources:
   - `scripts/overrules.ts`. Its biggest group is the first candidate.
   - `scripts/decisions.ts`.
   - A person's game, where a review shows a costly move. `TODO.md` lists some.
2. **Write it as a variant** in `scripts/variants.ts`, with a few alternatives: cheapest card or strongest, every situation or only one on one. Screen at 2,000 games. Then run the best at 40,000.
3. **Adopt it in `STEPS`** if it beats the default beyond the noise: ±0.5 points at 40,000 games. It must also win against `--field league`. That field seats an earlier default in each other seat. Rules here cycle. Each round's best answer to the default loses to the next round's. So adopt no rule that wins only against today's default.
   - Recheck it against `--field playouts` and `--field learned`. They show whether the rule is a bet on how weak players play.
   - Keep the old behavior in `variants.ts`, marked "(previous)". Add the old default to `LEAGUE`.
   - Give the step a comment with its gains and where it came from.
4. **Rerun the README's tables** with `tables.sh`. Every table plays by or against the default. Then run `charts.ts`. The playouts tables take hours. When you don't rerun them, say which default they played against.
5. **Write it up for people.** Add the rule to the README's numbered list in plain words. Say what it changes about how to play, and why. Update every bit of prose a rerun table contradicts: a card's value, which seat is best, what a strategy is worth. A finding that doesn't become a rule goes in the prose too, like "waiting is a bet on how the others play". Then update `TODO.md`.
6. **Train a round** when the default or the data changes. Adopt it if it beats the last round beyond the noise without losing ground to older ones. Then go back to step 1 with the new model.

When to dig in, and when to stop:

- Mine the model (step 1) after every adopted round and every new default. It takes minutes.
- Stop training rounds once one gains less than twice the noise over the last. Before another round, change one lever and say why: more deals a label, new features, or bigger trees. First check what caps it, as the Headroom item in `TODO.md` does. If playouts among the rollout players lose to the model, the labels cap it.
- Dig into a decision when a person's game shows a costly one. Dig in too when a card's value in `cards.ts` looks wrong for how people play it. A card worth less than nothing is one the default misplays.
- Rerun the analysis tables only after the default changes. The tables report. They don't improve anything.
