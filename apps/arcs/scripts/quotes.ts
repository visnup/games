/**
 * The card records' quotes against the cards' words.
 * `node scripts/quotes.ts` lists, for each card with a record, the sentences no `says` quotes.
 * With the cards repo beside this one, it also lists each quote the cards repo words differently, and each one a rewrite in `rules/errata.yml` drops.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { ACTS } from "../src/cards/acts.ts";
import { RULES } from "../src/cards/rules.ts";
import type { Rule } from "../src/cards/rule.ts";
import { plain, section, words } from "../src/cards/text.ts";

const ARCS = new URL("..", import.meta.url).pathname;
const FILES = readdirSync(`${ARCS}src/cards`).filter((f) => !f.endsWith(".test.ts"));

/** Each card of a Fate's record, by its heading in `rules/corpus.md`, with its quotes. */
export function fateCards() {
  const out: { card: string; says: string[] }[] = [];
  for (const acts of Object.values(ACTS))
    for (const { setup, objective, resolution } of Object.values(acts)) {
      for (const x of [setup, setup?.kit]) if (x) out.push({ card: x.card, says: x.steps.flatMap((step) => step.says) });
      for (const x of [objective, objective?.kit]) if (x) out.push({ card: x.card, says: [x.won ?? [], x.ends ?? [], x.scored ?? [], x.grand ?? []].flat().flatMap((line) => line.says) });
      if (resolution) out.push({ card: resolution.card, says: [...resolution.done, ...resolution.failed].flatMap((step) => step.says) });
    }
  return out;
}
/** The sentences of `text` that none of `said` quotes. */
function unquoted(text: string, said: string[]) {
  let rest = plain(text.replace(/^(Type|Act|Flip side|Text): .*$/gm, ""));
  for (const says of said.map(plain).sort((a, b) => b.length - a.length)) rest = rest.replaceAll(says, " ");
  return (
    rest
      .replace(/(Crisis|When Secured|When Revealed|When Drawn|While in the Court|Prelude):?/g, " ")
      // a Fate card's headings and step numbers
      .replace(/If you (completed|failed) your objectives?:|Flip this card over\.|(?<=^|\s)\d\.(?=\s|$)/g, " ")
      .split(/(?<=[.)])\s+/)
      .map((x) => x.trim())
      .filter((x) => /[a-z]{3}/i.test(x))
  );
}

/** Each quote of card `id`'s record, the part it's on, and where the record has it. */
export function quotes(id: string) {
  const out: { part: string; says: string; at: string }[] = [];
  // a Fate's card is named by its heading, which ends with its id
  const lines = readFileSync(`${ARCS}src/cards/acts.ts`, "utf8").split("\n");
  for (const { card, says } of fateCards()) {
    if (!card.endsWith(`(${id})`)) continue;
    const from = lines.findIndex((l) => l.includes(JSON.stringify(card)));
    for (const x of says) {
      const line = lines.findIndex((l, i) => i >= from && l.includes(JSON.stringify(x)));
      out.push({ part: card, says: x, at: `src/cards/acts.ts:${(line < 0 ? from : line) + 1}` });
    }
  }
  const rule = RULES[id];
  if (!rule) return out;
  // a record starts at its id, alone or in a `copies` list
  const start = new RegExp(`^  ${id}: |copies\\(\\[[^\\]]*"${id}"`);
  for (const file of FILES) {
    const lines = readFileSync(`${ARCS}src/cards/${file}`, "utf8").split("\n");
    const from = lines.findIndex((l) => start.test(l));
    if (from < 0) continue;
    const prints: [string, Rule | undefined][] = [
      ["", rule],
      ["Kit ", rule.kit],
    ];
    for (const [print, r] of prints)
      for (const part of ["store", "cannot", "prelude", "battle", "rerolls", "declared", "scored", "revealed", "drawn", "moot", "secured", "crisis", "court", "copied", "taxed", "edict", "actions"] as const)
        for (const x of [r?.[part] ?? []].flat())
          for (const says of [x.says].flat()) {
            const line = lines.findIndex((l, i) => i >= from && l.includes(JSON.stringify(says)));
            out.push({ part: print + part, says, at: `src/cards/${file}:${(line < 0 ? from : line) + 1}` });
          }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seen = new Set<Rule>();
  const cards = `${ARCS}../../../buriedgiantstudios/cards/content/card-data/arcs/en-US`;
  const theirs = new Map<string, string>();
  if (existsSync(cards)) for (const set of readdirSync(cards)) for (const c of parse(readFileSync(`${cards}/${set}`, "utf8")) as { id: string; text?: string }[]) theirs.set(c.id.replace(/^ARCS-/, ""), c.text ?? "");
  const errata = (parse(readFileSync(`${ARCS}rules/errata.yml`, "utf8")) as { ids: string[]; kind: string; text?: string }[]).filter((e) => e.kind === "rewrite" && e.text);
  for (const [id, rule] of Object.entries(RULES)) {
    if (seen.has(rule)) continue;
    seen.add(rule);
    for (const kit of [false, true]) {
      const print = kit ? rule.kit : rule;
      const text = words(id, kit);
      if (!print || !text) continue;
      const said = quotes(id)
        // the Kit's print keeps the campaign's steps for a part it doesn't restate
        .filter((q) => (q.part.startsWith("Kit ") ? kit : !kit || !rule.kit?.[q.part as "secured" | "crisis"]))
        .map((q) => plain(q.says));
      const left = unquoted(text, said);
      for (const s of left) console.log(`${id}${kit ? " (Kit)" : ""} unquoted: ${s}`);
      if (kit) continue;
      const other = theirs.get(id);
      if (other !== undefined) for (const says of said) if (!plain(other).includes(says)) console.log(`${id} reworded in the cards repo: ${says}`);
      for (const e of errata) if (e.ids.includes(id)) for (const says of said) if (!plain(e.text!).includes(says)) console.log(`${id} reworded by errata.yml: ${says}`);
    }
  }
  for (const { card, says } of fateCards()) for (const x of unquoted(section(card)?.split(/\nFAQ:|\nErrata:/)[0] ?? "", says)) console.log(`${card} unquoted: ${x}`);
  if (!theirs.size) console.log("The cards repo isn't beside this one, so nothing was compared with it.");
}
