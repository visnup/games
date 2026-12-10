import { score, unpack } from "kit/trees.ts";
import type { Campaign } from "./campaign.ts";
import { AMBITIONS } from "./cards.ts";
import { RESOURCES, SYSTEMS } from "./map.ts";
import model from "./packed/value.ts";

/** Each Fate's number in `features`, F1 to F24. */
const FATE = (id: string | null) => (id ? Number(id.slice(1)) : 0);

/** A seat's numbers at a chapter's end, for the campaign value model. */
export function features(c: Campaign, seat: number): number[] {
  const p = c.players[seat];
  const powers = c.players.map((q) => q.power);
  const others = powers.filter((_, s) => s !== seat);
  const best = Math.max(...others);
  let [ships, cities, ports] = [0, 0, 0];
  for (let s = 0; s < SYSTEMS; s++) {
    ships += c.fresh[s][seat] + c.damaged[s][seat];
    for (const b of c.buildings[s]) if (b?.owner === seat) b.kind === "city" ? cities++ : b.kind === "starport" && ports++;
  }
  const f = c.flagship[seat];
  const rivals = c.players.filter((q) => q.seat !== seat);
  const left = rivals.map((q) => c.objective[q.seat]);
  return [
    c.n,
    c.era,
    c.chapter,
    3 * (c.era - 1) + c.chapter,
    p.power,
    p.power - best,
    others.filter((x) => x > p.power).length,
    p.power - others.reduce((x, y) => x + y, 0) / others.length,
    c.objective[seat],
    FATE(c.fate[seat]),
    +!!c.regent[seat],
    +(c.first === seat),
    cities,
    ports,
    ships,
    p.slots.filter(Boolean).length,
    p.guild.length,
    p.lore.length,
    p.outrage.length,
    p.trophies.reduce((x, row) => x + row.reduce((a, b) => a + b, 0), 0),
    p.captives.reduce((x, k) => x + k, 0),
    f ? f.upgrades.filter(Boolean).length : -1,
    c.fate[seat] === "F11" ? c.hammers : -1,
    c.fate[seat] === "F11" ? c.broken.length : -1,
    c.fate[seat] === "F24" ? c.ties : -1,
    ...RESOURCES.map((r) => p.slots.filter((x) => x === r).length),
    c.favors[seat].reduce((x, k) => x + k, 0),
    c.favors.reduce((x, row) => x + row[seat], 0),
    ...AMBITIONS.map((a) => c.count(a, p) - Math.max(...rivals.map((q) => c.count(a, q)))),
    Math.min(...left),
    left.reduce((x, k) => x + k, 0) / left.length,
  ];
}

const forest = unpack(model);

/** A seat's chance of winning the campaign, out of 100, by the packed value model (`scripts/value.py`). */
export function value(c: Campaign, seat: number) {
  return 100 / (1 + Math.exp(-score(forest, features(c, seat))));
}
