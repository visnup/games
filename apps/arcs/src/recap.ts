import { Campaign } from "./campaign.ts";
import { type Ambition, AMBITIONS } from "./cards.ts";
import { capitalize, list, place, say } from "./describe.ts";
import type { Game } from "./game.ts";
import { name, RESOURCES } from "./map.ts";

/** What `recap` compares, for `you`. Everything here is public. */
export function look(g: Game, you: number) {
  const hurt = g.damaged.map((x) => [...x]);
  const fresh = g.fresh.map((x) => [...x]);
  return {
    chapter: g.chapter,
    // a Regent controls the Empire's systems only on their own turn, so those count as the Empire's
    control: fresh.map((x, s) => (g instanceof Campaign && x[g.E] ? g.E : g.controller(s))),
    fresh,
    hurt,
    ships: fresh.map((x, s) => x[you] + hurt[s][you]),
    buildings: g.buildings.map((bs) => bs.flatMap((b) => (b?.owner === you ? [{ kind: b.kind, damaged: b.damaged }] : []))),
    captives: g.players.map((p) => p.captives[you]),
    race: AMBITIONS.map((a) => (g.live(a) ? { places: g.places(a), markers: g.markers.filter((m) => m.box === a).map((m) => ({ ...m })), counts: g.players.map((p) => g.count(a, p.seat)) } : null)),
  };
}
export type Look = ReturnType<typeof look>;
/** Whether `seat`'s decision in `g` begins their turn, after `last`'s. The engine leads or follows for a player with one way to, so their turn can begin with an action. */
export const begins = (g: Game, seat: number, last?: number) => ["lead", "follow"].includes(g.stack.at(-1)?.t ?? "") || (g.turn?.seat === seat && seat !== last);
/** A player's turn: how it began, how it ended, and the engine's log lines of it. */
export type Took = { seat: number; from: Look; to: Look; lines: string[] };
/** `by` is whose turn did it. `ships` has everyone's ships in a system that changed control. `counts` has what everyone has for an ambition, and `markers` what's on it. `more` comes last. */
export type Line = {
  by: number;
  text: string;
  ambition?: Ambition;
  ships?: { seat: number; fresh: number; damaged: number }[];
  counts?: { seat: number; k: number; place: number }[];
  markers?: Game["markers"];
  more?: string;
};

const ORDINAL = ["none", "1st", "2nd", "3rd"];
const MISSED = /^note |^\d (gains no|places no|repairs nothing)\b/;
const total = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
const some = (n: number, one: string) => (n === 1 ? `your ${one}` : `${n} of your ${one}s`);

