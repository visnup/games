import { readFileSync } from "node:fs";
import { COURT } from "../court.ts";
import { CAMPAIGN_CARDS, FATE_CARDS } from "../fates.ts";
import { HALLS_CARDS } from "../halls.ts";
import { ARTIFACTS, SUPPORT, VAULTS_LEADERS, WEAPON_CARTEL, ZEALOTS } from "../artifacts.ts";
import KIT from "../kit.json" with { type: "json" };
import { LEADERS, LORE } from "../leaders.ts";
import { VAULTS_COURT } from "../vaults.ts";

/** The words on card `id` as the repo holds them: the campaign's print, or Campaign Kit One's. */
export function words(id: string, kit = false): string | undefined {
  if (kit) return (KIT as Record<string, { text: string } | undefined>)[id]?.text;
  return (
    (
      CAMPAIGN_CARDS.get(id) ??
      FATE_CARDS[id] ??
      HALLS_CARDS[id] ??
      [...COURT, ...VAULTS_COURT, WEAPON_CARTEL].find((c) => c.id === id) ??
      [...LORE, ...LEADERS, ...VAULTS_LEADERS, ...ZEALOTS, ...ARTIFACTS, ...SUPPORT].find((c) => c.id === id)
    )?.text ?? corpus(id)
  );
}
let parts: string[] | undefined;
/** Card `id`'s words in `rules/corpus.md`, or a numbered rule's, under a heading that ends with its ids. A two-sided card's front has an A after its id. A Fate's lore card has its words only there, and so has a card that the errata correct. */
export function corpus(id: string) {
  parts ??= readFileSync(new URL("../../rules/corpus.md", import.meta.url), "utf8").split(/\n(?=#{1,6} )/);
  if (/^[\d.]+$/.test(id)) {
    const rule = parts.find((p) => p.replace(/^#+ /, "").startsWith(`${id} `));
    return rule?.slice(rule.indexOf("\n") + 1);
  }
  // a Halls card's heading spells its id out, like "(SO Summit 03)"
  const [, set, number] = /^([A-Z]{2})(\d\d)$/.exec(id) ?? [];
  const part = parts.find((p) => new RegExp(`^#+ .*\\((?:(?:[A-Z0-9]+, )*${id}A?(?:, [A-Z0-9]+)*\\)\n|${set} [A-Za-z ]+ ${number}[,)])`).test(p));
  return part?.slice(part.indexOf("\n") + 1).split(/\nFAQ:|\n## /)[0];
}
/** The text under the heading `title` in `rules/corpus.md`, for a card with no id of its own. */
export function section(title: string) {
  corpus("");
  const part = parts!.find((p) => p.replace(/^#+ /, "").startsWith(`${title}\n`));
  return part?.slice(part.indexOf("\n") + 1);
}
/** Text without its markup, so that a quote matches however the card sets it. */
export const plain = (text: string) =>
  text
    .replace(/`symbol:(\w+)`/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
