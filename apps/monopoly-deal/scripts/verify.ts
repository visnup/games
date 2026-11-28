import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { unpack as trees } from "kit/trees.ts";
import { defaultPolicy, moves, mulberry32, type Policy } from "../src/game.ts";
import { ranked } from "../src/learned.ts";
import rollout from "../src/packed/rollout.ts";
import { replay } from "../src/replay.ts";
import { later, type Puzzle, type Puzzles, top, unpack } from "../src/review.ts";
import { playout } from "../src/strategies.ts";

/**
 * Plays every option of puzzles `[from, from + n)` of `file` again, on `deals` fresh deals, with
 * the generator's players: everyone as the 200-tree Hard for two rounds, then the board scored by
 * `chance`. Each comes back with the new chances of winning and the paired standard error of the
 * new best's lead over the runner-up, or null when the stored best isn't best any more.
 */
export function verify(file: string, deals: number, total: number, seed: number, n: number): (Puzzle | null)[] {
  const { games, puzzles }: Puzzles = JSON.parse(readFileSync(file, "utf8"));
  // parallel's chunks are sized this way, in order
  const k = Math.min(256, total);
  const from = Array.from({ length: seed - 1 }, (_, i) => Math.floor(total / k) + (i < total % k ? 1 : 0)).reduce((a, b) => a + b, 0);
  const rank = ranked(trees(rollout));
  const fast: Policy = { ...defaultPolicy, move: (game, p, left) => rank(game, p, left)[0] };
  return puzzles.slice(from, from + n).map((puzzle, j) => {
    const { setup } = games[puzzle.game];
    const log = games[puzzle.game].log.slice(0, puzzle.n).map(unpack);
    const { game, prompt } = replay({ ...setup, bots: setup.bots.map(() => false) }, log);
    const p = game.players[puzzle.seat];
    const turns = 2 * setup.players;
    const rng = mulberry32(1e6 + from + j);
    const seeds = Array.from({ length: deals }, () => Math.floor(rng() * 2 ** 32));
    const all = prompt?.kind === "move" ? [null, ...moves(game, p, prompt.left)] : [];
    const wins = puzzle.wins.map((_, i) =>
      seeds.map((s) => (puzzle.kind === "move" ? playout(game, p, all[i], [s], fast, turns, fast) : later(setup, log, puzzle.seat, { kind: "sayNo", seat: puzzle.seat, no: i === 0 }, s, turns, fast))),
    );
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const [b, r] = wins.map((_, i) => i).sort((x, y) => mean(wins[y]) - mean(wins[x]));
    if (b !== top(puzzle)) return null;
    const diff = wins[b].map((w, d) => w - wins[r][d]);
    const m = mean(diff);
    const se = Math.sqrt(diff.reduce((s, x) => s + (x - m) ** 2, 0) / (deals - 1) / deals);
    return { ...puzzle, wins: wins.map((w) => Math.round(1000 * mean(w)) / 1000), se: Math.round(1000 * se) / 1000 };
  });
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { deals: { type: "string", default: "1000" }, z: { type: "string", default: "2.5" }, file: { type: "string", default: "public/puzzles.json" }, out: { type: "string" }, only: { type: "string" } },
  });
  const file: Puzzles = JSON.parse(readFileSync(values.file, "utf8"));
  const n = Math.min(file.puzzles.length, Number(values.only) || Infinity);
  const checked = await parallel<(Puzzle | null)[]>(import.meta.filename, "verify", [values.file, +values.deals, n], n, (a, b) => a.concat(b));
  const kept = checked.filter((p): p is Puzzle & { se: number } => {
    if (!p) return false;
    const [a, b] = [...p.wins].sort((x, y) => y - x);
    return a - b >= +values.z * p.se;
  });
  const players = (p: Puzzle) => file.games[p.game].setup.players;
  for (const count of [2, 3, 4, 5])
    console.error(
      `${count} players: kept ${kept.filter((p) => players(p) === count).length} of ${file.puzzles.slice(0, n).filter((p) => players(p) === count).length}, ${checked.filter((p, i) => !p && players(file.puzzles[i]) === count).length} with another best`,
    );
  // only the games kept puzzles come from, each as far as its last one
  const out: Puzzles = { games: [], puzzles: [] };
  const index = new Map<number, number>();
  for (const p of kept) {
    if (!index.has(p.game)) index.set(p.game, out.games.push({ ...file.games[p.game] }) - 1);
    out.puzzles.push({ ...p, game: index.get(p.game)! });
  }
  for (const [g, i] of index) out.games[i].log = file.games[g].log.slice(0, Math.max(...kept.filter((p) => p.game === g).map((p) => p.n)));
  writeFileSync(values.out ?? values.file, JSON.stringify(out));
}
