import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Every option kind is named by a bot step or listed here with its reason, so a new kind can't fall silently to `stop`.
// Counts from `scripts/reach.ts --n 300`, `fated` in every seat, 2026-12-16.
const SKIP: Record<string, string[]> = {
  // offered beside stop, and `fated` always stops: blind spots to fix
  "falls to stop": ["place", "court", "swap", "toss", "cluster", "initiative", "exile", "purge", "smite", "snatch", "hush", "alt", "compel", "shelve", "doctrine", "sow", "uproot", "fairness", "mythic", "charm"],
  // offered only without stop, so the last step picks among them
  "never beside stop": [
    "done",
    "ransack",
    "gate",
    "manufacture",
    "synthesize",
    "pressgang",
    "abduct",
    "trade",
    "reroll",
    "rifles",
    "event",
    "spy",
    "hand",
    "lodge",
    "shed",
    "withdraw",
    "pilgrim",
    "anger",
    "assemble",
    "seed",
    "seeded",
    "passage",
    "break",
    "manipulate",
    "sate",
    "flagship",
    "shelf",
    "search",
    "gift",
    "comply",
    "raise",
    "tag",
    "station",
    "guide",
    "martyr",
    "annex",
  ],
  // never offered in those campaigns
  unseen: [
    "first",
    "give",
    "revive",
    "reprisal",
    "apostasy",
    "rumor",
    "outfit",
    "ransom",
    "precede",
    "balk",
    "angered",
    "worship",
    "idol",
    "sponsor",
    "stipend",
    "grant",
    "collect",
    "absolve",
    "inter",
    "scatter",
    "homestead",
    "resettle",
  ],
};

const source = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const union = (f: string, start: string) => {
  const s = source(f);
  const i = s.indexOf(start);
  return s.slice(i, s.indexOf(";\n", i));
};

test("every option kind is named by a bot step or skipped with a reason", () => {
  const kinds = new Set([...(union("game.ts", "export type Choice =") + union("campaign.ts", "export type CampaignChoice =")).matchAll(/kind: "(\w+)"/g)].map((m) => m[1]));
  const named = new Set([...(source("fated.ts") + source("players.ts")).matchAll(/"(\w+)"/g)].map((m) => m[1]));
  const skipped = Object.values(SKIP).flat();
  assert.deepEqual(
    [...kinds].filter((k) => !named.has(k) && !skipped.includes(k)),
    [],
    "name these in a step, or add them to SKIP",
  );
  assert.deepEqual(
    skipped.filter((k) => named.has(k) || !kinds.has(k)),
    [],
    "a step names these now, or they're gone: drop them from SKIP",
  );
});
