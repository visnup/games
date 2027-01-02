/**
 * Plays campaigns, or base games with `--base`, on mixed picks and checks the engine at every step:
 * - every piece, card, resource and Favor is somewhere (`src/test.ts`)
 * - nobody loses a copy of a resource and keeps one that's cheaper to raid, unless a pick could say which
 * and at a sample of steps:
 * - asking for the decision twice changes nothing
 * - a clone doesn't change with the original, and plays the same pick to the same board
 * - a board saved and loaded, as between two engines, does too
 * - a board handed over plays the rest of the game the same, pick for pick
 * - a redeal of what's hidden keeps the seat's options
 * - every option, and note on what a card blocks, reads as words. So do the log's lines, at a bigger sample
 * - a Prelude action the board offers does more than discarding its card
 * Each pick is Medium's outside a trade, any option, or the kind of option taken least so far, in shares that vary by
 * seed. Some seeds finish objectives, to reach what a kept Fate brings.
 * Prints each failure once, with its count and the seeds that show it. `--seed 12` replays one game.
 * `NODE_V8_COVERAGE=<dir>` records what the games reached.
 * `node scripts/fuzz.ts --n 2000`
 */
import { parseArgs } from "node:util";
import { parallel } from "kit/parallel.ts";
import { blocked, surplus, why } from "../src/blocks.ts";
import { load, save } from "../src/board.ts";
import { Campaign, LIGHTS } from "../src/campaign.ts";
import { asks, describe, ended, faceDown, row, say } from "../src/describe.ts";
import { fated } from "../src/fated.ts";
import { type Choice, type Decision, Game, mulberry32, RAID } from "../src/game.ts";
import { begin } from "../src/frozen.ts";
import { defaultPolicy } from "../src/players.ts";
import type { Setup } from "../src/replay.ts";
import { redeal } from "../src/search.ts";
import { campaignCensus, census } from "../src/test.ts";

type Slots = Game["players"][number]["slots"];
type Failure = { n: number; examples: string[] };
type Result = { games: number; steps: number; checks: number; failures: Record<string, Failure>; kinds: Record<string, number>; tasks: Record<string, number> };

