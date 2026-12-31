/**
 * Writes `src/notes.json`: each card's errata and FAQ from the cards repo, by the id its image has, for the card previews.
 * Also writes `src/names.json`: each Blighted Reach card's name by id, for the cards the engine knows only by id.
 * Also writes `src/kit.json`: Campaign Kit One's cards by the id of the card each replaces, from `rules/kit-one.md`.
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

/** The kit's cards by their headings in the transcript. A Vox card's Fate set copies have ids of their own. */
const KIT: Record<string, string[]> = {
  "Populist Demands": ["CC11"],
  "Diplomatic Fiasco": ["CC13", "F410"],
  "Free States Revolt": ["CC14"],
  "Guild Conspiracy": ["CC12", "F105"],
  "Blight Looms": ["CC15", "F1311"],
  "Imperial Council in Session": ["AID01A"],
  "Imperial Council Decided": ["AID01B"],
  "Imperial Regent": ["AID06A"],
  "Regent Probate": ["PROBATE"],
  "Senior Regent": ["SENIOR"],
  Outlaw: ["AID06B"],
  "Guild Envoys Convene": ["AID02"],
  "Govern the Imperial Reach — A Policy of War": ["AID03"],
  "Govern the Imperial Reach — A Policy of Peace": ["AID04"],
  "Govern the Imperial Reach — A Policy of Escalation": ["AID05"],
  "Steward - Act I objective": ["F101B"],
  "Imperial Quorum": ["F113"],
  "Magnate - Act II objective": ["F312B"],
  Monopolies: ["F319"],
  "Stone-Speakers": ["F504"],
  "Admiral - Act I objective": ["F701B"],
  "Requisition Ships": ["F703"],
  "Rogue Admirals": ["F706", "F707"],
  "Spreading the Faith": ["F803"],
  "Uncovering Clues": ["F902"],
  "Hegemon - Act II objective": ["F1001B"],
  "Happy Hosts": ["F1012"],
  "Pirate - Act III objective": ["F1208B"],
  "Rumors of the Haven": ["F1211"],
  "Well of Empathy": ["F1403"],
  "Peace Dividends": ["F1510"],
  "Judge's Chosen": ["F2404"],
  // the new Fates' objectives and laws, which `HALLS_CARDS` doesn't hold
  "Councilor - Act I objective": ["CO01B"],
  "Council Seat": ["CO02"],
  "Policy Agreement": ["CO02B", "CO08B"],
  "Council Inquisitor": ["CO03"],
  "Councilor - Act II objective": ["CO07B"],
  "High Council Seat": ["CO08"],
  "Council Privilege": ["CO09"],
  "Institute Policy Regime": ["CO10"],
  "Imperial Protection": ["CO11"],
  "Imperial Surveillance": ["CO12"],
  "Imperial Celebration": ["CO13"],
  "Councilor - Act III objective": ["CO17B"],
  "Prime Council in Session": ["CO18"],
  "Prime Council Decided": ["CO18B"],
  "Prime Council Seat": ["CO19"],
  "Radical - Act I objective": ["RA01B"],
  "Free Cadres": ["RA02"],
  Solidarity: ["RA04"],
  "Radical - Act II objective": ["RA11B"],
  "Growing Discontent": ["RA13"],
  "Guild Revanchism": ["RA14"],
  "Radical - Act III objective": ["RA18B"],
  "Call the Congress": ["RA19"],
  "Reach Congress": ["RA21"],
  "Freestate Ambitions": ["RA22"],
  "Boss - Act II objective": ["BO01B"],
  Clashes: ["BO03"],
  "Boss - Act III objective": ["BO09B"],
  "The Mighty Do What they Will": ["BO10"],
  "Spymaster - Act II objective": ["SP01B"],
  "Comms Jamming": ["SP02"],
  Spies: ["SP03"],
  "Spymaster - Act III objective": ["SP09B"],
  "Socialite - Act II objective": ["SO01B"],
  "Dance Caller": ["SO02"],
  "The Grand Ball": ["SO03"],
  "An Invitation": ["SO06"],
  "Nectar Dealer": ["SO07"],
  "Socialite - Act III objective": ["SO11B"],
  "Dance Partners": ["SO12"],
  "Spotlight Tokens": ["SO13"],
  "Machine - Act III objective": ["MA01B"],
  "Machine Laws": ["MA02"],
  "Machine Age": ["MA03"],
  "Herald - Act III objective": ["HE01B"],
  "Herald of the Emperor": ["HE02"],
  "Herald of the Lowly": ["HE03"],
  "Herald of the Mighty": ["HE04"],
  "Herald of the Chosen": ["HE05"],
  "Herald of the Founders": ["HE06"],
  "The Herald's Duty": ["HE07"],
};
const kit: Record<string, { name: string; text: string }> = {};
for (const section of readFileSync(`${ARCS}rules/kit-one.md`, "utf8").split(/^### /m).slice(1)) {
  const [heading, ...lines] = section.split(/\n(?:##? [^]*)?/);
  const name = heading.replace(/ \([^()]*\)$/, "").replace("\\*R\\* ", "");
  const text = lines
    .filter((x) => x.trim() && !/^(Replaces |Its back |Back of |The footer on this back |A note on |The sheets print |\*\*\[objective\]|2 players: |\(Icons)/.test(x))
    .map((x) =>
      x
        .replace(/^- (?:» )?|^» /, "• ")
        .replace(/\[(objective|condition)\] ?/g, "")
        .replace(/ ?\*\*\*<THIS IS CHANGED!>\*\*\*/, "")
        .replace("[key][key]", "2 keys")
        .replace("[key]", "a key")
        .replace("<HIT>", "hit")
        .replace("[hexagon]", "⬡")
        .replace("[arrowhead]", "▲")
        .replace("[crescent]", "☾"),
    )
    .map((x) => x.replace(/ \*?\(icons: [^)]*\)|\(icons: .*\)$/i, ""))
    .join("\n");
  // the new Fates after the kit repeat some names
  for (const id of KIT[name] ?? []) kit[id] ??= { name: name.replace("Govern the Imperial Reach — ", ""), text };
}
const missing = Object.values(KIT)
  .flat()
  .filter((id) => !kit[id]?.text);
if (missing.length) throw new Error(`no kit text for ${missing.join(", ")}`);
writeFileSync(`${ARCS}src/kit.json`, JSON.stringify(kit) + "\n");
console.log(`${Object.keys(out).length} cards with notes`);
