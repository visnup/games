/**
 * How near a run's bots are to people. It compares each Fate's completion and wins at 3 and 4 players with
 * HRF's finished campaigns, and flags the numbers whose gap is past 2 standard errors of both samples.
 * `node scripts/reality.ts [run directory]`, the newest run by default.
 */
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { B_FATES, C_FATES, FATES } from "../src/fates.ts";
import type { Row } from "./campaign.ts";

/**
 * Haunt Roll Fail's count of about 200 finished HRF campaigns, half at 3 players and half at 4, without
 * bots (BoardGameGeek, "Full Campaign on HRF", 2026-05-13). `pick` is how often a player picked the Fate in
 * a game, `win` how often a player who picked it won, `done` its Act I (A) or Act II (B) completion, and
 * `kept` an A Fate's Act II completion. C Fates completed with Power 39% of the time, pooled. That's likely
 * a share of campaigns: a seat can't complete more often than it wins, and no C Fate's people won over 39%.
 */
export const PEOPLE: Record<string, { pick: number; win: number; done?: number; kept?: number }> = {
  Steward: { pick: 13, win: 36, done: 42, kept: 51 },
  Founder: { pick: 14, win: 33, done: 37, kept: 100 },
  Magnate: { pick: 12, win: 27, done: 40, kept: 48 },
  Advocate: { pick: 12, win: 23, done: 62, kept: 82 },
  Caretaker: { pick: 11, win: 24, done: 43, kept: 100 },
  Partisan: { pick: 12, win: 28, done: 48, kept: 67 },
  Admiral: { pick: 13, win: 28, done: 27, kept: 68 },
  Believer: { pick: 13, win: 30, done: 24, kept: 82 },
  Pathfinder: { pick: 7, win: 24, done: 48 },
  Hegemon: { pick: 10, win: 31, done: 31 },
  "Planet Breaker": { pick: 9, win: 7, done: 28 },
  Pirate: { pick: 9, win: 8, done: 25 },
  "Blight Speaker": { pick: 8, win: 24, done: 26 },
  Pacifist: { pick: 9, win: 22, done: 29 },
  Peacekeeper: { pick: 6, win: 14, done: 14 },
  Warden: { pick: 8, win: 24, done: 33 },
  Overlord: { pick: 8, win: 13 },
  Survivalist: { pick: 8, win: 30 },
  Redeemer: { pick: 9, win: 20 },
  Guardian: { pick: 8, win: 13 },
  Naturalist: { pick: 9, win: 19 },
  "Gate Wraith": { pick: 9, win: 12 },
  Conspirator: { pick: 7, win: 39 },
  Judge: { pick: 9, win: 9 },
};
export const SEATS = 200 * 3.5;
const C_DONE = 39;