const medium = fated();
const WHO = ["Red", "Teal", "Gold", "White", "Purple", "the Blight", "the Free States"];
const who = (s: number) => WHO[s < 0 ? ~s : s];
const CODE = /undefined|NaN|\[object|\b(BC|CC|AID|FAITH)\d|\bF\d{3}|^\d |\b\d's/;

/** A board as text, its keys in order and nothing shared, so that two equal boards read the same. */
const flat = (g: Game) =>
  JSON.stringify(g, (k, v) =>
    k === "rng" || k === "log" || k === "steps" || k === "policies" ? undefined : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
/** A pile of pieces with fewer than none in it. */
function owes(g: Game) {
  const low = (x: unknown): boolean => (typeof x === "number" ? x < 0 : Array.isArray(x) && x.some(low));
  for (const p of g.players) for (const k of ["ships", "agents", "cities", "starports", "captives", "trophies"] as const) if (low(p[k])) return `${k} of ${p.seat}`;
  if (low(g.court.map((c) => c.agents))) return "agents in the Court";
  const piles = ["fresh", "damaged", "imperial", "blight", "freeCities", "freeStarports", "favors", "hosts", "spoils", "wrecks", "levy", "scarred", "well", "arsenal", "sympathy", "objective"];
  return piles.find((k) => low((g as unknown as Record<string, unknown>)[k]));
}
/** Whether the pick `c` for `task`, or another one like it, says which copy of a resource goes. */
const names = (task: unknown, options: Choice[], c: Choice) => c.kind === "arrange" || /"(slots?|what)":/.test(JSON.stringify([task, options.filter((o) => o.kind === c.kind)]));
/** Whether a resource in one of the `open` slots went from `was`, while `now` keeps a copy that's cheaper to raid. Ancient Holdings' slot can go with its card. */
const copied = (was: Slots, now: Slots, open: number) =>
  was.some(
    (r, i) => r && (i < open || (i > 5 && i < now.length)) && now[i] !== r && now.filter((x) => x === r).length < was.filter((x) => x === r).length && was.some((x, k) => x === r && now[k] === r && RAID[k] < RAID[i]),
  );
/** The first field where two boards differ. */
function differs(a: string, b: string) {
  const [x, y] = [JSON.parse(a), JSON.parse(b)];
  const k = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
  return k.join(" ");
}

export function setupOf(seed: number, base: boolean): Setup {
  const r = mulberry32(seed * 7 + 1);
  const chance = (p: number) => r() < p;
  if (!base) {
    const kit = chance(0.5);
    const players = 2 + Math.floor(r() * 3);
    return { players, seed, bots: Array(players).fill("default"), campaign: true, kit, halls: kit && chance(0.6), split: chance(0.3) };
  }
  const players = 2 + Math.floor(r() * 4);
  const leaders = chance(0.7);
  const plain = { players, seed, bots: Array(players).fill("default"), leaders, lores: 1 + Math.floor(r() * 3), split: chance(0.3) };
  // half with the expansions people can turn on, whose pieces the census doesn't count
  if (chance(0.5)) return plain;
  return { ...plain, vaults: chance(0.6), artifacts: leaders && chance(0.6), ...(chance(0.6) && { politics: "random" }), ...(chance(0.5) && { feature: "random" }) };
}

export function fuzz(base: boolean, only: number, from: number, chunk: number, n: number): Result {
  const out: Result = { games: 0, steps: 0, checks: 0, failures: {}, kinds: {}, tasks: {} };
  for (let i = 0; i < n; i++) {
    const seed = only || from + chunk + i * 256;
    const setup = setupOf(seed, base);
    const own = mulberry32(seed * 13 + 5);
    const [skill, novel] = [own() < 0.8 ? 0 : [0.5, 0.9, 0.97][Math.floor(own() * 3)], own() * 0.6];
    const finishing = own() < 0.5;
    const dice = mulberry32(seed);
    let tape: number[] = [];
    const g = begin(setup, () => (tape.push(dice()), tape.at(-1)!));
    const extra = setup.vaults || setup.artifacts || setup.politics || setup.feature;
    const count: (g: Game) => void = extra ? () => {} : base ? census : (g) => campaignCensus(g as Campaign);
    let [step, stage, last, talked] = [0, "", "", 0];
    let before: string[] = [];
    // by kind, in this game alone, so that `--seed` replays it
    const taken: Record<string, number> = {};
    // everyone's slots before a pick that didn't say which copy goes
    let slots: Slots[] | null = null;
    // a copy another engine took over, playing along
    let twin: Game | undefined;
    const log = (line: string) => {
      const s = say(line, who);
      if (s !== null && CODE.test(s)) note(`log: ${s.replace(/\d+/g, "#")}`);
    };
    const trail: string[] = [];
    let [previous, shown] = ["{}", 0];
    const changes = () => {
      const [a, b] = [JSON.parse(previous), JSON.parse(flat(g))];
      for (const k of differs(previous, flat(g)).split(" ")) console.log(`${k}:\n  ${JSON.stringify(a[k])}\n  ${JSON.stringify(b[k])}`);
    };
    const note = (what: string) => {
      if (only && !shown++) changes();
      if (only) console.log(`${trail.slice(-12).join("\n")}\nseed ${seed} step ${step}: ${what}\n`);
      const f = (out.failures[what.replace(/\s+/g, " ").slice(0, 300)] ??= { n: 0, examples: [] });
      if (f.n++ < 3) f.examples.push(`seed ${seed} step ${step} after ${last}`);
    };
    const check = (name: string, run: () => string | void) => {
      stage = name;
      const wrong = run();
      if (wrong) note(`${name}: ${wrong}`);
      stage = "play";
    };
    try {
      stage = "play";
      for (let d = g.decision(); d; d = g.decision(), step++) {
        if (step > 30_000) throw new Error("never ends");
        const task = g.stack.at(-1)!.t;
        out.tasks[task] = (out.tasks[task] ?? 0) + 1;
        if (!d.options.length) throw new Error(`no options for ${task}`);
        check("census", () => count(g));
        check("a pile below 0", () => owes(g));
        for (const [seat, was] of slots?.entries() ?? []) {
          // they may rearrange, or a thief isn't done
          if (g.stack.some((t) => t.t === "rob" || ((t.t === "arrange" || t.t === "overflow") && t.seat === seat))) continue;
          if (copied(was, g.players[seat].slots, g.open(g.players[seat]))) note(`takes a copy of a resource without asking which: ${last.split(" ")[0]} ${/"kind":"(\w+)"/.exec(last)?.[1]}`);
        }
        for (const p of g.players) if (!Number.isInteger(p.power)) note(`Power is ${p.power}`);
        if (!base && finishing && own() < 0.01) {
          const seat = Math.floor(own() * g.n);
          for (const x of [g, twin]) if (x) (x as Campaign).objective[seat] = 0;
        }

        let pick = Math.floor(own() * d.options.length);
        // Medium plays ahead to weigh a trade, which took most of a campaign's time
        if (own() < skill && task !== "talks" && task !== "answer") pick = (base ? defaultPolicy : medium).choose(Object.assign(g.clone(), { rng: mulberry32(seed + step), log: undefined }), d);
        else if (own() < novel) {
          let least = Infinity;
          for (const [k, c] of d.options.entries()) {
            const seen = (taken[c.kind] ?? 0) + own();
            if (seen < least) [least, pick] = [seen, k];
          }
        }
        // people can trade without end in a Summit, so random picks would
        talked = task === "talks" || task === "ask" ? talked + 1 : task === "act" ? 0 : talked;
        if (talked > 50)
          pick = Math.max(
            0,
            d.options.findIndex((c) => c.kind === "stop"),
          );
        const choice: Choice = d.options[pick];
        out.kinds[choice.kind] = (out.kinds[choice.kind] ?? 0) + 1;
        taken[choice.kind] = (taken[choice.kind] ?? 0) + 1;
        // rare kinds get every check
        const sampled = own() < 0.02 || out.kinds[choice.kind] <= 2;
        let copies: [string, Game][] = [];
        if (sampled) {
          out.checks++;
          check("words", () => {
            for (const c of d.options) {
              const s = describe(g, d.seat, c, who);
              const seen = [s, faceDown(g, c, (d.seat + 1) % g.n, who) ?? "", ...(row(c, s) ?? []).map((x) => `: ${x}`)].find((x) => CODE.test(x) || /null|^Stop$/.test(x) || x === c.kind);
              if (seen !== undefined) return `${c.kind}: ${seen}`;
            }
            const prompt = asks(g, who) ?? "";
            if (CODE.test(prompt) || /null/.test(prompt)) return `the prompt for ${task}: ${prompt}`;
          });
          check("notes", () => {
            for (const { text } of [...blocked(g, d.seat, g.stack.at(-1)!), ...d.options.flatMap((c) => why(g, d.seat, c))])
              if (CODE.test(`Note: ${text.replace(/\{\d\}/g, "Red")}`) || /null|by \.|at \.| {2}/.test(text)) return text;
            for (const c of d.options) {
              // Lattice Spies seize for a player who has just surpassed, and a gain can go straight back out of full slots
              if (c.kind !== "prelude" || c.empty || c.card === "BC16" || surplus(g, d.seat, c) || !g.empty(g.players[d.seat])) continue;
              const drop = d.options.find((o) => o.kind === "prelude" && o.empty && o.card === c.card);
              if (!drop) continue;
              const [a, b] = [c, drop].map((o) => {
                const x = g.clone();
                x.rng = mulberry32(seed);
                x.apply(o);
                x.decision();
                return flat(x);
              });
              if (a === b) return `${c.card} is offered and does nothing`;
            }
          });
          const now = flat(g);
          check("asking twice", () => {
            const again = g.decision();
            if (JSON.stringify(again) !== JSON.stringify(d)) return `another decision for ${task}`;
            const then = flat(g);
            if (then !== now) return `changes ${differs(now, then)}`;
          });
          check("clone", () => {
            const c = g.clone();
            if (flat(c) !== now) return `differs in ${differs(now, flat(c))}`;
            copies.push(["clone", c]);
          });
          check("load", () => {
            const c = load(begin(setup, mulberry32(seed)), save(g));
            if (flat(c) !== now) return `differs in ${differs(now, flat(c))}`;
            copies.push(["load", c]);
          });
          check("redeal", () => {
            const c = Object.assign(redeal(g, d.seat, seed + step), { exact: g.exact });
            count(c);
            const e: Decision | null = c.decision();
            // a pick from the Court deck shows what a redeal hides
            const sorted = (d: Decision | null) => JSON.stringify(d?.options.map((c) => JSON.stringify(c)).sort());
            if (task === "search" || task === "propaganda" || sorted(e) === sorted(d)) return;
            const [mine, theirs] = [d, e].map((x) => new Set(x?.options.map((c) => JSON.stringify(c))));
            // RULINGS.md, The Young Light: the offer tells whether a facedown card is Faithful, and with nothing else to do the turn moves on
            if (d.options.every((c) => c.kind === "done" || LIGHTS.includes((c as { card?: unknown }).card as string))) return;
            const odd = [...mine.symmetricDifference(theirs)].map((c) => JSON.parse(c)).filter((c) => !LIGHTS.includes(c.card));
            if (odd.length) return `other options for ${task}: ${[...new Set(odd.map((c) => c.kind))].sort().join(" ")}`;
          });
          before = [now];
        }
        last = `${task} ${JSON.stringify(choice)}`.slice(0, 160);
        if (only) previous = flat(g);
        if (only) trail.push(`${step} ${d.seat} ${task}: ${describe(g, d.seat, choice, who)} ${JSON.stringify(choice)}`);
        tape = [];
        slots = names(g.stack.at(-1), d.options, choice) ? null : g.players.map((p) => p.slots.slice());
        // the log compares two boards at each automatic step
        g.log = own() < 0.1 || only || out.kinds[choice.kind] <= 5 ? log : undefined;
        g.apply(choice);
        if (twin) {
          const c = twin;
          check("handed over", () => {
            const e = c.decision();
            if (JSON.stringify(e) !== JSON.stringify(d)) return ((twin = undefined), `another decision for ${task}`);
            g.decision();
            let k = 0;
            c.rng = () => tape[k++] ?? 0;
            c.apply(e!.options[pick]);
            c.decision();
            if (own() < 0.01 && flat(c) !== flat(g)) return ((twin = undefined), `differs in ${differs(flat(g), flat(c))}`);
          });
        } else if (own() < 0.005) {
          g.decision();
          twin = load(begin(setup, mulberry32(seed)), save(g));
        }
        if (sampled) {
          // the original moved on, so a copy that shares something with it has changed
          for (const [name, c] of copies) check(`${name} shares`, () => (flat(c) !== before[0] ? differs(before[0], flat(c)) : undefined));
          const next = g.decision();
          const end = flat(g);
          for (const [name, c] of copies)
            check(`${name} plays on`, () => {
              let k = 0;
              c.log = undefined;
              c.rng = () => tape[k++];
              const e = c.decision()!;
              c.apply(e.options[pick]);
              const then = c.decision();
              if (JSON.stringify(then) !== JSON.stringify(next)) return `another decision after ${choice.kind}`;
              if (flat(c) !== end) return `${choice.kind} differs in ${differs(end, flat(c))}`;
              if (k !== tape.length) return `${choice.kind} draws ${k} dice for ${tape.length}`;
            });
          copies = [];
        }
      }
      const end = ended(g, who)?.join(" ") ?? "no words for the end";
      check("words", () => (CODE.test(end) || /null|^no words/.test(end) ? end : undefined));
      check("census", () => count(g));
      if (!g.over || g.winner === null) note("ends without a winner");
    } catch (e) {
      const m = e instanceof Error ? e : new Error(String(e));
      if (only) {
        console.log(m.stack);
        changes();
      }
      const at = /\((?:file:\/\/)?[^)]*\/(src\/[\w.-]+:\d+)|at (?:file:\/\/)?\S*\/(src\/[\w.-]+:\d+)/.exec((m.stack ?? "").replace(/.*src\/test\.ts.*\n/g, ""));
      note(`${stage}: ${m.message.replace(/\d+ !== \d+/g, "").replace(/ of \d/g, " of a player")} ${stage === "census" ? `after ${last.split(" ")[0]} ${/"kind":"(\w+)"/.exec(last)?.[1]}` : `at ${at?.[1] ?? at?.[2]}`}`);
    }
    out.steps += step;
    out.games++;
  }
  return out;
}

const merge = (a: Result, b: Result): Result => {
  for (const [k, f] of Object.entries(b.failures)) {
    const x = (a.failures[k] ??= { n: 0, examples: [] });
    x.n += f.n;
    x.examples = [...x.examples, ...f.examples].slice(0, 5);
  }
  for (const key of ["kinds", "tasks"] as const) for (const [k, x] of Object.entries(b[key])) a[key][k] = (a[key][k] ?? 0) + x;
  a.games += b.games;
  a.steps += b.steps;
  a.checks += b.checks;
  return a;
};

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { n: { type: "string", default: "2000" }, from: { type: "string", default: "0" }, seed: { type: "string" }, base: { type: "boolean", default: false } } });
  const start = performance.now();
  const r = args.seed ? fuzz(args.base, Number(args.seed), 0, 1, 1) : await parallel<Result>(import.meta.url, "fuzz", [args.base, 0, Number(args.from)], Number(args.n), merge);
  console.log(`${r.games} games, ${r.steps} steps, ${r.checks} of them checked in full, ${((performance.now() - start) / 1000).toFixed(0)} s\n`);
  for (const [what, f] of Object.entries(r.failures).sort(([, a], [, b]) => b.n - a.n)) console.log(`${f.n} × ${what}\n${f.examples.map((e) => `    ${e}`).join("\n")}`);
  const rare = (x: Record<string, number>) =>
    Object.entries(x)
      .sort(([, a], [, b]) => a - b)
      .slice(0, 25)
      .map(([k, n]) => `${k} ${n}`)
      .join(", ");
  console.log(`\nrarest picks: ${rare(r.kinds)}\nrarest decisions: ${rare(r.tasks)}`);
}
