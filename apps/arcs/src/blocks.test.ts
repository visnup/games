import assert from "node:assert/strict";
import { test } from "node:test";
import { asleep, blocked, BLOCKS, noRaid, surplus, unpaid, why } from "./blocks.ts";
import { COURT } from "./court.ts";
import type { Choice, Task } from "./game.ts";
import { LEADERS, LORE } from "./leaders.ts";
import { blank, card, city, fleet, give, leads, learns, prelude, s } from "./test.ts";

const x = s("1.1");
const texts = (notes: { text: string }[]) => notes.map((n) => n.text);
const raid: Task = { t: "raid", keys: 6 };

test("each block quotes its card", () => {
  const cards = [...COURT, ...LEADERS, ...LORE];
  for (const { id, quote } of BLOCKS) if (!/^\d/.test(id)) assert.ok(cards.find((c) => c.id === id)!.text.includes(quote), id);
});

test("a raid names what Sworn Guardians, Keeper's Trust and Keeper's Solidarity keep", () => {
  const g = blank(3);
  fleet(g);
  g.fresh[x][0] = 2;
  g.battle = { attacker: 0, defender: 1, system: x, roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 6 }, razed: [], fresh: true, assaults: 0, assault: null };
  g.players[0].slots[0] = "relic";
  g.players[1].slots = ["relic", "fuel", null, null, null, null];
  give(g, 1, "BC09");
  assert.deepEqual(blocked(g, 0, raid), []);
  learns(g, 1, "L21", "L22");
  assert.deepEqual(blocked(g, 0, raid), []);
  g.markers[0].box = "keeper";
  assert.deepEqual(texts(blocked(g, 0, raid)), ["{1}'s relic protected by Keeper's Trust.", "{1}'s Shipping Interest protected by Keeper's Solidarity."]);
  learns(g, 1);
  give(g, 1, "BC22");
  assert.deepEqual(texts(blocked(g, 0, raid)), ["{1}'s relic, fuel, and Shipping Interest protected by Sworn Guardians."]);
});

test("a roll whose keys steal nothing says so", () => {
  const g = blank(3);
  fleet(g);
  g.fresh[x][0] = 2;
  g.battle = { attacker: 0, defender: 1, system: x, roll: { self: 0, intercept: 0, hit: 0, building: 0, key: 1 }, razed: [], fresh: true, assaults: 0, assault: null };
  const line = (key: number) => `0 battles 1 at 1.1: {"hit":0,"key":${key}}`;
  g.players[1].slots = ["relic", null, null, null, null, null];
  assert.deepEqual(unpaid(g, line(3)), []);
  assert.deepEqual(unpaid(g, line(0)), []);
  assert.deepEqual(unpaid(g, line(1)), ["{1} has nothing that 1 key can steal"]);
  learns(g, 1, "L21");
  g.players[0].slots[0] = "relic";
  g.markers[0].box = "keeper";
  assert.deepEqual(unpaid(g, line(3)), ["{1}'s relic protected by Keeper's Trust"]);
});

test("a Cartel that Keeper's Trust stops is only a discard", () => {
  const g = blank(3);
  learns(g, 1, "L21");
  g.players[1].slots[0] = "material";
  give(g, 0, "BC03");
  prelude(g, 0);
  const use: Choice = { kind: "prelude", card: "BC03" };
  const drop: Choice = { ...use, empty: true };
  g.markers[0].box = "keeper";
  assert.equal(surplus(g, 0, use), false);
  g.players[0].slots[0] = "material";
  assert.equal(surplus(g, 0, use), true);
  assert.deepEqual(texts(why(g, 0, drop)), ["Material Cartel: {1}'s material protected by Keeper's Trust."]);
  g.players[1].slots[0] = null;
  assert.deepEqual(texts(why(g, 0, drop)), ["Material Cartel: nobody else has material."]);
});

test("a resource spent for nothing says why", () => {
  const g = blank(3);
  prelude(g, 0, "aggression");
  const spend = (as: "fuel" | "relic" | "weapon"): Choice => ({ kind: "spend", slot: 0, as, empty: true });
  g.players[0].outrage = ["fuel"];
  assert.deepEqual(texts(why(g, 0, spend("fuel"))), ["fuel is Outraged."]);
  assert.deepEqual(texts(why(g, 0, spend("weapon"))), ["Aggression already lets you battle."]);
  assert.deepEqual(texts(why(g, 0, spend("relic"))), ["Secure requires the most agents on a Court card."]);
});

test("a Union says when no card of its suit is up, and only then", () => {
  const g = blank(3);
  give(g, 0, "BC04");
  prelude(g, 0);
  const drop: Choice = { kind: "prelude", card: "BC04", empty: true };
  assert.deepEqual(texts(why(g, 0, drop)), ["Admin Union: no face-up Administration card to take."]);
  g.played = [{ seat: 1, card: card("administration", 2), up: true }];
  assert.deepEqual(why(g, 0, drop), []);
});

test("a card secured this Prelude waits", () => {
  const g = blank(3);
  give(g, 0, "BC09");
  prelude(g, 0);
  g.turn!.secured = ["BC09"];
  assert.deepEqual(texts(blocked(g, 0, g.stack[0])), ["Shipping Interest: secured this turn. Use it next turn."]);
});

test("no raid dice without a building here, or against Hidden Harbors", () => {
  const g = blank(3);
  assert.equal(noRaid(g, x, 1), null);
  g.buildings[s("2.1")][0] = city(1);
  assert.match(noRaid(g, x, 1)!.text, /no building here/);
  g.buildings[x][0] = { owner: 1, kind: "starport", damaged: false };
  assert.equal(noRaid(g, x, 1), null);
  learns(g, 1, "L05");
  assert.match(noRaid(g, x, 1)!.text, /Hidden Harbors/);
  g.buildings[x][0]!.damaged = true;
  assert.equal(noRaid(g, x, 1), null);
});

