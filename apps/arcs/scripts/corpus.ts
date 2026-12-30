/**
 * Writes `rules/corpus.md`: the numbered rules, the rules FAQ, every card with its errata and FAQ, Campaign Kit One, the designer's answers on GitHub, and the user's rulings, for `rules/prompt.md`.
 * `node scripts/corpus.ts`
 * `--without <text>` leaves out every FAQ answer and ruling containing that text, and `--out <path>` writes elsewhere: a held-out corpus for checking the prompt against known answers.
 * `--base` leaves out the campaign: its rules, The Blighted Reach's cards, Campaign Kit One and the rulings on them. `BASE=1 bash scripts/judge.sh` hands judges that one, for a question about the base game or Leaders & Lore.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parse } from "yaml";

const { values: args } = parseArgs({ options: { without: { type: "string", multiple: true, default: [] }, out: { type: "string" }, base: { type: "boolean", default: false } } });
const held = (text: string) => args.without.some((w) => text.includes(w));

const ARCS = new URL("..", import.meta.url).pathname;
const CARDS = `${ARCS}../../../buriedgiantstudios/cards/content`;
const SETS = [["The base game", "arcsbasegame"], ["Leaders & Lore", "leaders-lore"], ...(args.base ? [] : [["The Blighted Reach", "blightedreach"]])];
/** The campaign's chapters of the rules, by number. */
const CAMPAIGN = [12, 21];

type Rule = { name: string; pretext?: string; text?: string; children?: Rule[] };
type Card = { id: string; name: string; text?: string; tags?: string[]; meta?: Record<string, unknown>; flipSide?: string };
type Note = { card?: string; cards?: string[]; faq?: { q: string; a: string }[]; errata?: { text: string }[] };

const read = <T>(path: string): T => parse(readFileSync(path, "utf8"));
const clean = (text = "") =>
  text
    .replace(/\$link:([^$]+)\$/g, "$1")
    .replace(/\n[ \t]+\n/g, "\n\n")
    .trim();
const commit = (path: string) => execFileSync("git", ["-C", path, "log", "-1", "--format=%h %cs"], { encoding: "utf8" }).trim();

/** The lists the user confirmed or ruled, under the section they're in. Readings nobody confirmed stay out. */
function rulings() {
  const out: string[] = [];
  let [section, keep, dropping, skip] = ["", false, false, false];
  for (const line of readFileSync(`${ARCS}RULINGS.md`, "utf8").split("\n")) {
    if (line.startsWith("## ")) {
      [section, keep] = [line.slice(3), line.startsWith("## The user's rulings")];
      skip = args.base && /^## (The campaign|Campaign Kit|Reach Features|The new leaders|The Fated)/.test(line);
      if (keep) out.push("", `### ${section}`, "");
    } else if (skip) continue;
    else if (/^The user (confirmed|ruled)/.test(line)) {
      keep = true;
      out.push("", `### ${section}: ${line}`, "");
    } else if ((line.startsWith("- ") || line.startsWith("  ")) && keep) {
      if (line.startsWith("- ")) dropping = held(line);
      if (!dropping) out.push(line);
    } else if (line.trim()) keep = false;
  }
  return out;
}

function rules(nodes: Rule[], prefix: string, depth: number): string[] {
  return nodes.flatMap((node, i) => {
    const n = `${prefix}${i + 1}`;
    if (args.base && !prefix && i + 1 >= CAMPAIGN[0] && i + 1 <= CAMPAIGN[1]) return [];
    const out = [`${"#".repeat(Math.min(depth, 6))} ${n} ${node.name.replace(/\s*#.*$/, "")}`];
    for (const text of [node.pretext, node.text]) if (text) out.push("", clean(text));
    return [...out, "", ...rules(node.children ?? [], `${n}.`, depth + 1)];
  });
}

/** Each card's errata or FAQ, by the name or id its block names. */
function notes(kind: "faq" | "errata") {
  const by = new Map<string, string[]>();
  for (const block of read<Note[]>(`${CARDS}/${kind}/arcs/en-US.yml`)) {
    const lines = (kind === "faq" ? block.faq!.map((e) => `- Q: ${clean(e.q)}\n  A: ${clean(e.a)}`) : block.errata!.map((e) => `- ${clean(e.text)}`)).filter((l) => !held(l));
    for (const card of block.cards ?? [block.card!]) by.set(card, [...(by.get(card) ?? []), ...lines]);
  }
  return by;
}

