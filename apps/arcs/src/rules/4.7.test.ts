import assert from "node:assert/strict";
import { test } from "node:test";
import { CITY, SHIP, STARPORT } from "../game.ts";
import { blank, court, fleet, s, turn } from "../test.ts";

test("4.7.1 Trophies: each destroyed Rival ship, city and starport goes to the destroyer's Trophies box and adds to Warlord", () => {
  const g = blank();
  fleet(g);
  g.damaged[s("1.1")][1] = 1;
  g.buildings[s("2.1")][0] = { owner: 1, kind: "city", damaged: true };
  g.buildings[s("3.1")][0] = { owner: 1, kind: "starport", damaged: true };
  g.hit(s("1.1"), 1, "damaged", 0);
  g.hit(s("2.1"), 1, "damaged city", 0);
  g.hit(s("3.1"), 1, "damaged starport", 0);
  // "If you destroy a Rival's pieces, put them in the Trophies box on your player board. Trophies add to the Warlord ambition"
  assert.deepEqual([g.players[0].trophies[1][SHIP], g.players[0].trophies[1][CITY], g.players[0].trophies[1][STARPORT]], [1, 1, 1]);
  assert.equal(g.count("warlord", g.players[0]), 3);
  assert.equal(g.count("warlord", g.players[1]), 0);
});

test("4.7.1 Trophies: hitting a fresh Rival ship only damages it and takes no Trophy", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][1] = 1;
  g.hit(s("1.1"), 1, "fresh", 0);
  // "If you destroy a Rival's pieces": a fresh piece is damaged, not destroyed
  assert.equal(g.players[0].trophies[1][SHIP], 0);
  assert.equal(g.count("warlord", g.players[0]), 0);
});

test("4.7.2 Captives: taxing a Rival city you control captures 1 of that Rival's agents, which adds to Tyrant", () => {
  const g = blank();
  fleet(g);
  g.fresh[s("1.1")][0] = 2;
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  g.stack = [{ t: "act", seat: 0 }];
  g.apply({ kind: "tax", system: s("1.1"), slot: 0 });
  g.decision();
  // "If you capture a Rival's agents, put them in the Captives box... Captives add to the Tyrant ambition"
  assert.equal(g.players[0].captives[1], 1);
  assert.equal(g.players[0].captives[2], 0);
  assert.equal(g.count("tyrant", g.players[0]), 1);
});

test("4.7.2 Captives: securing a card captures every Rival agent on it, each counting for Tyrant", () => {
  const g = blank();
  fleet(g);
  g.court[0] = { card: court("BC24"), agents: [2, 2, 1] };
  g.courtDeck = g.courtDeck.filter((c) => c.id !== "BC24");
  turn(g, 0);
  g.stack = [{ t: "act", seat: 0 }];
  g.act(0, { kind: "secure", card: 0 });
  g.decision();
  // "Actions such as Tax and Secure let you capture Rival agents": all of each Rival's agents there
  assert.deepEqual([g.players[0].captives[1], g.players[0].captives[2]], [2, 1]);
  assert.equal(g.count("tyrant", g.players[0]), 3);
});
