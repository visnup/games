import { type Decision, type Game, randomPolicy } from "../game.ts";
import { replay, type Setup } from "../replay.ts";

/** A decision `log` leads to in `setup`'s game, and the kinds of options it's here for. */
export type Example = { setup: Setup; log: number[]; kinds: string[] };

// Plays random games for `ms`, in the base game, campaigns and campaigns with the kit. Posts each decision with a kind of
// option not seen yet, or with `kind`, the first 24 decisions that have it.
self.onmessage = ({ data: [kind, ms] }: MessageEvent<[string | undefined, number]>) => {
  const seen = new Set<string>();
  const end = Date.now() + ms;
  const done = new Error("done");
  let found = 0;
  const bots = { default: randomPolicy, "campaign default": randomPolicy };
  for (let seed = 1; Date.now() < end; seed++) {
    const campaign = seed % 4 > 0;
    const players = 2 + (seed % 3);
    const setup: Setup = { players, seed, bots: Array(players).fill("default"), campaign, kit: seed % 4 === 3, leaders: !campaign, lores: 3, split: true, fixed: true };
    const log: number[] = [];
    try {
      replay(setup, [], bots, (_: Game, d: Decision, choice) => {
        const kinds = [...new Set(d.options.map((c) => c.kind))].filter((k) => (kind ? k === kind : !seen.has(k)));
        if (kinds.length) {
          for (const k of kinds) seen.add(k);
          self.postMessage({ setup, log: log.slice(), kinds } satisfies Example);
          if (++found === 24 && kind) throw done;
        }
        log.push(d.options.indexOf(choice));
        if (Date.now() > end) throw done;
      });
    } catch (e) {
      if (e === done) return;
      console.error(`seed ${seed}`, e);
    }
  }
};
