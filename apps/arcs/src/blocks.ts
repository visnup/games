import type { Campaign } from "./campaign.ts";
import type { Rule } from "./cards/rule.ts";
import { RULES } from "./cards/rules.ts";
import { type Action, ACTIONS, type Ambition, SUITS } from "./cards.ts";
import { cardTitle, courtTitle, interest, list, named, place } from "./describe.ts";
import { type Choice, type Game, type Task } from "./game.ts";
import { LORE } from "./leaders.ts";

/** Why an option is gone: the card or rule, and a line for the board where `{1}` is seat 1's name. `before` has the kinds of option the ones it took would come before. */
export type Note = { id: string; text: string; before?: Choice["kind"][] };

type Block = {
  id: string;
  quote: string;
  /** Takes the card off `g`, a copy, or returns false when nobody it could stop holds it. */
  off: (g: Game, seat: number) => boolean;
  /** The options it takes. Without a leader, other abilities go too. */
  takes: (c: Choice) => boolean;
  /** The board's line, about the options that come back without it. `{who}` is whose they are, `{what}` the resources and cards, and `{where}` the systems. */
  note: string;
};

const steals = (c: Choice) => c.kind === "steal" || c.kind === "take";
const taxes = (c: Choice) => c.kind === "tax";
const each = (xs: string[]) => list([...new Set(xs)]);
/** What option `c` would take or use, in words. */
function what(g: Game, c: Choice) {
  if (c.kind === "steal") return g.loot(c.from, c.slot)!;
  if (c.kind === "take") return courtTitle(g, g.players[c.from].guild[c.card]);
  if (c.kind === "secure") return courtTitle(g, g.court[c.card].card);
  return c.kind === "prelude" ? named(g, c.card) : "";
}
/** A block's line for the options in `back`, one for each player they'd take from. */
const fill = (g: Game, note: string, back: Choice[]) =>
  [...Map.groupBy(back, (c) => ("from" in c && steals(c) ? c.from : -1))]
    .map(([from, cs]) =>
      note
        .replace("{who}", `{${from}}`)
        .replace("{what}", () => each(cs.map((c) => what(g, c))))
        .replace("{where}", () => each(cs.flatMap((c) => (c.kind === "tax" || c.kind === "battle" ? [place(c.system, g)] : [])))),
    )
    .join(" ");

/** Takes a lore card from `seat`'s Rivals. */
const unlearned = (id: string) => (g: Game, seat: number) => {
  let any = false;
  for (const p of g.players)
    if (p.seat !== seat && p.lore.includes(id)) {
      p.lore = p.lore.filter((x) => x !== id);
      any = true;
    }
  return any;
};
/** Takes `seat`'s leader. */
const unled = (id: string) => (g: Game, seat: number) => {
  if (g.players[seat].leader !== id) return false;
  g.players[seat].leader = null;
  return true;
};

/**
 * What takes options away without a trace, in the base game and Leaders & Lore. `blocked` finds what each one
 * takes by asking the engine again without it, so the engine alone decides.
 */
export const BLOCKS: Block[] = [
  {
    id: "BC22",
    quote: "Rivals cannot steal your resources and other Guild cards.",
    off: (g, seat) => {
      let any = false;
      for (const p of g.players)
        if (p.seat !== seat)
          p.guild = p.guild.map((c) => {
            if (c.id !== "BC22") return c;
            any = true;
            return { ...c, id: "" };
          });
      return any;
    },
    takes: steals,
    note: "{who}'s {what} protected by Sworn Guardians.",
  },
  { id: "L21", quote: "Rivals cannot steal resources from you that are the same as resources they have already.", off: unlearned("L21"), takes: steals, note: "{who}'s {what} protected by Keeper's Trust." },
  { id: "L22", quote: "Rivals cannot steal Guild cards from you while you have any resources of the same type.", off: unlearned("L22"), takes: steals, note: "{who}'s {what} protected by Keeper's Solidarity." },
  {
    id: "8.1.2",
    quote: "You cannot use Prelude actions on cards that you secured from the Court in the same Prelude.",
    off: (g, seat) => {
      if (g.turn?.seat !== seat || !g.turn.prelude || !g.turn.secured.length) return false;
      g.turn = { ...g.turn, secured: [] };
      return true;
    },
    takes: (c) => c.kind === "prelude" && !c.empty,
    note: "{what}: secured this turn. Use it next turn.",
  },
  {
    id: "LEAD07",
    quote: "To **declare an ambition**, you must give 1 Guild card to your Rival with the least Power.",
    off: unled("LEAD07"),
    takes: (c) => c.kind === "lead" && c.declare !== null,
    note: "Generous: you need a Guild card to give before you can declare.",
  },
  {
    id: "LEAD08",
    quote: "You cannot **secure** Guild cards with only 1 Loyal agent on them.",
    off: unled("LEAD08"),
    takes: (c) => c.kind === "secure",
    note: "Paranoid: you need 2 agents to secure {what}.",
  },
  {
    id: "LEAD04",
    quote: "You cannot **tax** cities that you do not control.",
    off: unled("LEAD04"),
    takes: taxes,
    note: "Callow: you can't tax your city at {where} without control.",
  },
  { id: "LEAD13", quote: "You cannot **tax** Loyal cities.", off: unled("LEAD13"), takes: taxes, note: "Principled: you can't tax your own cities." },
];

