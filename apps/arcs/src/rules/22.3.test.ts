import assert from "node:assert/strict";
import { test } from "node:test";
import { AGENT } from "../game.ts";
import { blank, s } from "../test.ts";

test("22.3.1 placeholder: with no agent in supply, Outrage covers its slot with a placeholder", () => {
  const g = blank();
  g.players[0].agents = 0;
  g.outrage(0, "material", null);
  // "if you need an agent to place on an Outrage slot but none are in your supply, use a placeholder piece"
  assert.deepEqual([g.players[0].outrage, g.players[0].owed], [["material"], 1]);
});

test("22.3.1 placeholder: the placeholder becomes an agent once one enters the supply", () => {
  const g = blank();
  g.players[0].agents = 0;
  g.outrage(0, "material", null);
  g.restore(0, AGENT, 1);
  g.settle();
  // "use a placeholder piece until an agent enters your supply, then place the agent"
  assert.deepEqual([g.players[0].owed, g.players[0].agents, g.players[0].outrage], [0, 0, ["material"]]);
});

test("22.3.1 placeholder: with an agent in supply, Outrage places that agent and no placeholder", () => {
  const g = blank();
  g.outrage(0, "fuel", null);
  // the placeholder applies only when "none are in your supply"
  assert.deepEqual([g.players[0].owed, g.players[0].agents], [0, 9]);
});

test("22.3.2 and 22.3.4 place: ships are placed fresh Loyal, and as many as possible when the supply is short", () => {
  const g = blank();
  const x = s("1.1");
  g.players[0].ships = 2;
  g.place(0, x, 3);
  // "If you must place or return more pieces than possible, do the maximum possible" and placed pieces are "fresh Loyal pieces by default"
  assert.deepEqual([g.fresh[x][0], g.damaged[x][0], g.players[0].ships], [2, 0, 0]);
});
