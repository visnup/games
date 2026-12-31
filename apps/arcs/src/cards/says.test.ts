// Each quote in a card's record is on the card, as the repo holds its words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { RULES } from "./rules.ts";
import { plain, words } from "./text.ts";

/** Each quote in `print`, with the part of the record it's on. */
export function quotes(print: (typeof RULES)[string]) {
  const out: [part: string, says: string][] = [];
  for (const part of ["store", "cannot", "prelude", "declared", "scored", "revealed", "drawn", "moot", "secured", "crisis", "court", "copied", "taxed", "actions"] as const)
    for (const x of [print[part] ?? []].flat()) for (const says of [x.says].flat()) out.push([part, says]);
  return out;
}

test("every quote is in its card's text", () => {
  const missing: string[] = [];
  for (const [id, rule] of Object.entries(RULES))
    for (const [print, kit] of [
      [rule, false],
      [rule.kit, true],
    ] as const) {
      if (!print) continue;
      const text = plain(words(id, kit) ?? "");
      for (const [part, says] of quotes(print)) if (!text.includes(plain(says))) missing.push(`${id}${kit ? " (Kit)" : ""} ${part}: ${says}`);
    }
  assert.deepEqual(missing, []);
});
