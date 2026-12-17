import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, leads } from "../test.ts";

function tycoon(archivist: number[], rival: number[]) {
  const g = blank(3);
  leads(g, 0, "LEAD09");
  g.players[0].slots = [...archivist.map(() => "material" as const), ...Array(6 - archivist.length).fill(null)];
  g.players[1].slots = [...rival.map(() => "material" as const), ...Array(6 - rival.length).fill(null)];
  g.declare(2, "tycoon");
  const m = g.markers.find((x) => x.box === "tycoon")!;
  const marker = { first: m.first, second: m.second };
  return { g, marker };
}

test("LEAD09 Academic: first place in Tycoon gains only second place Power, with no bonus city Power", () => {
  const { g, marker } = tycoon([1, 1], [1]);
  // all 5 cities built would give +5 bonus; "Don't get bonus city Power"
  g.players[0].cities = 0;
  g.players[0].power = 0;
  g.players[1].power = 0;
  g.endChapter();
  // "gain Power for second place if you get first place"
  assert.equal(g.players[0].power, marker.second);
  // the Rival in second place scores as normal
  assert.equal(g.players[1].power, marker.second);
});

test("LEAD09 Academic: second place in Tycoon gains no Power", () => {
  const { g, marker } = tycoon([1], [1, 1]);
  g.players[0].power = 0;
  g.players[1].power = 0;
  g.endChapter();
  // "gain no Power for second place"
  assert.equal(g.players[0].power, 0);
  assert.equal(g.players[1].power, marker.first);
});
