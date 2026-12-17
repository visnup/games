import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Card } from "../cards.ts";
import type { Choice } from "../game.ts";
import { blank, card, fleet, s } from "../test.ts";

/** Seat 1 is to follow seat 0's lead card, holding `hand`. */
function follow(players: number, lead: Card, hand: Card[]) {
  const g = blank(players);
  fleet(g);
  // Give seat 1 a starport and ships so every suit has a legal action and the turn doesn't end on its own.
  g.buildings[s("1.1")][0] = { owner: 1, kind: "starport", damaged: false };
  g.fresh[s("1.1")][1] = 2;
  g.initiative = 0;
  g.lead = lead;
  g.leadNumber = lead.number;
  g.played = [{ seat: 0, card: lead, up: true }];
  g.players[1].hand = hand;
  g.stack = [{ t: "follow", seat: 1 }];
  return g;
}
const plays = (options: Choice[]) => options.filter((c): c is Extract<Choice, { kind: "play" }> => c.kind === "play");
const has = (options: Choice[], c: Choice) => options.some((o) => isDeepStrictEqual(o, c));

test("5.2.2.1 Surpass: only a card of the lead suit with a higher number may surpass", () => {
  const lead = card("aggression", 4);
  const low = card("aggression", 3);
  const high = card("aggression", 5);
  const other = card("construction", 6);
  const g = follow(3, lead, [low, high, other]);
  const options = g.decision()!.options;
  // "Play an action card face up of the lead card's suit. Its card number must be higher than the lead card."
  assert.ok(has(options, { kind: "play", card: high, mode: "surpass" }));
  assert.ok(!has(options, { kind: "play", card: low, mode: "surpass" }), "a lower number can't surpass");
  assert.ok(!has(options, { kind: "play", card: other, mode: "surpass" }), "another suit can't surpass");
});

test("5.2.2.2 Copy: any card may be played face down to copy, whatever its suit or number", () => {
  const lead = card("aggression", 4);
  const hand = [card("aggression", 2), card("aggression", 6), card("construction", 3), card("mobilization", 5)];
  const g = follow(3, lead, hand);
  const options = g.decision()!.options;
  // "Play any action card face down."
  for (const c of hand) assert.ok(has(options, { kind: "play", card: c, mode: "copy" }), `copy with ${c.suit} ${c.number}`);
});

test("5.2.2.3 Pivot: only a card not of the lead suit may pivot, with any number", () => {
  const lead = card("aggression", 4);
  const same = card("aggression", 6);
  const lowOther = card("construction", 2);
  const highOther = card("mobilization", 6);
  const g = follow(3, lead, [same, lowOther, highOther]);
  const options = g.decision()!.options;
  // "Play an action card face up that is not of the lead card's suit. It can have any card number."
  assert.ok(has(options, { kind: "play", card: lowOther, mode: "pivot" }));
  assert.ok(has(options, { kind: "play", card: highOther, mode: "pivot" }));
  assert.ok(!has(options, { kind: "play", card: same, mode: "pivot" }), "the lead suit can't pivot");
  assert.ok(plays(options).every((c) => c.mode !== "pivot" || c.card.suit !== "aggression"));
});

test("5.2.2.2 Copy: you take only one action, of the lead card", () => {
  const lead = card("aggression", 4);
  const copier = card("mobilization", 5);
  const g = follow(3, lead, [copier, card("construction", 2)]);
  g.decision();
  g.apply({ kind: "play", card: copier, mode: "copy" });
  const d = g.decision();
  if (d?.options.some((c) => c.kind === "seize")) g.apply({ kind: "seize", card: null });
  g.decision();
  // "You may take only one action of the lead card."
  assert.equal(g.turn!.mode, "copy");
  assert.equal(g.turn!.suit, "aggression");
  assert.equal(g.turn!.pips, 1);
});

test("5.2.2.3 Pivot: you take only one action, on your card", () => {
  const lead = card("aggression", 4);
  const pivoter = card("construction", 5);
  const g = follow(3, lead, [pivoter, card("construction", 2)]);
  g.decision();
  g.apply({ kind: "play", card: pivoter, mode: "pivot" });
  const d = g.decision();
  if (d?.options.some((c) => c.kind === "seize")) g.apply({ kind: "seize", card: null });
  g.decision();
  // "You may take only one action on your card."
  assert.equal(g.turn!.mode, "pivot");
  assert.equal(g.turn!.suit, "construction");
  assert.equal(g.turn!.pips, 1);
});

test("5.2.3 Seize: you may seize by playing an extra card, or decline", () => {
  const lead = card("aggression", 4);
  const played = card("mobilization", 3);
  const extra = card("construction", 2);
  const g = follow(3, lead, [played, extra, card("administration", 5)]);
  g.decision();
  g.apply({ kind: "play", card: played, mode: "pivot" });
  const options = g.decision()!.options;
  // "You may choose to play an extra action card."
  assert.ok(has(options, { kind: "seize", card: null }), "declining is offered");
  assert.ok(has(options, { kind: "seize", card: extra }), "an extra card seizes");
  g.apply({ kind: "seize", card: extra });
  g.decision();
  assert.equal(g.seized, 1);
  assert.ok(!g.players[1].hand.includes(extra), "the extra card leaves the hand");
});

test("5.2.3.1 Seize the Initiative: once seized, nobody can seize again this round", () => {
  const lead = card("aggression", 4);
  const played = card("mobilization", 3);
  const g = follow(3, lead, [played, card("construction", 2), card("administration", 5)]);
  g.seized = 2;
  g.decision();
  g.apply({ kind: "play", card: played, mode: "pivot" });
  // "For the rest of this round, players cannot seize the initiative."
  const options = g.decision()?.options ?? [];
  assert.ok(!options.some((c) => c.kind === "seize" && c.card !== null));
  assert.equal(g.seized, 2);
});

test("5.2.3 Seize: surpassing with a 7 seizes the initiative, without an extra card", () => {
  const lead = card("aggression", 4);
  const seven = card("aggression", 7);
  const g = follow(4, lead, [seven, card("construction", 2)]);
  g.decision();
  g.apply({ kind: "play", card: seven, mode: "surpass" });
  // "You Surpass with a '7' action card." (FAQ: seizing is mandatory)
  const options = g.decision()?.options ?? [];
  assert.ok(!has(options, { kind: "seize", card: null }), "seizing with a 7 can't be declined");
  assert.equal(g.seized, 1);
  assert.equal(g.players[1].hand.length, 1, "no extra card is played");
});