/** What `turns` changed for `you` that's easy to miss, as things stand after the last one: a line for each system that changed hands, however often it did. */
export function recap(turns: Took[], you: number, who: (s: number) => string, kit = false): Line[] {
  const now = turns.at(-1)?.to;
  if (!now) return [];
  const out: (Line & { turn: number })[] = [];
  // what each player did to you in each system
  const hits = new Map<string, { turn: number; by: number; foe?: number; s: number; destroyed: string[]; damaged: string[] }>();
  turns.forEach(({ seat: by, from: a, to: b, lines }, turn) => {
    const add = (text: string) => out.push({ turn, by, text });
    if (by === you) {
      for (const l of lines) if (MISSED.test(l) && (l.startsWith("note ") || +l[0] === you)) add(capitalize(say(l, who, kit)!.replace(`${who(you)} `, "")));
      return;
    }
    // your ships can also move on another's turn, as Predictive Sensors' do
    const said = (what: string, s: number) => lines.filter((l) => new RegExp(`^\\d (${what}) at ${name(s)}$`).test(l)).length;
    const killed = a.ships.map((_, s) => said(`destroys ${you}'s ship|hits ${you}'s damaged`, s));
    let unsaid = total(a.ships) - total(b.ships) - total(killed);
    const worse = total(b.hurt.map((x) => x[you])) > total(a.hurt.map((x) => x[you]));
    a.ships.forEach((_, s) => {
      const [destroyed, damaged]: [string[], string[]] = [[], []];
      const quiet = Math.max(0, Math.min(unsaid, a.ships[s] - b.ships[s] - killed[s]));
      unsaid -= quiet;
      const gone = killed[s] + quiet;
      const worn = worse ? said(`damages ${you}'s ship|hits ${you}'s fresh`, s) || b.hurt[s][you] - a.hurt[s][you] : 0;
      if (gone > 0) destroyed.push(some(gone, "ship"));
      else if (worn > 0) damaged.push(some(worn, "ship"));
      for (const kind of ["city", "starport"] as const) {
        const [was, is] = [a, b].map((x) => x.buildings[s].filter((y) => y.kind === kind));
        if (is.length < was.length) destroyed.push(`your ${kind}`);
        else if (is.filter((x) => x.damaged).length > was.filter((x) => x.damaged).length) damaged.push(`your ${kind}`);
      }
      if (!destroyed.length && !damaged.length) return;
      // in a campaign the Blight can do it on someone's turn
      const line = lines.find((l) => new RegExp(`^\\d (damages|destroys|hits) ${you}'s .* at ${name(s)}$`).test(l));
      const foe = line ? +line[0] : undefined;
      const hit = hits.getOrInsertComputed(`${foe} ${by} ${s}`, () => ({ turn, by, foe, s, destroyed: [], damaged: [] }));
      hit.turn = turn;
      hit.destroyed.push(...destroyed);
      hit.damaged.push(...damaged);
    });
    const stolen = Map.groupBy(
      lines.filter((l) => new RegExp(`^\\d steals .+ from ${you}$`).test(l)),
      (l) => +l[0],
    );
    for (const [thief, ls] of stolen) {
      const all = ls.map((l) => l.slice(9, -7));
      const what = [
        ...RESOURCES.flatMap((r) => (all.includes(r) ? [`${all.filter((x) => x === r).length} ${r}`] : [])),
        ...ls.filter((_, i) => !(RESOURCES as readonly string[]).includes(all[i])).map((l) => say(l, () => "", kit)!.replace(/^ ?steals | from $/gi, "")),
      ];
      add(`${who(thief)} stole your ${list(what)}`);
    }
    b.captives.forEach((k, by) => k > a.captives[by] && add(`${who(by)} captured ${some(k - a.captives[by], "agent")}`));
  });
  const did = (h: { destroyed: string[]; damaged: string[] }) => (["destroyed", "damaged"] as const).flatMap((verb) => (h[verb].length ? [`${verb} ${list(h[verb])}`] : []));

  const { from } = turns[0];
  const own = turns[0].seat === you;
  from.control.forEach((was, s) => {
    const is = now.control[s];
    const here = (x: Look) => x.ships[s] + x.buildings[s].length > 0;
    if (was === is || (was !== you && is !== you)) return;
    // you know where you moved
    if (own ? !here(from) || !here(now) : !here(from) && !here(now)) return;
    const turn = turns.findLastIndex((t) => t.from.control[s] !== t.to.control[s]);
    const by = turns[turn].seat;
    const key = `${by} ${by} ${s}`;
    const hit = is === by || is === null ? hits.get(key) : undefined;
    if (hit) hits.delete(key);
    const change = is === you ? `You ${own ? "took" : "gained"}` : own ? "You lost" : is === null ? `${who(by)} broke your` : `${who(is)} ${is === by ? "took" : "gained"}`;
    const ships = now.fresh[s].map((fresh, seat) => ({ seat, fresh, damaged: now.hurt[s][seat] })).filter((x) => x.fresh + x.damaged);
    out.push({
      turn,
      by,
      text: capitalize(`${change} control of ${place(s)}`),
      ...(hit && { more: did(hit).join(", ") }),
      ships: ships.sort((x, y) => y.fresh - x.fresh),
    });
  });
  for (const h of hits.values()) {
    const lost = [h.destroyed.length && `you lost ${list(h.destroyed)}`, h.damaged.length && `${list(h.damaged)} damaged`].filter(Boolean).join(", ");
    const text = h.foe === undefined ? lost : `${who(h.foe)} ${list(did(h))}`;
    out.push({ turn: h.turn, by: h.by, text: capitalize(`${text} at ${place(h.s)}`) });
  }

  // a chapter's end clears the ambitions
  const start = turns.findIndex((t) => t.from.chapter === now.chapter);
  if (start >= 0)
    AMBITIONS.forEach((ambition, i) => {
      const [was, is] = [turns[start].from.race[i], now.race[i]];
      if (!is) return;
      const [old, place] = [was?.places[you] ?? 0, is.places[you]];
      const more = is.markers.length > (was?.markers.length ?? 0);
      if (!more && old === place) return;
      const turn = turns.findLastIndex((t) => t.from.race[i]?.places[you] !== t.to.race[i]?.places[you] || t.from.race[i]?.markers.length !== t.to.race[i]?.markers.length);
      const moved = was && old !== place ? `: ${ORDINAL[old]} → ${ORDINAL[place]}` : !was && place ? `: ${ORDINAL[place]}` : "";
      const counts = is.counts.map((k, seat) => ({ seat, k, place: is.places[seat] })).filter((x) => x.k || x.seat === you);
      out.push({ turn, by: turns[turn].seat, text: `${capitalize(ambition)}${more ? ` declared${was ? " again" : ""}` : ""}${moved}`, ambition, counts: counts.sort((x, y) => y.k - x.k), markers: is.markers });
    });
  return out.sort((x, y) => x.turn - y.turn);
}
