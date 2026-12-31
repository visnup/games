import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ROLES } from "./fates.ts";

test("every role the engine asks for is a Fate's name", () => {
  const files = ["campaign.ts", ...readdirSync(new URL("cards", import.meta.url)).map((f) => `cards/${f}`)];
  const names = files.flatMap((f) => [...readFileSync(new URL(f, import.meta.url), "utf8").matchAll(/\.role\("([^"]*)"\)/g)].map((m) => m[1]));
  assert.ok(names.length > 100);
  assert.deepEqual(
    names.filter((name) => !ROLES[name]),
    [],
  );
});
