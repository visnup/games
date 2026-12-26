import assert from "node:assert/strict";
import { test } from "node:test";
import { load, save } from "./board.ts";
import { COURT, courtName } from "./court.ts";
import { Game, mulberry32 } from "./game.ts";
import { VAULTS_COURT } from "./vaults.ts";

test("the second Court deck is 25 Guild cards, 5 a suit, and 6 Vox, with ids of its own", () => {
  assert.equal(VAULTS_COURT.length, 31);
  const suits = Map.groupBy(VAULTS_COURT, (c) => c.suit);
  assert.deepEqual([...suits.values()].map((x) => x.length).toSorted(), [5, 5, 5, 5, 5, 6]);
  assert.equal(new Set([...COURT, ...VAULTS_COURT].map((c) => c.id)).size, 62);
  assert.equal(courtName("KC05"), "AutoClerk");
});

test("a game with the second Court deck deals only its cards, and a board hands them to another engine", () => {
  const g = new Game({ players: 3, rng: mulberry32(3), vaults: true });
  const cards = [...g.court.map((c) => c.card), ...g.courtDeck];
  assert.deepEqual(new Set(cards), new Set(VAULTS_COURT));
  const h = load(new Game({ players: 3, rng: mulberry32(4), vaults: true }), save(g));
  assert.deepEqual(h.courtDeck, g.courtDeck);
  assert.ok(h.courtDeck.every((c) => VAULTS_COURT.includes(c)));
});
