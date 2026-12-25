import assert from "node:assert/strict";
import { test } from "node:test";
import { ENGINES } from "../engines/index.ts";
import { load, save } from "./board.ts";
import { begin } from "./frozen.ts";
import { mulberry32 } from "./game.ts";
import { knows, pastOf, rerun } from "./past.ts";
import { replay, type Setup, undoTo } from "./replay.ts";
import { ENGINE, extend, FIRST, stretchesOf } from "./stretches.ts";

const setups: [string, Setup][] = [
  ["base", { players: 3, seed: 5, bots: [] }],
  ["leaders", { players: 4, seed: 6, bots: [], leaders: true, fixed: true }],
  ["campaign", { players: 3, seed: 7, bots: [], campaign: true }],
];

for (const [name, setup] of setups)
  test(`a ${name} game begun on the first engine plays on with this one`, async () => {
    // the first engine's picks, one at a time as its server made them
    const { play } = await ENGINES[FIRST]();
    const pick = mulberry32(setup.seed);
    const log: number[] = [];
    const seen: string[] = [];
    while (log.length < 120) {
      const { decision } = play(setup, log);
      log.push(Math.floor(pick() * decision!.options.length));
    }
    play(setup, log, undefined, (_, d, c) => seen.push(`${d.seat} ${JSON.stringify(c)}`));

    const old = stretchesOf({ picks: log });
    const past = (await pastOf(setup, log, old))!;
    assert.equal(past.start.n, 120);
    const over = rerun(setup, log, past);
    assert.equal(over.n, 120);
    assert.ok(over.decision);
    assert.deepEqual(undoTo(over, over.decision.seat, []), [], "a pick from the earlier engine can't be taken back");

    // this engine's picks go in a stretch of their own
    const more = [...log];
    for (let i = 0; i < 40; i++) more.push(Math.floor(pick() * rerun(setup, more, past).decision!.options.length));
    const stretches = extend(old, 120);
    assert.deepEqual(stretches, [
      { engine: FIRST, from: 0 },
      { engine: ENGINE, from: 120 },
    ]);
    assert.equal(extend(stretches, 121), stretches);
    const later = (await pastOf(setup, more, stretches))!;
    assert.deepEqual(later.start, past.start);
    const told: string[] = [];
    const end = rerun(setup, more, later, (g, d, c) => {
      assert.ok(g instanceof over.game.constructor, "a page can draw every board");
      told.push(`${d.seat} ${JSON.stringify(c)}`);
    });
    assert.equal(end.n, 160);
    assert.deepEqual(told.slice(0, 120), seen);
    assert.equal(save(end.game), save(rerun(setup, more, past).game));

    // and any earlier board still shows
    for (const n of [0, 1, 60, 119]) {
      const { board } = play(setup, more.slice(0, n)).leave();
      assert.equal(save(rerun(setup, more.slice(0, n), later).game), save(load(begin(setup, mulberry32(0)), board)));
    }
  });

test("a game this engine plays whole has no past", async () => {
  const setup = setups[0][1];
  assert.equal(await pastOf(setup, [], []), undefined);
  assert.equal(await pastOf(setup, [0], [{ engine: ENGINE, from: 0 }]), undefined);
  assert.equal(save(rerun(setup, [0]).game), save(replay(setup, [0]).game));
});

test("a page knows when a game needs an engine it doesn't have", () => {
  assert.ok(knows([{ engine: FIRST, from: 0 }]));
  assert.ok(!knows([{ engine: "later", from: 0 }]));
});
