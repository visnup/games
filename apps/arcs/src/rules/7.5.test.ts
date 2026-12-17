import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { blank, fleet, kinds, turn } from "../test.ts";

test("7.5.1 Influence: any card in the Court is offered, even ones holding agents already", () => {
  const g = blank();
  fleet(g);
  g.court[0].agents = [1, 0, 0];
  g.court[1].agents = [0, 2, 1];
  turn(g, 0, "mobilization", 1);
  const options = kinds(g, 0, "influence");
  // "Place 1 agent on any card in the Court"
  for (let card = 0; card < g.court.length; card++) {
    assert.ok(
      options.some((c) => isDeepStrictEqual(c, { kind: "influence", card } as Choice)),
      `card ${card}`,
    );
  }
});

test("7.5.1 Influence: places exactly 1 agent on the chosen card and no other", () => {
  const g = blank();
  fleet(g);
  g.court.forEach((c) => (c.agents = [0, 0, 0]));
  turn(g, 0, "mobilization", 1);
  g.act(0, { kind: "influence", card: 1 });
  // "Place 1 agent on any card in the Court"
  assert.deepEqual(
    g.court.map((c) => c.agents[0]),
    g.court.map((_, i) => (i === 1 ? 1 : 0)),
  );
  assert.equal(g.players[0].agents, 9);
});