/** What a battle or a tax in a campaign would do to a Rival. */
const rivals = (g: Game) => (c: Choice) => (c.kind === "battle" && c.defender < g.n) || (c.kind === "tax" && (g.buildings[c.system][c.slot]?.owner ?? g.n) < g.n);
const any = () => true;
/** Campaign rules that no record's `cannot` holds. Each is off once its method on the copy says no. */
const RULED: (Omit<Block, "off" | "quote" | "takes"> & { off: (g: Campaign) => boolean | void; takes?: Block["takes"] })[] = [
  {
    id: "F216",
    off: (g) => g.armistice() && void (g.armistice = () => false),
    note: "Armistice: Members of the Commonwealth can't harm each other or Free buildings.",
  },
  {
    id: "F1615",
    off: (g) => g.fresh.some((_, s) => g.feasting(s)) && void (g.feasting = () => false),
    note: "Feast Day: players can't harm each other in Fiefs.",
  },
  {
    id: "F1508",
    off: (g) => g.peace.includes(true) && void (g.peace = g.peace.map(() => false)),
    note: "Ceasefires: you need a Weapon to harm anything in a cluster at Peace.",
  },
  {
    id: "F326A",
    off: (g) => g.magnate() >= 0 && void (g.closed = () => false),
    takes: taxes,
    note: "Closed Economy: you need the matching Monopoly to tax at {where}.",
  },
  {
    id: "F1618",
    off: (g) => g.courts.length > 0 && void (g.peer = () => true),
    takes: (c) => c.kind === "influence" || c.kind === "secure",
    note: "Feudal Courts: only a Lord or Vassal of its Fief can influence or secure a card with a Court token.",
  },
];
/** The blocks that the cards in play put on `seat`, from their records. Games on an engine without records have none. */
function recorded(g: Game, seat: number): Block[] {
  if (!g.records || !g.cannot) return [];
  const known = new Set(BLOCKS.map((b) => b.id));
  const out: Block[] = [];
  for (const [id, { cannot }] of g.records(seat) as [string, Rule][])
    for (const bar of known.has(id) ? [] : (cannot ?? [])) {
      // the Presence and Movement Laws would say so in every system
      if (bar.law && bar.law !== "truce") continue;
      const quotes = [bar.says].flat();
      const says = quotes.find((x) => x.startsWith("You cannot")) ?? quotes[0];
      out.push({
        id,
        quote: says,
        off(copy) {
          const was = copy.cannot;
          copy.cannot = (q) => was.call(copy, q).filter((x) => (x as unknown) !== bar);
          return true;
        },
        takes: bar.law ? rivals(g) : any,
        note: bar.law ? "Truce Law: Regents can't battle or tax each other at {where}." : `${cardTitle(id)}: ${says[0].toLowerCase()}${says.slice(1)}`,
      });
    }
  for (const q of g.players)
    for (const [id, { guards }] of q.seat === seat ? [] : g.records(q.seat))
      if (guards && !known.has(id))
        out.push({
          id,
          quote: [guards.says].flat()[0],
          off(copy) {
            const was = copy.says;
            copy.says = ((of: number, key: "guards") => was.call(copy, of, key).filter((x) => x !== guards)) as typeof was;
            return true;
          },
          takes: steals,
          note: `{who}'s {what} protected by ${cardTitle(id)}.`,
        });
  if ("era" in g) for (const { off, ...x } of RULED) out.push({ quote: "", takes: any, ...x, off: (copy) => off(copy as Campaign) !== false });
  return out;
}