test("Elder Broker says why there's no trade", () => {
  const g = blank(3);
  const at = s("2.1");
  const r = g.planet(at)!;
  const other = r === "fuel" ? "relic" : "fuel";
  g.fresh[at][0] = 1;
  g.buildings[at][0] = city(1);
  g.players[0].slots[0] = other;
  prelude(g, 0, "administration");
  const notes = () => texts(blocked(g, 0, g.stack[0]));
  assert.deepEqual(notes(), []);
  give(g, 0, "BC23");
  assert.deepEqual(notes(), [`Elder Broker: no trade at 2 ${r}. {1} has no ${r}.`]);
  g.players[1].slots = [r, other, null, null, null, null];
  assert.deepEqual(notes(), [`Elder Broker: no trade at 2 ${r}. {1} already has every resource you could give.`]);
  g.players[1].slots[1] = null;
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "trade"));
  assert.deepEqual(notes(), []);
  g.turn!.suit = "aggression";
  g.players[1].slots[0] = null;
  assert.deepEqual(notes(), []);
});

test("Court Enforcers says how many weapons a capture takes", () => {
  const g = blank(3);
  prelude(g, 0, "aggression");
  give(g, 0, "BC14");
  const notes = () => texts(blocked(g, 0, g.stack[0]));
  assert.deepEqual(notes(), []);
  g.court[0].card = COURT.find((c) => c.id === "BC09")!;
  g.court[0].agents[1] = 1;
  assert.deepEqual(notes(), ["Court Enforcers: you need 2 weapon to capture agents from Shipping Interest. You have 1."]);
  g.players[0].slots[0] = "weapon";
  assert.ok(g.options(g.stack[0])!.some((c) => c.kind === "abduct"));
  assert.deepEqual(notes(), []);
  g.players[0].slots[0] = null;
  g.turn!.suit = "administration";
  assert.deepEqual(notes(), []);
});

test("Galactic Bards says why it can't declare, until you act", () => {
  const g = blank(3);
  prelude(g, 0, "administration");
  give(g, 0, "BC25");
  g.turn!.mode = "pivot";
  g.played = [{ seat: 0, card: card("administration", 3), up: true }];
  g.leadNumber = 4;
  const notes = () => texts(blocked(g, 0, g.stack[0]));
  assert.deepEqual(notes(), []);
  g.declared = true;
  assert.deepEqual(notes(), []);
  g.leadNumber = 0;
  assert.deepEqual(notes(), ["Galactic Bards: an ambition is already declared this round."]);
  g.turn!.mode = "copy";
  assert.deepEqual(notes(), []);
  g.turn!.mode = "pivot";
  g.declared = false;
  g.played[0].card = card("administration", 1);
  assert.deepEqual(notes(), ["Galactic Bards: your 1 has no ambition to declare."]);
  g.played[0].card = card("administration", 3);
  for (const m of g.markers) m.box = "keeper";
  assert.deepEqual(notes(), ["Galactic Bards: no ambition markers left to declare with."]);
  g.turn!.prelude = false;
  assert.deepEqual(notes(), []);
});

test("Song of Freedom says what securing it won't do", () => {
  const g = blank(3);
  prelude(g, 0, "aggression");
  g.court[0].card = COURT.find((c) => c.id === "BC29")!;
  const secure: Choice = { kind: "secure", card: 0 };
  g.initiative = 1;
  assert.deepEqual(texts(why(g, 0, secure)), ["Song of Freedom: you control no city to return."]);
  g.fresh[x][0] = 1;
  g.buildings[x][0] = city(1);
  assert.deepEqual(why(g, 0, secure), []);
  g.seized = 2;
  assert.deepEqual(texts(why(g, 0, secure)), ["Song of Freedom: you can't seize, since someone already has this round."]);
  g.initiative = 0;
  assert.deepEqual(texts(why(g, 0, secure)), ["Song of Freedom: you can't seize, since you have the initiative."]);
});

test("a leader's drawback names the button it takes", () => {
  const g = blank(3);
  g.fresh[x][0] = 1;
  g.fresh[x][1] = 2;
  g.buildings[x][0] = city(0);
  prelude(g, 0, "administration");
  for (const [leader, says] of [
    ["LEAD04", /^Callow/],
    ["LEAD13", /^Principled/],
  ] as const) {
    leads(g, 0, leader);
    assert.match(texts(blocked(g, 0, g.stack[0])).join(), says);
    assert.ok(blocked(g, 0, g.stack[0])[0].before!.includes("influence"));
  }
  g.court[0].card = COURT.find((c) => c.id === "BC09")!;
  g.court[0].agents[0] = 1;
  leads(g, 0, "LEAD08");
  g.turn!.suit = "aggression";
  assert.deepEqual(texts(blocked(g, 0, g.stack[0])), ["Paranoid: you need 2 agents to secure Shipping Interest."]);
});

test("a Feastbringer with no Guild card learns why nothing declares", () => {
  const g = blank(3);
  g.players[0].hand = [card("administration", 3)];
  g.stack = [{ t: "lead" }];
  leads(g, 0, "LEAD07");
  assert.match(texts(blocked(g, 0, g.stack[0])).join(), /^Generous/);
  give(g, 0, "BC09");
  assert.deepEqual(blocked(g, 0, g.stack[0]), []);
});

test("lore sleeps until its ambition is declared", () => {
  const g = blank(3);
  assert.equal(LORE.filter((c) => asleep(g, c.id)).length, 10);
  assert.equal(asleep(g, "L20"), "empath");
  g.markers[0].box = "empath";
  assert.equal(asleep(g, "L20"), null);
});
