/**
 * Writes `src/notes.json`: each card's errata and FAQ from the cards repo, by the id its image has, for the card previews.
 * Also writes `src/names.json`: each Blighted Reach card's name by id, for the cards the engine knows only by id.
 * `node scripts/notes.ts`
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "yaml";

const ARCS = new URL("..", import.meta.url).pathname;
const CARDS = `${ARCS}../../../buriedgiantstudios/cards/content`;
const read = <T>(path: string): T => parse(readFileSync(path, "utf8"));
const clean = (text: string) =>
  text
    .replace(/\$link:([^$]+)\$/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

type Card = { id: string; name: string };
type Note = { card?: string; cards?: string[]; faq?: { q: string; a: string }[]; errata?: { text: string }[] };
const ids = new Map<string, string[]>();
for (const set of ["arcsbasegame", "leaders-lore", "blightedreach"])
  for (const c of read<Card[]>(`${CARDS}/card-data/arcs/en-US/${set}.yml`)) {
    const id = c.id.replace(/^ARCS-/, "");
    for (const key of [c.name, c.id]) ids.set(key, [...(ids.get(key) ?? []), id]);
  }

const out: Record<string, { errata?: string[]; faq?: [string, string][] }> = {};
for (const kind of ["errata", "faq"] as const)
  for (const block of read<Note[]>(`${CARDS}/${kind}/arcs/en-US.yml`))
    for (const card of block.cards ?? [block.card!])
      for (const id of ids.get(card) ?? []) {
        const notes = (out[id] ??= {});
        if (kind === "errata") (notes.errata ??= []).push(...block.errata!.map((e) => clean(e.text)));
        else (notes.faq ??= []).push(...block.faq!.map((e): [string, string] => [clean(e.q), clean(e.a)]));
      }
writeFileSync(`${ARCS}src/notes.json`, JSON.stringify(out) + "\n");
const names = Object.fromEntries(read<Card[]>(`${CARDS}/card-data/arcs/en-US/blightedreach.yml`).map((c) => [c.id.replace(/^ARCS-/, ""), c.name]));
writeFileSync(`${ARCS}src/names.json`, JSON.stringify(names) + "\n");
console.log(`${Object.keys(out).length} cards with notes`);
