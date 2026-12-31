// Each quote in a card's record is on the card, as the repo holds its words.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { COURT } from "../court.ts";
import { CAMPAIGN_CARDS } from "../fates.ts";
import { LEADERS, LORE } from "../leaders.ts";
import { ACTS, type Step } from "./acts.ts";
import { RULES } from "./rules.ts";
import { corpus, plain, section, words } from "./text.ts";

/** Each quote in `print`, with the part of the record it's on. */
export function quotes(print: (typeof RULES)[string]) {
  const out: [part: string, says: string][] = [];
  for (const part of [
    "store",
    "cannot",
    "prelude",
    "battle",
    "taxes",
    "shuns",
    "leaves",
    "clears",
    "played",
    "pairs",
    "acted",
    "seizing",
    "must",
    "plays",
    "ignores",
    "securing",
    "raided",
    "won",
    "building",
    "setup",
    "slot",
    "initiative",
    "spends",
    "pips",
    "overture",
    "pivots",
    "trophies",
    "secures",
    "provoked",
    "bonds",
    "moving",
    "present",
    "guards",
    "fought",
    "harms",
    "tile",
    "influenced",
    "tends",
    "powers",
    "everyone",
    "counts",
    "deals",
    "rerolls",
    "declared",
    "zero",
    "scored",
    "scoring",
    "cleanup",
    "chosen",
    "found",
    "stolen",
    "keeps",
    "humbles",
    "revealed",
    "drawn",
    "moot",
    "taken",
    "secured",
    "crisis",
    "crises",
    "enforced",
    "court",
    "copied",
    "taxed",
    "edict",
    "actions",
  ] as const)
    for (const x of [print[part] ?? []].flat()) for (const says of [x.says].flat()) out.push([part, says]);
  for (const [name, task] of Object.entries(print.tasks ?? {})) for (const says of [task.says ?? []].flat()) out.push([`tasks.${name}`, says]);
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
      // a Halls card has one print, which only a game with the Kit plays
      const text = plain(words(id, kit) ?? words(id) ?? "");
      const corrected = kit ? "" : plain(corpus(id) ?? "");
      for (const [part, says] of quotes(print)) if (!text.includes(plain(says)) && !corrected.includes(plain(says))) missing.push(`${id}${kit ? " (Kit)" : ""} ${part}: ${says}`);
    }
  assert.deepEqual(missing, []);
});

test("every step of a Fate's card is in the card's text", () => {
  const missing: string[] = [];
  const check = (card: string, text: string | undefined, steps: Step[]) => {
    for (const says of steps.flatMap((x) => [x.says, Object.values(x.tasks ?? {}).map((t) => t.says ?? [])].flat(2))) if (!plain(text ?? "").includes(plain(says))) missing.push(`${card}: ${says}`);
  };
  for (const acts of Object.values(ACTS))
    for (const { setup, objective, resolution } of Object.values(acts)) {
      for (const x of [setup, setup?.kit]) if (x) check(x.card, section(x.card), x.steps);
      for (const x of [objective, objective?.kit]) if (x) check(x.card, section(x.card), [x.won ?? [], x.ends ?? [], x.scored ?? [], x.grand ?? [], { says: [], tasks: x.tasks }].flat());
      if (!resolution) continue;
      // each half of a Resolution holds its own steps
      const [done, failed] = section(resolution.card)?.split(/If you failed/) ?? [];
      check(resolution.card, done, resolution.done);
      check(resolution.card, failed, resolution.failed);
    }
  assert.deepEqual(missing, []);
});

test("each leader, lore, and Court card shows the words the errata give it", () => {
  const errata = parse(readFileSync(new URL("../../rules/errata.yml", import.meta.url), "utf8")) as { ids: string[]; kind: string; source: string; text?: string }[];
  const shown = new Map([...[...COURT, ...LEADERS, ...LORE].map((c) => [c.id, c.text] as const), ...[...CAMPAIGN_CARDS.values()].map((c) => [c.print ?? c.id, c.text] as const)]);
  const stale = errata.flatMap((e) => (e.kind === "rewrite" && e.source.includes("errata") ? e.ids.filter((id) => shown.has(id) && plain(shown.get(id)!) !== plain(e.text!)) : []));
  assert.deepEqual(stale, []);
});
