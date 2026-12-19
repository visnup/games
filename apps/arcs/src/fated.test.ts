import assert from "node:assert/strict";
import { test } from "node:test";
import { FATED, TRY } from "./fated.ts";
import { NAMES } from "./players.ts";

// `fated(drop)` drops a step by name from every table at once
test("step names are unique across FATED, TRY and Medium's steps", () => {
  const names = [...Object.keys(FATED), ...Object.keys(TRY), ...NAMES];
  assert.deepEqual(
    names.filter((n, i) => names.indexOf(n) !== i),
    [],
  );
});
