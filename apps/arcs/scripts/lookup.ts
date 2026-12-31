/**
 * Prints everything the repo has on a card or a rule, so that an audit or a fix reads that and not the whole corpus:
 * its words, FAQ and errata, each other text and ruling that names it, what `src/blocks.ts` says it stops,
 * the engine's lines and its tests. It searches the files each time, so nothing goes stale.
 * `node scripts/lookup.ts BC09`, `"Keeper's Trust"` or `7.7.1`
 */
import { readdirSync, readFileSync } from "node:fs";
import { BLOCKS } from "../src/blocks.ts";
import { cardTitle } from "../src/describe.ts";
import { courtName } from "../src/court.ts";
import { HALLS_CARDS } from "../src/halls.ts";
import KIT from "../src/kit.json" with { type: "json" };
import { VAULTS_COURT } from "../src/vaults.ts";
import { quotes } from "./quotes.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (path: string) => readFileSync(ROOT + path, "utf8");
const asked = process.argv[2];
if (!asked) throw new Error("Name a card, its id or a rule's number");

// the corpus's headings give a card's name and ids, or a rule's number
const parts = read("rules/corpus.md").split(/\n(?=#{1,6} )/);
const title = (part: string) => part.slice(0, (part + "\n").indexOf("\n")).replace(/^#+ /, "");
const idsOf = (part: string) =>
  title(part)
    .match(/\(([A-Z0-9, ]+)\)$/)?.[1]
    .split(", ") ?? [];
const rule = /^\d+(\.\d+)*$/.test(asked);
const own = parts.filter((p) => (rule ? title(p).startsWith(`${asked} `) || title(p).startsWith(`${asked}.`) : idsOf(p).includes(asked.toUpperCase()) || title(p).toLowerCase().startsWith(`${asked.toLowerCase()} (`)));
// the corpus has no heading for Lost Vaults' Court cards or Campaign Kit One's: their words are the repo's own
if (!own.length && !rule) {
  const held: [id: string, name: string, text: string][] = [
    ...[...VAULTS_COURT, ...Object.values(HALLS_CARDS)].map((c): [string, string, string] => [c.id, c.name, c.text]),
    ...Object.entries(KIT as Record<string, { name: string; text: string }>).map(([id, c]): [string, string, string] => [id, c.name, `Campaign Kit One: ${c.text}`]),
  ];
  const id = held.find(([id, name]) => id === asked.toUpperCase() || name.toLowerCase() === asked.toLowerCase())?.[0];
  const prints = held.filter((c) => c[0] === id);
  if (id) own.push(`## ${prints[0][1]} (${id})\n\n${[...new Set(prints.map((c) => c[2]))].join("\n\n")}`);
}
const ids = rule ? [] : [...new Set(own.flatMap(idsOf))];
if (!own.length) throw new Error(`Nothing called ${asked}`);
const name = rule ? null : (courtName(ids[0]) ?? (cardTitle(ids[0]) === ids[0] ? title(own[0]).replace(/ \(.*/, "") : cardTitle(ids[0])));
const literal = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const named = new RegExp(rule ? `(?<![\\d.])${literal(asked)}(?![\\d])` : [...ids.map((x) => `\\b${x}\\b`), literal(name!)].join("|"));

const show = (heading: string, lines: string[]) => lines.length && console.log(`\n## ${heading}\n\n${lines.join("\n")}`);
/** The lines of `path` that match, each cut to a screen's width. */
const lines = (path: string, re: RegExp) =>
  read(path)
    .split("\n")
    .flatMap((l, i) => (re.test(l) ? [`${path}:${i + 1}: ${l.trim().slice(0, 240)}`] : []));

console.log(own.join("\n"));
show(
  "Texts that name it",
  parts
    .filter((p) => !own.includes(p) && !title(p).startsWith("Made by") && named.test(p))
    .map(
      (p) =>
        `- ${title(p)}: ${p
          .split("\n")
          .slice(1)
          .filter((l) => named.test(l))
          .map((l) => l.trim().slice(0, 400))
          .join(" / ")}`,
    ),
);
show("RULINGS.md", lines("RULINGS.md", named));
show(
  "What it stops (src/blocks.ts)",
  BLOCKS.filter((b) => ids.includes(b.id) || b.id === asked).map((b) => `- ${b.quote}`),
);

show("Its record's quotes", [...new Map(ids.flatMap(quotes).map((q) => [q.at + q.says, `${q.at}: ${q.part}: ${q.says}`])).values()]);

const engine = ["src/game.ts", "src/campaign.ts"];
// a card in a named group, like CARTELS, is in the engine by the group's name
const groups = engine.flatMap((f) => [...read(f).matchAll(/^(?:export )?const ([A-Z_]+)\b[^=]*= (.*)$/gm)].filter((m) => ids.some((x) => new RegExp(`\\b${x}\\b`).test(m[2]))).map((m) => m[1]));
const inEngine = new RegExp([...ids.map((x) => `\\b${x}\\b`), ...groups.map((x) => `\\b${x}\\b`), ...(rule ? [named.source] : [literal(name!)])].join("|"));
show(
  "Engine",
  engine.flatMap((f) => lines(f, inEngine)),
);
const tests = readdirSync(`${ROOT}src`, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith(".test.ts"))
  .sort();
show(
  "Tests",
  tests.flatMap((f) => (ids.some((x) => f === `cards/${x}.test.ts`) ? lines(`src/${f}`, /^test\(/) : lines(`src/${f}`, named).filter((l) => /: test\(/.test(l)))),
);
