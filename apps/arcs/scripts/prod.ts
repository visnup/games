// Replays every game in a Convex export and lists what looks wrong: a log with gaps, a replay
// that throws, picks past the game's end, a bot's turn nobody took, or a saved winner the replay
// doesn't reach. `pnpm exec convex export --deployment visnup:arcs:prod --path dataset/prod/<date>.zip` (`--prod` reads
// the local backend here), unzip it beside
// the zip, then `node scripts/prod.ts dataset/prod/<date>`.
import { readFileSync } from "node:fs";
import { replay, setup } from "../src/replay.ts";

const dir = process.argv[2];
if (!dir) throw new Error("usage: node scripts/prod.ts <unzipped export>");
const rows = <T>(table: string): T[] =>
  readFileSync(`${dir}/${table}/documents.jsonl`, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

type Saved = {
  _id: string;
  _creationTime: number;
  table: string;
  seed: number;
  seats: ({ player: string } | { bot: string })[];
  leaders?: boolean;
  split?: boolean;
  campaign?: boolean;
  winner?: number | null;
  held?: number;
};
const games = rows<Saved>("games");
const logs = Map.groupBy(rows<{ game: string; n: number; choice: number }>("decisions"), (d) => d.game);

const problems: { kind: string; game: Saved; detail: string }[] = [];
const kinds = new Map<string, number>();
const start = Date.now();
for (const [k, g] of games.entries()) {
  if (k % 100 === 0 && k) process.stderr.write(`prod: ${Math.round((100 * k) / games.length)}% after ${Math.round((Date.now() - start) / 1e3)}s\n`);
  const kind = g.campaign ? "campaign" : g.leaders ? "leaders" : "base";
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  const ds = (logs.get(g._id) ?? []).sort((a, b) => a.n - b.n);
  const gaps = ds.filter((d, i) => d.n !== i);
  if (gaps.length) problems.push({ kind: "gaps", game: g, detail: `first at ${gaps[0].n}, ${ds.length} decisions` });
  const log = ds.map((d) => d.choice);
  try {
    const errors: unknown[] = [];
    const error = console.error;
    console.error = (...a) => errors.push(a.join(" "));
    let r;
    try {
      r = replay(setup(g), log);
    } finally {
      console.error = error;
    }
    for (const e of errors) problems.push({ kind: "bot threw", game: g, detail: String(e).slice(0, 200) });
    // the server plays every bot's turn as it comes, so a replay that has to pick for one is a stall,
    // unless a person still has to confirm their turn (`held`)
    if (r.made.length && g.winner === undefined && g.held === undefined) problems.push({ kind: "bot turn not taken", game: g, detail: `at decision ${log.length}, seat ${r.last}` });
    const over = r.game.over ? r.game.winner : undefined;
    if (g.winner !== undefined && g.winner !== over) problems.push({ kind: "winner differs", game: g, detail: `saved ${g.winner}, replay ${over}` });
    if (g.winner === undefined && r.game.over) problems.push({ kind: "over but unsaved", game: g, detail: `replay winner ${r.game.winner}` });
  } catch (e) {
    problems.push({
      kind: "replay threw",
      game: g,
      detail: String((e as Error).stack ?? e)
        .split("\n")
        .slice(0, 3)
        .join(" | ")
        .slice(0, 300),
    });
  }
}

console.log(`${games.length} games (${[...kinds].map(([k, n]) => `${n} ${k}`).join(", ")}), ${[...logs.values()].reduce((t, l) => t + l.length, 0)} decisions, in ${((Date.now() - start) / 1e3).toFixed(1)} s\n`);
for (const [kind, ps] of Map.groupBy(problems, (p) => p.kind)) {
  console.log(`## ${kind}: ${ps.length}\n`);
  for (const p of ps.slice(0, 15))
    console.log(`- ${p.game.table} (${p.game._id}, ${new Date(p.game._creationTime).toISOString().slice(0, 16)}, ${p.game.campaign ? "campaign" : p.game.leaders ? "leaders" : "base"}): ${p.detail}`);
  console.log();
}
