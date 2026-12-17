import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, court, fleet, ids, turn } from "../test.ts";
import type { Game } from "../game.ts";

const row = ["BC05", "BC04", "BC10", "BC11"];

function setup(agents: number[][]) {
  const g: Game = blank(3);
  fleet(g);
  g.courtDeck = g.courtDeck.filter((c) => !row.includes(c.id));
  g.court = row.map((id, i) => ({ card: court(id), agents: agents[i] }));
  turn(g, 0, "aggression", 3);
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

const secures = (g: Game) =>
  g
    .actions(0, ["secure"])
    .filter((c) => c.kind === "secure")
    .map((c) => (c as { card: number }).card)
    .sort();

test("7.6 Secure: only a card where you have more Loyal agents than each Rival can be secured", () => {
  // "if you have more Loyal agents on it than each Rival"
  const g = setup([
    [2, 1, 0], // more than each: legal
    [1, 1, 0], // tie with a Rival: not legal
    [0, 0, 0], // no agents: not legal
    [2, 1, 2], // a Rival has as many: not legal
  ]);
  assert.deepEqual(secures(g), [0]);
});

test("7.6 Secure: more than each of two Rivals is legal, and with no legal card there is no Secure", () => {
  // "more Loyal agents on it than each Rival" / FAQ: can't secure without a legal target
  const g = setup([
    [3, 2, 2],
    [1, 2, 0],
    [0, 0, 1],
    [1, 1, 1],
  ]);
  assert.deepEqual(secures(g), [0]);
  const h = setup([
    [1, 1, 0],
    [1, 2, 0],
    [0, 0, 0],
    [1, 1, 1],
  ]);
  assert.deepEqual(secures(h), []);
});

test("7.6 Secure: all Loyal agents return to your supply and all Rival agents are captured", () => {
  // "Return all Loyal agents on it to your supply, and capture all Rival agents"
  const g = setup([
    [3, 2, 1],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]);
  g.players[0].agents = 7;
  g.act(0, { kind: "secure", card: 0 });
  g.decision();
  assert.deepEqual(
    [g.players[0].agents, g.players[0].captives[1], g.players[0].captives[2], g.players[0].captives[0]],
    [10, 2, 1, 0],
  );
  assert.deepEqual(ids(g.players[0]), ["BC05"]);
});

test("7.6 Secure: the card drawn from the Court deck refills the same spot", () => {
  // "Draw a card from the Court deck and place it face up in the Court in the same spot"
  const g = setup([
    [0, 0, 0],
    [0, 0, 0],
    [2, 1, 0],
    [0, 1, 0],
  ]);
  const top = g.courtDeck[0];
  g.act(0, { kind: "secure", card: 2 });
  g.decision();
  assert.deepEqual(
    g.court.map((c) => c.card.id).slice(0, 2),
    ["BC05", "BC04"],
  );
  assert.equal(g.court[2].card.id, top.id);
  assert.equal(g.court[3].card.id, "BC11");
  assert.deepEqual(g.court[2].agents, [0, 0, 0]);
  assert.deepEqual(g.court[3].agents, [0, 1, 0]);
});
