import assert from "node:assert/strict";
import test from "node:test";
import { blank, card, fleet } from "../test.ts";

test("5.4.1 Discard Cards: every played card, face up or face down, goes to the action discard pile", () => {
  const g = blank();
  fleet(g);
  const lead = card("aggression", 3);
  const copy = card("construction", 2);
  const pivot = card("mobilization", 5);
  g.initiative = 0;
  g.lead = lead;
  g.played = [
    { seat: 0, card: lead, up: true },
    { seat: 1, card: copy, up: false },
    { seat: 2, card: pivot, up: true },
  ];
  g.players[0].hand = [card("administration", 4)];
  g.endRound();
  // "Discard all played action cards ... into the action discard pile"
  assert.ok([lead, copy, pivot].every((c) => g.discard.includes(c)));
});

test("5.4.2 End of Round: one player with any card left is enough to start the next round", () => {
  const g = blank();
  fleet(g);
  const lead = card("aggression", 3);
  g.initiative = 0;
  g.lead = lead;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players[0].hand = [card("administration", 4)];
  g.players[1].hand = [];
  g.players[2].hand = [];
  g.endRound();
  const d = g.decision();
  // "If any players have any action cards left in their hand, start the next round"
  assert.equal(g.chapter, 1);
  assert.ok(d !== null && d.seat === 0 && d.options.some((c) => c.kind === "lead"));
});

test("5.4.2 End of Round: with no cards left in any hand the chapter ends", () => {
  const g = blank();
  fleet(g);
  const lead = card("aggression", 3);
  g.initiative = 0;
  g.lead = lead;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players.forEach((p) => (p.hand = []));
  g.endRound();
  g.decision();
  // "Otherwise, end the chapter"
  assert.equal(g.chapter, 2);
});