if (import.meta.main) {
  const dir = process.argv[2] ?? `dataset/runs/${readdirSync("dataset/runs").sort().at(-1)}`;
  const rows: Row[] = readdirSync(dir)
    .filter((f) => f.endsWith(".jsonl.gz"))
    .flatMap((f) =>
      gunzipSync(readFileSync(`${dir}/${f}`))
        .toString()
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Row),
    )
    .filter((r) => r.players > 2);

  const name = new Map([...FATES, ...B_FATES, ...C_FATES].map((f) => [f.id, f.name]));
  const act = (id: string) => (C_FATES.some((f) => f.id === id) ? 2 : B_FATES.some((f) => f.id === id) ? 1 : 0);
  type Tally = { n: number; k: number };
  const t: Record<string, Tally> = {};
  const add = (key: string, hit: boolean) => {
    const x = (t[key] ??= { n: 0, k: 0 });
    x.n++;
    if (hit) x.k++;
  };
  for (const r of rows)
    for (let seat = 0; seat < r.players; seat++) {
      const held = new Set<string>();
      r.acts.forEach((a, i) => {
        const f = a.fate[seat];
        if (!f) return;
        if (act(f) === i) add(`done|${f}`, a.done[seat]);
        if (i === 1 && act(f) === 0) add(`kept|${f}`, a.done[seat]);
        held.add(f);
      });
      for (const f of held) add(`win|${f}`, r.winner === seat);
      for (const f of held) add(`fate|${f}`, r.winner === seat && r.acts.at(-1)!.fate[seat] === f);
    }

  const z = (b: Tally, p: number, n: number) => {
    const pb = b.k / b.n,
      pp = p / 100;
    const se = Math.sqrt((pb * (1 - pb)) / b.n + (pp * (1 - pp)) / n) || 1e-9;
    return (pb - pp) / se;
  };
  const rank = (xs: number[]) => xs.map((x) => xs.filter((y) => y < x).length + (xs.filter((y) => y === x).length - 1) / 2);
  const corr = (a: number[], b: number[]) => {
    const ma = a.reduce((s, x) => s + x, 0) / a.length,
      mb = b.reduce((s, x) => s + x, 0) / b.length;
    const num = a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0);
    return num / Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, x) => s + (x - mb) ** 2, 0));
  };

  const meta = JSON.parse(readFileSync(`${dir}/meta.json`, "utf8"));
  console.log(`${dir}: ${rows.length} campaigns at 3 and 4 players, commit ${meta.commit ?? "?"}`);
  console.log(`Fate              people n   wins: people  bots       done: people  bots       kept: people  bots       fate-won`);
  const cells = { win: [] as [number, number, number][], done: [] as [number, number, number][], kept: [] as [number, number, number][] };
  const never: string[] = [];
  let held = 0;
  let miss = 0,
    tests = 0;
  for (const [id, fate] of name) {
    const p = PEOPLE[fate];
    const n = Math.round((SEATS * p.pick) / 100);
    const cell = (key: "win" | "done" | "kept", want?: number) => {
      const b = t[`${key}|${id}`];
      if (want === undefined || !b?.n) return "".padEnd(19);
      const n2 = key === "kept" ? Math.round((n * (PEOPLE[fate].done ?? 0)) / 100) : n;
      const zz = z(b, want, n2);
      tests++;
      if (Math.abs(zz) > 2) miss++;
      cells[key].push([want, (100 * b.k) / b.n, zz]);
      return `${String(want).padStart(5)}  ${((100 * b.k) / b.n).toFixed(0).padStart(4)} ${Math.abs(zz) > 2 ? (zz > 0 ? "high" : "low ") : "    "}`.padEnd(19);
    };
    if (!t[`win|${id}`]) {
      console.log(`${fate.padEnd(16)} ${String(n).padStart(8)}    not held`);
      continue;
    }
    held++;
    const f = t[`fate|${id}`];
    if (!f.k) never.push(fate);
    console.log(`${fate.padEnd(16)} ${String(n).padStart(8)}    ${cell("win", p.win)} ${cell("done", p.done)} ${cell("kept", p.kept)} ${((100 * f.k) / f.n).toFixed(1).padStart(5)}`);
  }
  const cdone = C_FATES.reduce((s, f) => ({ n: s.n + (t[`done|${f.id}`]?.n ?? 0), k: s.k + (t[`done|${f.id}`]?.k ?? 0) }), { n: 0, k: 0 });
  const cend = rows.filter((r) => r.acts.length > 2 && r.acts[2].done.some((x, seat) => x && C_FATES.some((f) => f.id === r.acts[2].fate[seat]))).length;
  const third = rows.filter((r) => r.acts.length > 2).length;
  console.log(`C Fates pooled, done: people ${C_DONE}, bots ${((100 * cdone.k) / cdone.n).toFixed(0)} a seat (${cdone.n} seats), ${((100 * cend) / third).toFixed(0)} a campaign`);
  for (const key of ["win", "done", "kept"] as const) {
    const c = cells[key];
    const gap = c.reduce((s, x) => s + Math.abs(x[0] - x[1]), 0) / c.length;
    console.log(
      `${key.padEnd(5)}: rank correlation ${corr(rank(c.map((x) => x[0])), rank(c.map((x) => x[1]))).toFixed(2)}, mean gap ${gap.toFixed(1)} points, ${c.filter((x) => Math.abs(x[2]) > 2).length} of ${c.length} past 2 standard errors`,
    );
  }
  console.log(`Fate-wins, a campaign won while still holding the Fate: none for ${never.length} of the ${held} Fates held${never.length ? ` (${never.join(", ")})` : ""}. A good table gives every Fate some.`);
  console.log(`${miss} of ${tests} numbers past 2 standard errors. By chance alone, expect about ${Math.round(tests * 0.046)}.`);
}
