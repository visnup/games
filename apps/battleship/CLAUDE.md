# battleship

An analysis of Battleship under Hasbro's rules. The grid is 10×10. The fleet's ships are 5, 4, 3, 3
and 2 long, and they may touch. The defender names each ship it sinks. The engine has no
dependencies. The scripts use DuckDB, hyparquet-writer, Observable Plot and the root's jsdom. The
app follows `../../../magical-athlete`'s layout and chart conventions.

- `src/board.ts` holds the grid, the fleet and every placement of each ship. A cell is
  `row * 10 + col`. A fleet is a placement index per ship.
- `src/arrangements.ts` counts the arrangements exactly, and how many put each ship on each cell.
  It lays all but the last two ships. It counts the last two ships' pairs from per-cell coverage.
- `src/fleets.ts` holds the placers. `uniform` redraws the whole fleet on any overlap. `naive`
  retries only the overlapping ship. I keep `naive` to show its bias.
- `src/shooters.ts` holds the shooters and `play`. `density` takes optional per-placement weights.
  The "tuned" shooters learn a placer's habits through those weights. `posterior` samples the
  exact posterior. `adaptive` infers the placer from `model`s of sampled fleets. `lineup` names
  every shooter with a note. `games.ts` and the cheat sheet both play from `lineup`.
- `src/results.ts` writes and queries the parquet files in `results/`.
- `cheat/` is the cheat sheet page. Vite serves it (`pnpm dev`) and builds it (`pnpm build`).
  Vite lets the page import `src/`'s TypeScript. `fleet.html` plays every shooter in the lineup
  against a fleet you place. `scripts/library.ts` writes `cheat/public/library.bin`: 20,000
  fleets per placer, a byte per ship, in `PLACERS` order.

## Commands

- `make` reruns what's stale. From scratch it takes about 90 seconds, nearly all of it
  `games.ts`.
  - `scripts/count.ts` writes `results/arrangements.parquet`.
  - `scripts/placements.ts` writes `placements.parquet`.
  - `scripts/games.ts` writes `games.parquet` and `shots.parquet`.
  - `scripts/library.ts` writes `cheat/public/library.bin`.
  - `scripts/charts.ts` draws `charts/`. It reads `scripts/equilibrium.ts`.
- `node scripts/equilibrium.ts` prints the mixed strategies.
- `scripts/posterior.ts` and `scripts/adaptive.ts` print the README's tables for those shooters'
  variants. Each takes minutes. `make` skips them.
- `pnpm test` runs the tests. `tsc` skips `scripts/`.

## Conventions

- `README.md` quotes numbers from `results/`. After a change to `src/`, rerun its queries.
- In the charts, the box's sea blue shows a sequential amount (occupancy, shots). Red pegs to white
  to blue shows a signed difference. Red means the fleet sinks sooner.
- Color scales step into 10 bins. Plot's continuous legend needs a canvas, and jsdom has none.
