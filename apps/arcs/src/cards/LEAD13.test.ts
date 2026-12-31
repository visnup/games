import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, kinds, leads, s, turn } from "../test.ts";

const taxes = (g: ReturnType<typeof blank>, system: number) => kinds(g, 0, "tax").filter((c) => c.kind === "tax" && c.system === system);

test("LEAD13 Inspiring: taxes a Rival city in a system with Loyal ships, ignoring control", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  // "In systems with Loyal ships, you may tax Rival cities ignoring control"
  g.fresh[s("1.1")] = [1, 1, 0];
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("1.2")] = [1, 0, 2];
  g.buildings[s("1.2")][0] = { owner: 1, kind: "city", damaged: false };
  // no Loyal ships here, so not in reach
  g.fresh[s("2.1")] = [0, 1, 0];
  g.buildings[s("2.1")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  assert.ok(
    taxes(g, s("1.1")).some((c) => c.kind === "tax" && c.slot === 0),
    "tied system",
  );
  assert.ok(
    taxes(g, s("1.2")).some((c) => c.kind === "tax" && c.slot === 0),
    "Rival controls it",
  );
  assert.equal(taxes(g, s("2.1")).length, 0, "no Loyal ships there");
});

test("LEAD13 Principled: cannot tax Loyal cities", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  g.fresh[s("1.1")] = [2, 0, 0];
  g.buildings[s("1.1")][0] = { owner: 0, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  // "You cannot tax Loyal cities", even where you control the system
  assert.ok(!taxes(g, s("1.1")).some((c) => c.kind === "tax" && c.slot === 0));
});

test("LEAD13 Inspiring: taxes an empty building slot only in a system with Loyal ships", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  g.fresh[s("1.1")] = [1, 0, 0];
  turn(g, 0, "administration", 1);
  // "you may tax empty building slots like Loyal cities" in systems with Loyal ships
  assert.ok(
    taxes(g, s("1.1")).some((c) => c.kind === "tax" && c.slot === 0),
    "empty slot with Loyal ships",
  );
  assert.equal(taxes(g, s("1.3")).length, 0, "empty slot without Loyal ships");
});

test("LEAD13 Decentralized: setup scraps 2 cities, leaving 3 in total", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  g.deploy();
  // "In setup, scrap your 2 leftmost cities from your player board"
  const onMap = (seat: number) => g.buildings.flat().filter((b) => b?.owner === seat && b.kind === "city").length;
  assert.equal(g.players[0].cities + onMap(0), 3);
});

test("LEAD13 Inspiring with L20 Empath's Bond: a city both reach has one tax, as a Rival's", () => {
  const g = blank(3);
  leads(g, 0, "LEAD13");
  g.players[0].lore = ["L20"];
  g.markers[0].box = "empath";
  g.fresh[s("1.1")] = [1, 1, 0];
  g.buildings[s("1.1")][0] = { owner: 1, kind: "city", damaged: false };
  g.fresh[s("2.1")] = [0, 1, 0];
  g.buildings[s("2.1")][0] = { owner: 1, kind: "city", damaged: false };
  turn(g, 0, "administration", 1);
  assert.deepEqual(
    taxes(g, s("1.1")).filter((c) => c.kind === "tax" && c.slot === 0),
    [{ kind: "tax", system: s("1.1"), slot: 0 }],
  );
  assert.deepEqual(taxes(g, s("2.1")), [{ kind: "tax", system: s("2.1"), slot: 0, loyal: true }]);
});
