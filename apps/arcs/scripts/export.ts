// Replays every game in a Convex export and lists what looks wrong: a log with gaps, a replay
// that throws, picks past the game's end, a bot's turn nobody took, or a saved winner the replay
// doesn't reach, or another board than the saved one: its chapter, round, Power or turn. `pnpm exec convex export --deployment visnup:arcs:prod --path dataset/production/<date>.zip`
// (Convex's production flag reads the local backend here), unzip it beside the zip, then
// `node scripts/export.ts dataset/production/<date>`. `scripts/preflight.ts` checks only the live games.
import { existsSync, readFileSync } from "node:fs";
import type { Policy } from "../src/game.ts";
import { pastOf } from "../src/past.ts";
import { replay, setup, standing } from "../src/replay.ts";
import { type Stretch, stretchesOf } from "../src/stretches.ts";

export type Saved = {
  _id: string;
  _creationTime: number;
  table: string;
  seed: number;
  seats: ({ player: string } | { bot: string })[];
  leaders?: boolean;
  split?: boolean;
  campaign?: boolean;
  kit?: boolean;
  winner?: number | null;
  held?: number;
  turn?: number;
  progress?: object;
  power?: number[];
};
export type Problem = { kind: string; game: Saved; detail: string };

export const kindOf = (g: Saved) => (g.kit ? "kit" : g.campaign ? "campaign" : g.leaders ? "leaders" : "base");

/** Replays `game` through `log`, each pick on the engine `engines` says, with `bots` playing any bot turns past it, and lists what looks wrong. */
export async function check(g: Saved, log: number[], engines?: Stretch[], bots: Record<string, Policy> = {}): Promise<Problem[]> {
  const problems: Problem[] = [];
  try {
    const start = (await pastOf({ ...setup(g), bots: [] }, log, stretchesOf({ picks: log, engines })))?.start;
    const errors: unknown[] = [];
    const error = console.error;
    console.error = (...a) => errors.push(a.join(" "));
    let r;
    try {
      r = replay(setup(g), log, bots, undefined, start);
    } finally {
      console.error = error;
    }
    for (const e of errors) problems.push({ kind: "bot threw", game: g, detail: String(e).slice(0, 200) });
    // the server plays every bot's turn as it comes, so a replay that has to pick for one is a stall,
    // unless a person still has to confirm their turn (`held`)
    if (r.made.length && g.winner === undefined && g.held === undefined) problems.push({ kind: "bot turn not taken", game: g, detail: `at decision ${log.length}, seat ${r.last}` });
    if (g.power && g.progress) {
      const { game, decision } = replay({ ...setup(g), bots: [] }, log, {}, undefined, start);
      const turn = g.turn === undefined || start?.n === log.length ? g.turn : (g.held ?? decision?.seat); // games from before 2026-12-23 may have none saved, and new rules can give the turn to someone else
      const saved = JSON.stringify([g.progress, g.power, g.turn]);
      const now = JSON.stringify([...Object.values(standing(game)), turn]);
      if (saved !== now) problems.push({ kind: "board differs", game: g, detail: `saved ${saved}, replay ${now}` });
    }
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
  return problems;
}

/** Prints `problems` by kind, up to 15 of each. */
export function report(problems: Problem[]) {
  for (const [kind, ps] of Map.groupBy(problems, (p) => p.kind)) {
    console.log(`## ${kind}: ${ps.length}\n`);
    for (const p of ps.slice(0, 15)) console.log(`- ${p.game.table} (${p.game._id}, ${new Date(p.game._creationTime).toISOString().slice(0, 16)}, ${kindOf(p.game)}): ${p.detail}`);
    console.log();
  }
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir) throw new Error("usage: node scripts/export.ts <unzipped export>");
  const rows = <T>(table: string): T[] =>
    !existsSync(`${dir}/${table}`)
      ? []
      : readFileSync(`${dir}/${table}/documents.jsonl`, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l));
  const games = rows<Saved>("games");
  const logs = Map.groupBy(rows<{ game: string; n: number; choice: number }>("decisions"), (d) => d.game);
  const packed = new Map(rows<{ game: string; picks: number[]; engines?: Stretch[] }>("logs").map((l) => [l.game, l]));
  const problems: Problem[] = [];
  const kinds = new Map<string, number>();
  const start = Date.now();
  for (const [k, g] of games.entries()) {
    if (k % 100 === 0 && k) process.stderr.write(`export: ${Math.round((100 * k) / games.length)}% after ${Math.round((Date.now() - start) / 1e3)}s\n`);
    kinds.set(kindOf(g), (kinds.get(kindOf(g)) ?? 0) + 1);
    const ds = (logs.get(g._id) ?? []).sort((a, b) => a.n - b.n);
    const gaps = ds.filter((d, i) => d.n !== i);
    if (gaps.length && !packed.has(g._id)) problems.push({ kind: "gaps", game: g, detail: `first at ${gaps[0].n}, ${ds.length} decisions` });
    const log = packed.get(g._id);
    problems.push(...(await check(g, log?.picks ?? ds.map((d) => d.choice), log?.engines)));
  }
  console.log(
    `${games.length} games (${[...kinds].map(([k, n]) => `${n} ${k}`).join(", ")}), ${games.reduce((t, g) => t + (packed.get(g._id)?.picks.length ?? logs.get(g._id)?.length ?? 0), 0)} decisions, in ${((Date.now() - start) / 1e3).toFixed(1)} s\n`,
  );
  report(problems);
}
