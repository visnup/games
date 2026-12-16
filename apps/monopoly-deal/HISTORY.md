# History

What the simulator tried and measured, and how its numbers came to be. `CLAUDE.md` and `docs/` say only how things stand.

## Rule sheets

- We measured most of `README.md` under the 2014 sheet (B0965). Then the engine switched to the 2023 sheet (G0351). The switch moved the first player's share by at most 0.4 points and games by 0.1 turns. So we didn't rerun those tables.

## Players

- The first `defaultPolicy` laid down properties and built houses and hotels before charging rent. `builder` in `src/strategies.ts` keeps that play.
- `scripts/overrules.ts` found "properties before wilds" in round 4's model.

## Long runs

- On 2026-11-18, `round.sh`'s smoke test caught a hard-coded shard count and an exit trap that failed the script. Both would only have broken after hours.
- A timing run found learned-player rollouts 30 to 60 times as slow as the default's. An earlier measurement had put small models inside quick playouts at 9 to 20 times.
