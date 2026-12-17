import assert from "node:assert/strict";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Choice } from "../game.ts";
import { RESOURCES, SLOTS, TYPE } from "../map.ts";
import { blank, kinds, learns, s, turn } from "../test.ts";

const x = s("1.1");
const cloud = { kind: "build", system: x, piece: "city", cloud: true } as Choice;
const held = (p: { slots: (string | null)[]; extra: string[] }, r: string) => [...p.slots, ...p.extra].filter((c) => c === r).length;

/** Seat 0 has Cloud Cities and a Loyal ship on a planet whose building slots a Rival filled. */
function setup() {
  const g = blank(3);
  learns(g, 0, "L09");
  g.fresh[x][0] = 1;
  g.buildings[x] = Array.from({ length: SLOTS[x] }, () => ({ owner: 1, kind: "starport" as const, damaged: false }));
  turn(g, 0, "construction", 1);
  g.stack = [{ t: "act", seat: 0 }];
  return g;
}

test("L09 Cloud Cities: builds a city outside full building slots, spending 1 resource of the planet type", () => {
  const g = setup();
  const type = TYPE[x]!;
  const other = RESOURCES.find((r) => r !== type)!;
  g.players[0].slots = [type, other, null, null, null, null];
  // "build cities on planets outside their building slots" / "This costs 1 resource of the planet type"
  assert.ok(kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, cloud)));
  g.apply(cloud);
  g.decision();
  assert.ok(g.buildings[x].some((b) => b?.owner === 0 && b.kind === "city"));
  assert.deepEqual([held(g.players[0], type), held(g.players[0], other)], [0, 1]);
});

test("L09 Cloud Cities: not offered without a resource of the planet type, but Outrage doesn't stop the spend", () => {
  const g = setup();
  const type = TYPE[x]!;
  const other = RESOURCES.find((r) => r !== type)!;
  g.players[0].slots = [other, null, null, null, null, null];
  // FAQ: "Building a Cloud City requires spending a resource of the planet type."
  assert.ok(!kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, cloud)));

  const h = setup();
  h.players[0].slots = [type, null, null, null, null, null];
  h.players[0].outrage = [type];
  // FAQ: "Outrage does not stop you from spending the resource at all."
  assert.ok(kinds(h, 0, "build").some((c) => isDeepStrictEqual(c, cloud)));
});

test("L09 Cloud Cities: max 1 per planet, even if a Rival already has one there", () => {
  const g = setup();
  const type = TYPE[x]!;
  g.players[0].slots = [type, null, null, null, null, null];
  g.buildings[x].push({ owner: 1, kind: "city", damaged: false });
  // FAQ: "If this card has changed hands, can multiple players have an extra city on the same planet? No, it is a maximum of one total."
  assert.ok(!kinds(g, 0, "build").some((c) => isDeepStrictEqual(c, cloud)));
});
