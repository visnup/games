import assert from "node:assert/strict";
import { test } from "node:test";
import { allColors, allot, type Color, colorsOf } from "./colors.ts";

const seats = (...colors: (Color | undefined)[]) => colorsOf(colors.map((color) => ({ color })));

test("the first to want a color gets it, and a campaign has no pink", () => {
  assert.deepEqual(allot(["pink", undefined, "pink", "red"]), ["pink", undefined, undefined, "red"]);
  assert.deepEqual(allot(["pink", "teal"], true), [undefined, "teal"]);
});

test("seats without a color keep their own place's where it's free, and no two seats share one", () => {
  assert.deepEqual(seats(undefined, undefined, undefined), [0, 1, 2]);
  assert.deepEqual(seats(undefined, undefined, "red"), [2, 1, 0]);
  assert.deepEqual(seats("pink", undefined), [4, 1]);
  assert.deepEqual(seats("teal", "gold", undefined, undefined, undefined), [1, 2, 0, 3, 4]);
});

test("the colors nobody plays come after the players'", () => {
  assert.deepEqual(allColors([{}, {}]), [0, 1, 2, 3]);
  assert.deepEqual(allColors([{ color: "white" }, {}, {}]), [3, 1, 2, 0]);
  for (const color of [undefined, "red", "teal", "gold", "white"] as const)
    for (const n of [2, 3]) assert.deepEqual(allColors([{ color }, ...Array(n - 1).fill({})]).slice(0, n), colorsOf([{ color }, ...Array(n - 1).fill({})]));
});
