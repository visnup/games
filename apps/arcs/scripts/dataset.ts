import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { flatten, scoreFast } from "kit/trees.ts";
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { type Decision, Game, mulberry32, shuffle } from "../src/game.ts";
import { actionForest, hard } from "../src/hard.ts";
import { ACTION, actionRows, candidates, isAction, isCards, learned, rows } from "../src/learned.ts";
import { defaultPolicy } from "../src/players.ts";
import { redeal } from "../src/search.ts";
import { worthMargin } from "../src/worth.ts";

/**
 * Plays `n` games of `players`, by the default, `hard` with `play` "hard", or else with `play` the learned player of that model.
 * Everyone plays on the same way in the playouts. It writes every card decision of seat
 * `i % players` with two or more options to `out/<players>p-<seed>.jsonl`: each option's numbers and its playout value
 * on `deals` redeals shared by the options, centered on the decision's mean. A playout's value is
 * the seat's Power less the best Rival's, plus 10 for a win. A playout stops after the chapter `chapters` past the
 * current one, so 0 stops at the end of this chapter, and the default 99 at the end of the game. With `actions` it writes the seat's
 * action decisions instead: the default's pick and up to `actions - 1` other candidates. With `rollout`
 * "default", everyone plays the default in the playouts, and with "self", everyone but the seat.
 * With `sample` "top", the action candidates are the default's pick and the action model's top others.
 */
export function shard(players: number, deals: number, out: string, play: string, actions: number, chapters: number, rollout: string, by: string, seed: number, n: number) {
  const rng = mulberry32(seed);
  const court = Number(process.env.COURT ?? 0);
  const worth = process.env.WORTH === "1";
  const player = play === "hard" ? hard : play ? learned(flatten(JSON.parse(readFileSync(play, "utf8")))) : defaultPolicy;
  const file = `${out}/${players}p-${String(seed).padStart(3, "0")}.jsonl`;
  writeFileSync(file, "");
  let decisions = 0;
  for (let i = 0; i < n; i++) {
    const seat = i % players;
    const g = new Game({ players, rng, policies: player });
    const lines: string[] = [];
    try {
      for (let d = g.decision(); d; d = g.decision()) {
        const pick = defaultPolicy.choose(g, d);
        const choice = player === defaultPolicy ? pick : player.choose(g, d);
        let which = d.seat !== seat ? [] : actions ? (isAction(d) ? (by === "top" ? top(g, d, pick, actions) : sample(candidates(g, d, pick), pick, actions, rng)) : []) : isCards(d) ? d.options.map((_, i) => i) : [];
        // COURT=n writes only decisions with an influence or secure option, all of them, played out n chapters further
        if (court && which.length) {
          const isCourt = (i: number) => d.options[i].kind === "influence" || d.options[i].kind === "secure";
          const all = candidates(g, d, pick);
          const courts = all.filter((i) => i !== pick && isCourt(i));
          which = all.some(isCourt) ? [pick, ...courts, ...which.filter((i) => i !== pick && !courts.includes(i))].slice(0, Math.max(actions, courts.length + 1)) : [];
        }
        if (which.length > 1) {
          const base = Math.floor(rng() * 2 ** 31);
          const values = which.map((i) => {
            const option = d.options[i];
            let total = 0;
            for (let j = 0; j < deals; j++) {
              const c = redeal(g, seat, base + j);
              if (rollout === "default") c.policies = c.policies.map(() => defaultPolicy);
              if (rollout === "self") c.policies = c.policies.map((p, s) => (s === seat ? p : defaultPolicy));
              try {
                c.decision();
                c.apply(option);
                for (let e = c.decision(); e && c.chapter <= g.chapter + chapters + court; e = c.decision()) c.apply(e.options[c.policies[e.seat].choose(c, e)]);
              } catch {
                total -= 30;
                continue;
              }
              total += (worth ? worthMargin(c, seat) : c.players[seat].power - Math.max(...c.players.map((q) => (q.seat === seat ? -Infinity : q.power)))) + (c.winner === seat ? 10 : 0);
            }
            return total / deals;
          });
          const mean = values.reduce((x, v) => x + v, 0) / values.length;
          lines.push(
            JSON.stringify({
              game: i,
              x: (actions ? actionRows(g, d, pick, which, Number(process.env.V ?? 1)) : rows(g, d, pick, Number(process.env.V ?? 1))).map((r) => Array.from(r)),
              y: values.map((v) => +(v - mean).toFixed(3)),
            }),
          );
        }
        g.apply(d.options[choice]);
      }
    } catch {
      continue;
    }
    if (lines.length) appendFileSync(file, lines.join("\n") + "\n");
    decisions += lines.length;
  }
  return decisions;
}

/** `pick` and the action model's top `k - 1` others of `candidates`, the options search races. */
function top(g: Game, d: Decision, pick: number, k: number) {
  const which = candidates(g, d, pick);
  const xs = actionRows(g, d, pick, which);
  const scores = scoreFast(actionForest, xs, xs[0].length - ACTION);
  const rest = which.map((i, j) => [i, scores[j]] as const).filter(([i]) => i !== pick);
  return [
    pick,
    ...rest
      .sort((a, b) => b[1] - a[1])
      .slice(0, k - 1)
      .map(([i]) => i),
  ];
}

/** `pick` and up to `k - 1` others of `which`, at random. */
function sample(which: number[], pick: number, k: number, rng: () => number) {
  return [
    pick,
    ...shuffle(
      which.filter((i) => i !== pick),
      rng,
    ).slice(0, k - 1),
  ];
}

if (import.meta.main) {
  const { values: args } = parseArgs({
    options: {
      n: { type: "string", default: "2000" },
      players: { type: "string", default: "2,3,4" },
      deals: { type: "string", default: "16" },
      out: { type: "string", default: "dataset/data" },
      play: { type: "string", default: "" },
      actions: { type: "string", default: "0" },
      chapters: { type: "string", default: "99" },
      rollout: { type: "string", default: "" },
      sample: { type: "string", default: "" },
    },
  });
  mkdirSync(args.out, { recursive: true });
  for (const players of args.players.split(",").map(Number)) {
    const start = performance.now();
    const decisions = await parallel<number>(import.meta.url, "shard", [players, Number(args.deals), args.out, args.play, Number(args.actions), Number(args.chapters), args.rollout, args.sample], Number(args.n));
    console.log(`${players} players: ${decisions} decisions from ${args.n} games in ${((performance.now() - start) / 1000).toFixed(0)}s`);
  }
}
