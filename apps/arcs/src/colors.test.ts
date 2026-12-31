import assert from "node:assert/strict";
import { test } from "node:test";
import { allot, type Color, colorsOf } from "./colors.ts";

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
