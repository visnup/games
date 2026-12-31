// Changes of hands go through the methods that carry their triggers. Each list names the methods that may write directly.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const WRITERS: [what: string, write: RegExp, methods: string[]][] = [
  ["Captives", /captives\[.+?\](\+\+|--| [+-]?= )/, ["imprison", "release", "take", "reap", "toll", "retain", "parole", "hand", "apply:trophies"]],
  ["Trophies", /trophies\[.+?\]\[.+?\](\+\+|--| [+-]?= )/, ["mount", "relinquish", "hand", "infest", "apply:claim", "endChapter"]],
  ["pieces in a supply", /\.(ships|agents|cities|starports)(\+\+| \+= )/, ["restore", "rehome", "calm", "take", "reap"]],
  ["a building", /\bb\.owner = |buildings\[.+?\]\[.+?\] = /, ["constructor", "found", "raze", "convert", "free", "apply:homestead"]],
  ["resources in slots", /(slots|\.extra)(\[[^\]]+\] = |\.push|\.splice)/, ["hold", "vacate", "strip", "fit", "arrangements", "receive", "surge", "apply", "settled"]],
  ["resources on cards", /\bthis\.((well|arsenal|sympathy)(\+\+|--| [+-]= )|(hoard|vault)\.(push|splice\((?!0\))))/, ["vacate", "mint", "apply:stow", "apply:freeze"]],
  ["a store, from a record", /\bg\.((well|arsenal|sympathy)(\+\+|--| [-+]?= )|(hoard|vault|league|trust)(\.(push|splice|pop|shift|unshift)| = )|cells(\[.+?\])?(\.push| = | \?\?= ))/, ["clone"]],
  ["a field picked by name", /\bthis\[[^\]]+\](\+\+|--| [+-]?= |\.push|\.splice)/, ["put", "clear", "vacate", "breach"]],
  ["an agent on a Court card", /\bagents\[(t\.seat|seat)\]\+\+/, ["post"]],
  ["the supply", /supply(\[.+?\]|\.\w+)(\+\+| \+= )/, ["restock"]],
  ["the Court discard pile", /courtDiscard(\.push|\.unshift| = \[)/, ["ditch", "constructor"]],
  ["the bottom of the Court deck", /courtDeck(\.push| = (?!shuffle))/, ["bury", "issue", "intermission", "clone"]],
  ["Outrage", /outrage(\.push| = )/, ["outrage", "calm", "cover", "deal:forgive", "sow"]],
];

test("only these methods write what has triggers", () => {
  const found: string[] = [];
  for (const file of ["game.ts", "campaign.ts", ...readdirSync(new URL("cards", import.meta.url)).flatMap((f) => (f.endsWith(".test.ts") ? [] : [`cards/${f}`]))]) {
    let method = "",
      kind = "";
    readFileSync(new URL(file, import.meta.url), "utf8")
      .split("\n")
      .forEach((line, i) => {
        method = /^  (?:static )?(\w+)(?:<\w+>)?\(/.exec(line)?.[1] ?? method;
        if (file.startsWith("cards/")) method = "a record";
        if (/^  \w/.test(line)) kind = "";
        kind = /^\s+case "(\w+)"/.exec(line)?.[1] ?? kind;
        const at = kind ? `${method}:${kind}` : method;
        for (const [what, write, methods] of WRITERS) if (write.test(line) && !methods.includes(at)) found.push(`${what}: ${file}:${i + 1} ${at} ${line.trim()}`);
      });
  }
  assert.deepEqual(found, []);
});