/** What Josh Yearsley answered on GitHub that the FAQ and the errata lack: `rules/github.yml`'s entries marked `ruling` or `leaning`. */
function answers() {
  type Answer = { url: string; title: string; mark: string | null; note?: string; question: string; answers: { date: string; text: string }[] };
  return read<Answer[]>(`${ARCS}rules/github.yml`)
    .filter((e) => (e.mark === "ruling" || e.mark === "leaning") && !held(JSON.stringify(e)))
    .flatMap((e) => [
      `### ${e.title} (${e.mark})`,
      "",
      `Source: ${e.url}`,
      "",
      `Summary: ${e.note}`,
      "",
      "Question:",
      "",
      clean(e.question).replace(/^/gm, "> "),
      "",
      ...e.answers.flatMap((a) => [`Answer, ${a.date}:`, "", clean(a.text).replace(/^/gm, "> "), ""]),
    ]);
}

/** `rules/errata.yml`'s corrected texts by id, and the errata it settles: those already in the card data and those it applied. */
function fixes() {
  const all = read<{ card: string; ids: string[]; kind: "applied" | "rewrite" | "note"; source: string; text?: string }[]>(`${ARCS}rules/errata.yml`);
  const text = new Map(all.flatMap((f) => (f.kind === "rewrite" ? f.ids.map((id) => [id, f] as const) : [])));
  const settled = new Set(all.flatMap((f) => (f.kind !== "note" && f.source.includes("errata") ? [f.card, ...f.ids.map((id) => `ARCS-${id}`)] : [])));
  return { text, settled };
}

function cards() {
  const [errata, faq, fixed] = [notes("errata"), notes("faq"), fixes()];
  for (const key of fixed.settled) errata.delete(key);
  const out: string[] = [];
  for (const [title, file] of SETS) {
    out.push(`## ${title}`, "");
    const groups = Map.groupBy(read<Card[]>(`${CARDS}/card-data/arcs/en-US/${file}.yml`), (c) => JSON.stringify([c.name, clean(c.text), c.tags ?? []]));
    for (const copies of groups.values()) {
      const [c] = copies;
      const ids = copies.map((x) => x.id);
      out.push(`### ${c.name} (${ids.map((id) => id.replace(/^ARCS-/, "")).join(", ")})`);
      out.push(`Type: ${(c.tags ?? []).filter((t) => t !== title.replace(/^The /, "")).join(", ")}`);
      if (c.meta && Object.keys(c.meta).length)
        out.push(
          Object.entries(c.meta)
            .map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)}: ${v}`)
            .join(", "),
        );
      if (c.flipSide) out.push(`Flip side: ${c.flipSide.replace(/^ARCS-/, "")}`);
      const fix = ids.map((id) => fixed.text.get(id.replace(/^ARCS-/, ""))).find(Boolean);
      if (fix) out.push(`Text: as corrected by the ${fix.source.replace("+", " and ").replace("faq", "FAQ")}`);
      out.push("", clean(fix?.text ?? c.text), "");
      for (const [label, by] of [
        ["Errata", errata],
        ["FAQ", faq],
      ] as const) {
        const found = [c.name, ...ids].flatMap((key) => by.get(key) ?? []);
        if (found.length) out.push(`${label}:`, ...found, "");
      }
    }
  }
  return out;
}

const lines = [
  "# The texts of Arcs",
  "",
  `Made by \`scripts/corpus.ts\` from the rules library at ${commit(`${ARCS}rules`)}, `,
  `the cards repo at ${commit(CARDS)} and \`RULINGS.md\`.`,
  ...(args.base ? ["This copy leaves out the campaign: chapters 12 to 21 of the rules, The Blighted Reach's cards, Campaign Kit One and the rulings on them."] : []),
  "",
  "# The rules",
  "",
  ...rules(read<Rule[]>(`${ARCS}rules/rules.yml`), "", 2),
  "# The rules FAQ",
  "",
  ...read<{ q: string; a: string; rules?: string[] }[]>(`${ARCS}rules/faq.yml`)
    .filter((e) => !held(`${e.q} ${e.a}`))
    .flatMap((e) => [`- Q: ${clean(e.q)}`, `  A: ${clean(e.a)}`, `  Rules: ${(e.rules ?? []).join(", ")}`, ""]),
  "# The cards",
  "",
  "Each card lists its errata and FAQ under it.",
  "",
  ...cards(),
  ...(args.base ? [] : [readFileSync(`${ARCS}rules/kit-one.md`, "utf8").trim()]),
  "",
  "# The designer's answers on GitHub",
  "",
  "Josh Yearsley's answers that the FAQ and the errata don't have yet. The question is a player's, and only the answer counts. A ruling settles it. A leaning doesn't.",
  "",
  ...answers(),
  "# The user's rulings",
  "",
  "These settle what the texts above leave open. Where one conflicts with a text, the text wins.",
  ...rulings(),
];
writeFileSync(args.out ?? `${ARCS}rules/corpus.md`, lines.join("\n") + "\n");