/** Why the Guild cards that add to `seat`'s actions, or to its Surpass or Pivot, offer nothing now. */
function idle(g: Game, seat: number, task: Task): Note[] {
  const p = g.players[seat];
  const { turn } = g;
  if (turn?.seat !== seat) return [];
  const notes: Note[] = [];
  const allowed = task.t === "free" && !task.bare && !task.paired ? task.allowed : task.t === "act" && turn.pips > 0 ? g.allowed(turn) : [];
  const after = (a: Action) => allowed.slice(allowed.indexOf(a) + 1);
  if (g.has(p.seat, "BC25") && task.t === "act" && (turn.mode === "surpass" || turn.mode === "pivot") && turn.prelude && !turn.spent.length && !turn.preludes && !turn.secured.length) {
    const card = g.played.findLast((x) => x.seat === seat && x.up)?.card;
    // a declaration from the Bards themselves leaves the lead card's number alone
    const text = g.declared
      ? !g.leadNumber && "an ambition is already declared this round."
      : card && !g.declarables(card).length
        ? `your ${card.number} has no ambition to declare.`
        : !g.placeable(seat) && "no ambition markers left to declare with.";
    if (text) notes.push({ id: "BC25", text: `Galactic Bards: ${text}`, before: (g.options(task) ?? []).map((c) => c.kind) });
  }
  if (g.has(p.seat, "BC14") && allowed.includes("battle")) {
    const weapons = g.weapons(p);
    const short = g.court.map(({ card, agents }) => ({ card, rivals: agents.reduce((k, x, o) => (o === seat ? k : k + x), 0) })).filter(({ rivals }) => rivals && rivals >= weapons);
    const least = Math.min(...short.map(({ rivals }) => rivals));
    const cards = each(short.flatMap(({ card, rivals }) => (rivals === least ? [courtTitle(g, card)] : [])));
    if (short.length) notes.push({ id: "BC14", text: `Court Enforcers: you need ${least + 1} weapon to capture agents from ${cards}. You have ${weapons}.`, before: after("battle") });
  }
  if (g.has(p.seat, "BC23") && allowed.includes("tax")) {
    const trades = (g.options(task) ?? []).filter((c) => c.kind === "trade");
    g.buildings.forEach((bs, system) => {
      const r = g.planet(system);
      if (!r || !g.controls(system, seat)) return;
      bs.forEach((b, slot) => {
        if (b?.kind !== "city" || b.owner === seat || b.owner >= g.n || trades.some((c) => c.system === system && c.slot === slot)) return;
        const lacks = !g.usable(b.owner).some((x) => x.r === r);
        if (!lacks && !g.usable(seat).length) return;
        notes.push({ id: "BC23", text: `Elder Broker: no trade at ${place(system, g)}. {${b.owner}} ${lacks ? `has no ${r}` : "already has every resource you could give"}.`, before: after("tax") });
      });
    });
  }
  return notes;
}

/** What each of `BLOCKS`, and each card in play, takes from `seat`'s options for `task`, the first ones off for the rest. */
export function blocked(g: Game, seat: number, task: Task): Note[] {
  const copy = g.clone();
  const notes: Note[] = [];
  let had = new Set((copy.options(task) ?? []).map((c) => JSON.stringify(c)));
  for (const { id, off, takes, note } of [...BLOCKS, ...recorded(g, seat)]) {
    if (!off(copy, seat)) continue;
    const now = copy.options(task) ?? [];
    const back = now.filter((c) => takes(c) && !had.has(JSON.stringify(c)));
    if (back.length) notes.push({ id, text: fill(g, note, back), before: now.slice(now.indexOf(back[0])).flatMap((c) => (takes(c) ? [] : [c.kind])) });
    had = new Set(now.map((c) => JSON.stringify(c)));
  }
  return [...notes, ...idle(g, seat, task)];
}

const rob = (seat: number, what: Extract<Task, { t: "rob" }>["what"]): Task => ({ t: "rob", seat, what, n: 1, optional: false });

/** Whether discarding `card` steals nothing, and why. Engines until 2026-12-29 offer it whenever a Rival has something. */
function robbed(g: Game, seat: number, card: string): Note[] | null {
  const what = card === "BC20" ? "any" : RULES[card]?.supply?.of;
  if (!what) return null;
  const copy = g.clone();
  // a Cartel's supply counts as its holder's until it's gone (Keeper's Trust)
  copy.drop(seat, card);
  if (copy.options(rob(seat, what))) return null;
  const notes = blocked(copy, seat, rob(seat, what));
  return notes.length ? notes : [{ id: card, text: `nobody else has ${what === "any" ? "anything to steal" : what}.` }];
}

