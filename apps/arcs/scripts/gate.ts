/**
 * Paired forks for a gate. One seat holds `--fate`, and `fated` without `--step` plays every seat. At a
 * random decision in Act `--act` where the step would play something else than the bot, the campaign
 * forks on the same dice: one copy takes the bot's pick, the other the step's. Both play on without the
 * step. With `--keep`, the step's copy keeps taking the step, or the kind, for the rest of the Act. `--p` is the chance to try a fork at each of the seat's decisions. `--kind` instead proposes the first option of that kind, for a step whose own trigger is
 * under test, and `--kind all` the first option of a kind the bot didn't pick, at random. `--kind fate` forks a completed Fate's pick after the Act: keep it or switch. Each fork writes a row to `dataset/gate/<step>-<fate>/`: `value`'s features at the decision,
 * then the seat's win, the Act's completion and spaces left at the Act's end, each way, averaged over `--deals` redeals of what the seat can't see.
 * `node scripts/gate.ts --step claim --fate F2 --n 20000`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { shuffle } from "kit/rng.ts";
import { Campaign, READY } from "../src/campaign.ts";
import { fated, SLOW, TRY } from "../src/fated.ts";
import { type Choice, type Decision, mulberry32, type Policy } from "../src/game.ts";
import { features } from "../src/value.ts";
import { redeal } from "../src/search.ts";

export function gate(step: string, kind: string, fate: string, act: number, p: number, fast: boolean, deals: number, keep: boolean, seed: number, n: number): number {
  const rng = mulberry32(seed);
  const bot = fated(fast ? [step, ...SLOW] : step);
  let forked = kind;
  const propose = (g: Campaign, d: Decision, pick: number) => {
    if (kind === "fate") return g.objective[d.seat] > 0 ? -1 : d.options.findIndex((o, i) => i !== pick && o.kind === "fate");
    if (kind !== "all") return kind ? d.options.findIndex((o: Choice) => o.kind === kind) : (TRY[step](g, d) ?? -1);
    const kinds = [...new Set(d.options.map((o) => o.kind))].filter((k) => k !== d.options[pick].kind);
    if (!kinds.length) return -1;
    forked = kinds[Math.floor(rng() * kinds.length)];
    return d.options.findIndex((o) => o.kind === forked);
  };
  /** Plays `forked` whenever it's offered for the rest of the Act: the kind, or the step's pick. */
  const stick = (q: Policy): Policy => ({
    choose: (c, e) => {
      if ((c as Campaign).era === act) {
        const j = kind ? e.options.findIndex((o) => o.kind === forked) : (TRY[step](c, e) ?? -1);
        if (j >= 0) return j;
      }
      return q.choose(c, e);
    },
  });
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
        take = d.seat === me && g.era === act && rng() < p ? propose(g, d, pick) : -1;
        if (take >= 0 && take !== pick) break;
        g.apply(d.options[pick]);
      }
      if (!d || g.era !== act || take < 0 || take === pick) continue;
      const dice = Math.floor(rng() * 2 ** 31);
      const [bots, step_] = [pick, take].map((k) => {
        const out = { won: 0, done: 0, left: 0 };
        for (let t = 0; t < deals; t++) {
          const c = redeal(g, me, dice + t) as Campaign;
          if (keep && k === take) c.policies = c.policies.map((q, s) => (s === me ? stick(q) : q));
          c.apply(d.options[k]);
          let left = c.objective[me];
          for (let e = c.decision(); e; e = c.decision()) {
            c.apply(e.options[c.policies[e.seat].choose(c, e)]);
            if (c.era === act) left = c.objective[me];
          }
          out.won += +(c.winner === me) / deals;
          out.done += +(left <= 0) / deals;
          out.left += Math.max(0, left) / deals;
        }
        return out;
      });
      rows.push(
        JSON.stringify({
          players,
          chapter: g.chapter,
          kind: forked,
          x: [...features(g, me), g.chapter, players],
          pick: bots,
          take: step_,
          ...(kind === "fate" && { fates: d.options.map((o) => (o as { fate: string }).fate), kept: take === 0 }),
        }),
      );
    } catch (e) {
      if (process.env.DEBUG) console.error(e);
      continue;
    }
  }
  const dir = `dataset/gate/${step}${keep ? "-keep" : ""}-${fate}`;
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
      deals: { type: "string", default: "1" },
      keep: { type: "boolean", default: false },
      n: { type: "string", default: "20000" },
    },
  });
  const rows = await parallel<number>(import.meta.url, "gate", [args.step!, args.kind, args.fate!, Number(args.act), Number(args.p), args.fast!, Number(args.deals), args.keep!], Number(args.n), (a, b) => a + b);
  console.log(`${rows} forks in dataset/gate/${args.step}${args.keep ? "-keep" : ""}-${args.fate}`);
}
