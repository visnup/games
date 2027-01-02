import type { Action } from "../cards.ts";
import type { Game } from "../game.ts";
import { ordered } from "./order.ts";
import type { Cannot, Rule } from "./rule.ts";
import type { Printing } from "./rules.ts";

type Entry<G extends Game> = [string, Rule<G>];
/** The records in play for a player, and what rules have picked out of them. */
export type Held<G extends Game> = {
  ids: string[];
  records: Entry<G>[];
  ordered?: Entry<G>[];
  cannot?: Cannot<G>[];
  adds: Partial<Record<Action, NonNullable<Rule<G>["actions"]>[number][]>>;
  says: (unknown[] | undefined)[];
};
/** Everything a player's records come from, in the order the engine asks them. */
export type Sources = { leader?: string | null; lore: string[]; guild: { id: string }[]; laws?: string[]; abilities?: readonly string[]; empire?: readonly string[] };

const last: Partial<Record<Printing, Held<never>[]>> = {};

/** The seat that the Laws alone are looked up at. */
export const LAWS = 9;
/** A seat with no player, like the Empire's. */
export const NOBODY: Sources = { lore: [], guild: [] };

/** Whether `ids` are the cards of `from`. */
export function same(ids: string[], { leader, lore, guild, laws, abilities, empire }: Sources) {
  let i = 0;
  if (leader && ids[i++] !== leader) return false;
  for (let k = 0; k < lore.length; k++) if (ids[i++] !== lore[k]) return false;
  for (let k = 0; k < guild.length; k++) if (ids[i++] !== guild[k].id) return false;
  if (laws) for (let k = 0; k < laws.length; k++) if (ids[i++] !== laws[k]) return false;
  if (abilities) for (let k = 0; k < abilities.length; k++) if (ids[i++] !== abilities[k]) return false;
  return i + (empire?.length ?? 0) === ids.length;
}

/** The records of `from`, looked up again only when its cards differ from the last ones at `seat`, in any game. Two copies of a card are one record. */
export function held<G extends Game>(printing: Printing, seat: number, from: Sources, game: { print(id: string): Rule<G> | undefined }): Held<G> {
  const seats = (last[printing] ??= []) as Held<G>[];
  if (seats[seat] && same(seats[seat].ids, from)) return seats[seat];
  const ids = [...(from.leader ? [from.leader] : []), ...from.lore, ...from.guild.map((c) => c.id), ...(from.laws ?? []), ...(from.abilities ?? []), ...(from.empire ?? [])];
  const records = [...new Set(ids)].flatMap((id): Entry<G>[] => {
    const rule = game.print(id);
    return rule ? [[id, rule]] : [];
  });
  return (seats[seat] = { ids, records, adds: {}, says: [] });
}
export const inOrder = <G extends Game>(h: Held<G>) => (h.ordered ??= ordered(h.records));
/** Each part's place in a player's `says`. An array is quicker than an object that every part adds a key to. */
const PLACE = new Map<string, number>();
/** What the records say about `key`. */
export function saying<G extends Game, K extends keyof Rule<G>>(h: Held<G>, key: K) {
  let i = PLACE.get(key);
  if (i === undefined) PLACE.set(key, (i = PLACE.size));
  return (h.says[i] ??= h.records.flatMap(([, rule]) => (rule[key] === undefined ? [] : [rule[key]]))) as NonNullable<Rule<G>[K]>[];
}
/** What the records add to the standard action `a`. */
export const adding = <G extends Game>(h: Held<G>, a: Action) =>
  (h.adds[a] ??= saying(h, "actions")
    .flat()
    .filter((x) => x.as === a));
/** Everything the records say their holder cannot do, without the Empire's Laws that one of them always ignores. */
export const forbidden = <G extends Game>(h: Held<G>) =>
  (h.cannot ??= saying(h, "cannot")
    .flat()
    .filter(({ law }) => !law || !saying(h, "ignores").some((x) => !x.taxing && x.laws.includes(law))));
