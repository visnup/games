/**
 * A cheaper test of a player in one Act. Each campaign plays with `fated` in every seat to the
 * start of Act `--act`, with the test seat picking `--fate` whenever it's offered. The test player
 * then plays that seat through the Act, and `--field` (`fated` by default) the other seats. From the next Act's start, `--rollouts` redealt playouts
 * with `fated` in every seat give the test seat's chance of winning the campaign. Every test player
 * sees the same campaigns, so their chances pair up. `--fate F7,F11` deals the test seat the Admiral first.
 * `--force` offers the test seat `--fate` at the Act before's Fate choice, so every campaign holds it.
 * `--kept` completes the test seat's objective in the Act before, so `--fate F3,F3 --act 2 --kept` plays a kept Magnate's Act II.
 * Each run saves an `ActRow` per campaign to `dataset/runs/<time>-act-<test>-<fate>-<act>/`.
 * `node scripts/act.ts --test searchv16 --fate F11 --n 480`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated } from "../src/fated.ts";
import { B_FATES, C_FATES } from "../src/fates.ts";
import { mulberry32, type Policy } from "../src/game.ts";
import { redeal } from "../src/search.ts";
import { chapters, player, runs, save, type Row } from "./campaign.ts";

type Tally = Record<string, number>;

/**
 * One campaign: `mulberry32(i)` and the run's `meta.json` replay it. `fates` are each seat's Fates
 * in the Act, and `p` is the test seat's share of the rollouts it won. `chapters` are as in
 * `Row`, through the Act's end.
 */
export type ActRow = Pick<Row, "i" | "players" | "me" | "power" | "chapters"> & { fates: (string | null)[]; done: number; p: number };

export function act(test: string, field: string, fates: string, era: number, rollouts: number, kept: boolean, force: boolean, dir: string, seed: number, n: number): Tally {
  const bot = fated();
  const me = player(test);
  const them = player(field);
  const [first, fate] = fates.includes(",") ? fates.split(",") : [null, fates];
  // the Fates offered beside `fate`, so --force waits for that Fate choice
  const group = [B_FATES, C_FATES].map((list) => list.map((f) => f.id)).find((ids) => ids.includes(fate!)) ?? [];
  const t: Tally = {};
  const add = (k: string, x: number) => (t[k] = (t[k] ?? 0) + x);
  const rows: ActRow[] = [];
  // parallel seeds its chunks 1, 2, 3…, so each chunk takes its own million games
  for (let i = seed * 1_000_000; i < seed * 1_000_000 + n; i++) {
    const players = 2 + (i % 3);
    const seat = Math.floor(i / 3) % players;
    const pick: Policy = {
      choose(g, d) {
        const k = d.options.findIndex((c) => c.kind === "fate" && c.fate === fate);
        return k >= 0 ? k : bot.choose(g, d);
      },
    };
    const rng = mulberry32(i);
    const dealt = first
      ? shuffle(
          READY.filter((f) => f !== first),
          rng,
        ).slice(0, players)
      : undefined;
    if (dealt) dealt[seat] = first!;
    const g = new Campaign({ players, rng, fates: dealt, policies: Array.from({ length: players }, (_, s) => (s === seat ? pick : bot)) });
    const ch = chapters(g);
    try {
      let d = g.decision();
      for (; d && g.era < era; d = g.decision()) {
        ch.see();
        if (kept && g.era === era - 1 && g.fate[seat] === fate) g.objective[seat] = 0;
        // --force offers the test seat the Fate, swapping it with a Rival's offer or the seat's first
        if (force && d.seat === seat && d.options[0]?.kind === "fate" && !g.offered[seat].includes(fate!) && g.offered[seat].some((f) => group.includes(f))) {
          const rival = g.offered.findIndex((o) => o.includes(fate!));
          const mine = g.offered[seat].length - 1;
          if (rival >= 0) g.offered[rival][g.offered[rival].indexOf(fate!)] = g.offered[seat][mine];
          g.offered[seat][mine] = fate!;
          d = g.decision()!;
        }
        g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      }
      if (!d || g.fate[seat] !== fate) continue;
      g.policies = g.policies.map((_, s) => (s === seat ? me : them));
      const held = g.fate.slice();
      let done = 0;
      for (; d && g.era === era; d = g.decision()) {
        ch.see();
        if (g.chapter > 3) done = +!g.objective[seat];
        g.apply(d.options[g.policies[d.seat].choose(g, d)]);
      }
      ch.end();
      add("n", 1);
      add("done", done);
      let won = 0;
      for (let k = 0; k < rollouts; k++) {
        const c = redeal(g, seat, i * 1000 + k) as Campaign;
        c.policies = c.policies.map(() => bot);
        for (let e = c.decision(); e; e = c.decision()) c.apply(e.options[bot.choose(c, e)]);
        won += +(c.winner === seat);
      }
      add("p", won / rollouts);
      add("p2", (won / rollouts) ** 2);
      add(`p|${i}`, won / rollouts);
      rows.push({ i, players, me: seat, power: g.players.map((p) => p.power), fates: held, done, p: won / rollouts, chapters: ch.rows });
    } catch (e) {
      if (!t.errors) console.error(e);
      add("errors", 1);
    }
  }
  save(dir, seed, rows);
  return t;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      test: { type: "string", default: "fated" },
      field: { type: "string", default: "fated" },
      fate: { type: "string", default: "F11" },
      act: { type: "string", default: "2" },
      rollouts: { type: "string", default: "32" },
      n: { type: "string", default: "480" },
      kept: { type: "boolean", default: false },
      force: { type: "boolean", default: false },
    },
  });
  const dir = runs("act.ts", `act-${args.test}-${args.field}-${args.fate}-${args.act}`, args);
  const t = await parallel<Tally>(import.meta.url, "act", [args.test, args.field, args.fate, Number(args.act), Number(args.rollouts), args.kept, args.force, dir], Number(args.n), (a, b) => ({
    ...a,
    ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, (a[k] ?? 0) + v])),
  }));
  const n = t.n ?? 0;
  const p = (t.p ?? 0) / n;
  const se = Math.sqrt(((t.p2 ?? 0) / n - p * p) / n);
  console.log(
    `${args.test} as ${args.fate} in Act ${args.act}: ${n} campaigns, done ${((100 * (t.done ?? 0)) / n).toFixed(1)}%, wins ${(100 * p).toFixed(1)}% (±${(200 * se).toFixed(1)})${t.errors ? `, ${t.errors} errors` : ""}`,
  );
  console.log(`per campaign: ${JSON.stringify(Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith("p|"))))}`);
}