/** Whether `c` brings no more than a smaller count of an Interest, or than only discarding the card. */
export function surplus(g: Game, seat: number, c: Choice) {
  if (c.kind !== "prelude" || c.empty) return false;
  const most = interest(g, seat, c.card);
  return most ? c.count! > most.got + most.stolen : !!robbed(g, seat, c.card);
}

const UNIONS: Record<string, string> = { BC04: "Administration", BC05: "Construction", BC10: "Mobilization", BC11: "Aggression" };

/** Why an option brings less than it could, or nothing. */
export function why(g: Game, seat: number, c: Choice): Note[] {
  if (c.kind === "build") {
    const by = g.controller(c.system);
    const damaged = by !== null && g.hostile(c.system, seat) && !(c.piece === "ship" && g.players[seat].lore.includes("L05"));
    return damaged ? [{ id: "7.2.2", text: `Damaged at ${place(c.system, g)}: {${by}} controls.` }] : [];
  }
  if (c.kind === "secure" && g.court[c.card]?.card.id === "BC29") {
    const cities = g.buildings.some((bs, s) => g.controller(s) === seat && bs.some((b) => b?.kind === "city" && !g.ownerless(b.owner)));
    const text = !cities ? "you control no city to return" : g.initiative === seat ? "you can't seize, since you have the initiative" : g.seized !== null ? "you can't seize, since someone already has this round" : null;
    return text ? [{ id: "BC29", text: `Song of Freedom: ${text}.` }] : [];
  }
  if (c.kind === "prelude") {
    const most = interest(g, seat, c.card);
    const short = most?.scarce ? [{ id: c.card, text: `${g.supply[most.r]} ${most.r} in supply.` }, ...blocked(g, seat, rob(seat, most.r))] : [];
    if (!c.empty) return short;
    const name = named(g, c.card);
    if (UNIONS[c.card]) return g.preludes(seat).some((o) => o.kind === "prelude" && o.card === c.card && !o.empty) ? [] : [{ id: c.card, text: `${name}: no face-up ${UNIONS[c.card]} card to take.` }];
    const notes = most && !(most.got + most.stolen) ? short : (robbed(g, seat, c.card) ?? []);
    return notes.map((n, i) => (i ? n : { ...n, text: `${name}: ${n.text}` }));
  }
  if (c.kind === "spend" && c.empty) {
    const p = g.players[seat];
    const turn = g.turn!;
    if (p.outrage.includes(c.as) && !g.loyal(seat, c.as)) return [{ id: "7.7.4.1.1", text: `${c.as} is Outraged.` }];
    if (c.as === "relic") return [{ id: "relic", text: "Secure requires the most agents on a Court card." }];
    if (c.as === "weapon" && turn.weapon) return [{ id: "weapon", text: "You already spent a weapon to battle." }];
    if (c.as === "weapon" && ACTIONS[turn.suit].includes("battle")) return [{ id: "weapon", text: `${SUITS.includes(turn.suit) ? turn.suit[0].toUpperCase() + turn.suit.slice(1) : turn.suit} already lets you battle.` }];
  }
  return [];
}

/** Why no raid dice can go at `defender` in `system`. */
export function noRaid(g: Game, system: number, defender: number): Note | null {
  const here = g.buildings[system].filter((b) => b && (b.owner === defender || g.ownerless(b.owner)));
  if (g.knows(defender, "L05") && here.some((b) => b!.owner === defender && b!.kind === "starport" && !b!.damaged)) return { id: "L05", text: `{${defender}} has Hidden Harbors` };
  if (!here.length && g.buildings.some((bs) => bs.some((b) => b?.owner === defender))) return { id: "7.7.1.3.1", text: `{${defender}} has no building here` };
  return null;
}

/** After the log's `line` of a battle's roll, why its keys steal nothing. */
export function unpaid(g: Game, line: string): string[] {
  const keys = +(line.match(/^\d battles .*"key":(\d+)/)?.[1] ?? 0);
  if (!keys || g.ownerless(g.battle!.defender)) return [];
  const task: Task = { t: "raid", keys };
  if (g.options(task)) return [];
  const { attacker, defender } = g.battle!;
  const notes = blocked(g, attacker, task);
  return notes.length ? notes.map((n) => n.text.replace(/\.$/, "")) : [`{${defender}} has nothing that ${keys} key${keys > 1 ? "s" : ""} can steal`];
}

/** The ambition that lore card `id` waits for, while nobody has declared it. */
export function asleep(g: Game, id: string): Ambition | null {
  const a = LORE.find((c) => c.id === id)
    ?.text.match(/While (\w+) is declared/)?.[1]
    .toLowerCase() as Ambition | undefined;
  return a && !g.live(a) ? a : null;
}
