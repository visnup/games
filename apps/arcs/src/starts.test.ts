import assert from "node:assert/strict";
import { test } from "node:test";
import { describe, starts } from "./describe.ts";
import { fated } from "./fated.ts";
import type { Policy } from "./game.ts";
import { replay } from "./replay.ts";

test("an option that names a system is in that system's box", () => {
  // the Blightkin and the Pathfinder, for moves of Blight and Pilgrims
  const medium = fated();
  const bot: Policy = {
    choose: (g, d) => {
      const i = d.options.findIndex((c) => c.kind === "fate" && ["F9", "F13", "F14"].includes(c.fate));
      return i < 0 ? medium.choose(g, d) : i;
    },
  };
  const missing = new Set<string>();
  const kinds = new Set<string>();
  for (const seed of [4, 11])
    replay({ players: 3, seed, bots: ["default", "default", "default"], campaign: true }, [], { "campaign default": bot }, (g, d) => {
      for (const c of d.options) {
        if (c.kind === "stop" || kinds.has(c.kind)) continue;
        const text = describe(g, d.seat, c);
        if (!/\b(at|from|to|between) [1-6] (gate|material|fuel|weapon|relic|psionic)\b/.test(text)) continue;
        if (starts(g, d.seat, c).length) kinds.add(c.kind);
        else missing.add(`${c.kind}: ${text}`);
      }
    });
  assert.deepEqual([...missing], []);
  for (const k of ["witness", "drift", "pilgrim", "slipstream", "offer"]) assert.ok(kinds.has(k), k);
});
