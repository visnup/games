import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { COURT } from "./court.ts";
import { LEADERS, LORE } from "./leaders.ts";

test("every base Court card, Leader and Lore card has its own tests", () => {
  const missing = [...COURT, ...LEADERS, ...LORE].map((c) => c.id).filter((id) => !existsSync(new URL(`cards/${id}.test.ts`, import.meta.url)));
  assert.deepEqual(missing, []);
});
