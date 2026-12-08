import { parseArgs } from "node:util";
import { Game, type Mode, mulberry32 } from "../src/game.ts";
import { defaultPolicy } from "../src/players.ts";
import { features } from "../src/strategies.ts";

// Fits `WEIGHTS` in `src/strategies.ts`: for each mode and player count, the softmax over players
// of weighted `features` that best predicts the winner, from every turn's start in Medium's games.
// A game no one won is left out.

const { values: args } = parseArgs({ options: { n: { type: "string", default: "4000" } } });

for (const mode of ["simple", "spicy"] as Mode[]) {
  console.log(`  ${mode}: {`);
  for (const players of [3, 4, 5, 6]) {
    const data: { f: number[][]; won: number }[] = [];
    const rng = mulberry32(players);
    for (let i = 0; i < Number(args.n); i++) {
      const g = new Game({ players, mode, rng: mulberry32(Math.floor(rng() * 2 ** 32)), policies: defaultPolicy });
      const boards: number[][][] = [];
      for (let d = g.decision(); d; d = g.decision()) {
        if (!g.revealed.length) boards.push(Array.from({ length: players }, (_, s) => features(g, s)));
        g.apply(d.options[defaultPolicy.choose(g, d)]);
      }
      if (g.winner !== undefined) for (const f of boards) data.push({ f, won: g.winner });
    }
    const w = fit(data);
    const guess = Math.log(players);
    console.log(`    ${players}: [${w.map((x) => +x.toFixed(3)).join(", ")}], // ${data.length} boards, log loss ${loss(data, w).toFixed(3)} against ${guess.toFixed(3)} for a guess`);
  }
  console.log("  },");
}

function probabilities(f: number[][], w: number[]) {
  const e = f.map((x) => Math.exp(x.reduce((s, v, i) => s + v * w[i], 0)));
  const total = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / total);
}

function loss(data: { f: number[][]; won: number }[], w: number[]) {
  return data.reduce((s, { f, won }) => s - Math.log(probabilities(f, w)[won]), 0) / data.length;
}

/** Newton's method on the softmax's log loss: few weights, so the Hessian is small. */
function fit(data: { f: number[][]; won: number }[]) {
  const k = data[0].f[0].length;
  const w = new Array<number>(k).fill(0);
  for (let iteration = 0; iteration < 20; iteration++) {
    const grad = w.map(() => 0);
    const hess = w.map(() => w.map(() => 0));
    for (const { f, won } of data) {
      const p = probabilities(f, w);
      const mean = w.map((_, i) => f.reduce((s, x, j) => s + p[j] * x[i], 0));
      f.forEach((x, j) => {
        for (let i = 0; i < k; i++) {
          grad[i] += (p[j] - +(j === won)) * x[i];
          for (let l = 0; l < k; l++) hess[i][l] += p[j] * x[i] * x[l];
        }
      });
      for (let i = 0; i < k; i++) for (let l = 0; l < k; l++) hess[i][l] -= mean[i] * mean[l];
    }
    const step = solve(hess, grad);
    w.forEach((_, i) => (w[i] -= step[i]));
  }
  return w;
}

/** `x` with `a x = b`, by Gaussian elimination, with a little ridge so a feature that never varies doesn't make `a` singular. */
function solve(a: number[][], b: number[]) {
  const n = b.length;
  const m = a.map((row, i) => [...row.map((v, j) => v + (i === j ? 1e-6 : 0)), b[i]]);
  for (let i = 0; i < n; i++) {
    const p = m.reduce((best, row, r) => (r >= i && Math.abs(row[i]) > Math.abs(m[best][i]) ? r : best), i);
    [m[i], m[p]] = [m[p], m[i]];
    for (let r = 0; r < n; r++) if (r !== i) for (let c = n; c >= i; c--) m[r][c] -= (m[r][i] / m[i][i]) * m[i][c];
  }
  return m.map((row, i) => row[n] / row[i]);
}
