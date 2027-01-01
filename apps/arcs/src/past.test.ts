import assert from "node:assert/strict";
import { test } from "node:test";
import { ENGINES } from "../engines/index.ts";
import { save } from "./board.ts";
import { play } from "./frozen.ts";
import { mulberry32 } from "./game.ts";
import { knows, pastOf, rerun, slowly } from "./past.ts";
import { replay, type Setup, undoTo } from "./replay.ts";
import { ENGINE, extend, FIRST, type Start, stretchesOf } from "./stretches.ts";

const setups: [string, Setup][] = [
  ["base", { players: 3, seed: 5, bots: [] }],
  ["leaders", { players: 4, seed: 6, bots: [], leaders: true, fixed: true }],
  ["campaign", { players: 3, seed: 7, bots: [], campaign: true }],
];

const before = Object.keys(ENGINES).filter((id) => id !== ENGINE);
for (const [name, setup, id] of setups.flatMap(([name, setup]) => [...new Set([FIRST, before.at(-1)!])].map((id) => [name, setup, id] as const)))
  test(`a ${name} game begun on engine ${id} plays on with this one`, async () => {
    // that engine's picks, one at a time as its server made them
    const { play } = await ENGINES[id]();
    const pick = mulberry32(setup.seed);
    const log: number[] = [];
    const seen: string[] = [];
    while (log.length < 120) {
      const { decision } = play(setup, log);
      log.push(Math.floor(pick() * decision!.options.length));
    }
    play(setup, log, undefined, (_, d, c) => seen.push(`${d.seat} ${JSON.stringify(c)}`));

    const old = stretchesOf({ picks: log, engines: [{ engine: id, from: 0 }] });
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
      { engine: id, from: 0 },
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
      // a card shows its errata's words from the engine that adds them
      const read = (board: string) => JSON.parse(board, (k, v) => (k === "text" ? undefined : v));
      const now = read(save(rerun(setup, more.slice(0, n), later).game));
      const then = read(play(setup, more.slice(0, n)).leave().board);
      for (const added of [
        "kit",
        "laughs",
        "vaults",
        "truce",
        "trove",
        "politics",
        "dropouts",
        "shown",
        "feature",
        "halls",
        "spies",
        "infiltrated",
        "jammed",
        "returned",
        "duty",
        "callings",
        "crier",
        "mind",
        "forged",
        "marked",
        "ball",
        "zeroed",
        "passers",
        "partners",
        "spotlights",
        "glimpsed",
        "agreed",
        "regime",
        "turned",
        "cadres",
        "reserved",
        "discontent",
        "tapping",
        "sympathy",
        "pledges",
        "cells",
        "founder",
      ])
        if (!(added in then.o)) delete now.o[added]; // since 2026-12-26
      // changed on 2026-12-28
      delete then.o.vaulted;
      if (typeof then.o.fawned === "boolean") (delete now.o.fawned, delete then.o.fawned);
      assert.deepEqual(now, then);
    }
  });

test("a Campaign Kit One game handed over midway plays the same", () => {
  const setup: Setup = { players: 4, seed: 8, bots: [], campaign: true, kit: true };
  const pick = mulberry32(setup.seed);
  const log: number[] = [];
  for (let i = 0; i < 400; i++) log.push(Math.floor(pick() * replay(setup, log).decision!.options.length));
  // a handover asks for the decision again, which the stall counter counts
  const board = (from?: Start) => ({ ...JSON.parse(save(replay(setup, log, {}, undefined, from).game)).o, steps: 0 });
  assert.equal(board().kit, true);
  for (const n of [1, 100, 250, 399]) assert.deepEqual(board({ ...play(setup, log.slice(0, n)).leave(), n }), board());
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

test("slowly plays the same game, with the boards from before its last pick to the end", () => {
  const setup: Setup = { players: 3, seed: 7, bots: [], campaign: true };
  const pick = mulberry32(7);
  const log: number[] = [];
  let most = 0;
  while (log.length < 200) {
    const was = rerun(setup, log);
    log.push(Math.floor(pick() * was.decision!.options.length));
    const { game, decision, boards } = slowly(setup, log);
    const now = rerun(setup, log);
    assert.equal(save(boards[0]), save(was.game.clone()));
    assert.equal(boards.at(-1), game);
    assert.equal(save(game), save(now.game));
    assert.deepEqual(decision, now.decision);
    assert.ok(boards.every((b) => !b.log));
    most = Math.max(most, boards.length);
  }
  assert.ok(most > 3);
});
