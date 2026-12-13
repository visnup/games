/**
 * Paired forks for a gate. One seat holds `--fate`, and `fated` without `--step` plays every seat. At a
 * random decision in Act `--act` where the step would play something else than the bot, the campaign
 * forks on the same dice: one copy takes the bot's pick, the other the step's. Both play on without the
 * step. `--p` is the chance to fork at each such decision. `--kind` instead proposes the first option of that kind, for a step whose own trigger is
 * under test. Each fork writes a row to `dataset/gate/<step>/`: `value`'s features at the decision,
 * then the seat's `value` at the chapter's end, its win, the Act's completion and spaces left at the Act's end, each way.
 * `node scripts/gate.ts --step claim --fate F2 --n 20000`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated, SLOW, TRY } from "../src/fated.ts";
import { type Choice, mulberry32 } from "../src/game.ts";
import { features, value } from "../src/value.ts";

export function gate(step: string, kind: string, fate: string, act: number, p: number, fast: boolean, seed: number, n: number): number {
  const rng = mulberry32(seed);
  const bot = fated(fast ? [step, ...SLOW] : step);
  const propose = (g: Campaign, d: Parameters<typeof bot.choose>[1]) => (kind ? d.options.findIndex((o: Choice) => o.kind === kind) : (TRY[step](g, d) ?? -1));
  const rows: string[] = [];
  for (let i = seed; i < seed + n; i++) {
    const players = 2 + (i % 3);
    const fates = shuffle(
      READY.filter((f) => f !== fate),
      rng,
    ).slice(0, players);
    const me = Math.floor(rng() * players);
    fates[me] = fate;
    const g = new Campaign({ players, rng, fates, policies: Array.from({ length: players }, () => bot) });
    try {
      let d = g.decision();
      let pick = -1;
      let take = -1;
      for (; d && g.era <= act; d = g.decision()) {
        pick = bot.choose(g, d);
        take = d.seat === me && g.era === act ? propose(g, d) : -1;
        if (take >= 0 && take !== pick && rng() < p) break;
        g.apply(d.options[pick]);
      }
      if (!d || g.era !== act || take < 0 || take === pick) continue;
      const dice = Math.floor(rng() * 2 ** 31);
      const [bots, step_] = [pick, take].map((k) => {
        const c = g.clone() as Campaign;
        c.rng = mulberry32(dice);
        c.apply(d.options[k]);
        let left = c.objective[me];
        let v = -1;
        for (let e = c.decision(); e; e = c.decision()) {
          if (v < 0 && (c.chapter !== g.chapter || c.era !== act)) v = c.winner !== null ? 100 * +(c.winner === me) : value(c, me);
          c.apply(e.options[c.policies[e.seat].choose(c, e)]);
          if (c.era === act) left = c.objective[me];
        }
        return { won: +(c.winner === me), done: +(left <= 0), left: Math.max(0, left), value: v < 0 ? 100 * +(c.winner === me) : v };
      });
      rows.push(JSON.stringify({ players, chapter: g.chapter, x: [...features(g, me), g.chapter, players], pick: bots, take: step_ }));
    } catch {
      continue;
    }
  }
  const dir = `dataset/gate/${step}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${seed}.jsonl`, rows.join("\n") + "\n");
  return rows.length;
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      step: { type: "string" },
      kind: { type: "string", default: "" },
      fate: { type: "string" },
      act: { type: "string", default: "1" },
      p: { type: "string", default: "0.15" },
      fast: { type: "boolean", default: false },
      n: { type: "string", default: "20000" },
    },
  });
  const rows = await parallel<number>(import.meta.url, "gate", [args.step!, args.kind, args.fate!, Number(args.act), Number(args.p), args.fast!], Number(args.n), (a, b) => a + b);
  console.log(`${rows} forks in dataset/gate/${args.step}`);
}
