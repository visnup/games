import { type Action, AMBITIONS, type Ambition, type Card, deck, FAITHFUL } from "./cards.ts";
import type { Court } from "./court.ts";
import { CAMPAIGN_COURT, COUNCIL, DEMAND, FATE_CARDS, FATES, GOVERN, type Govern, LORE_COURT } from "./fates.ts";
import { AGENT, CITY, type Choice, face, Game, type Player, type Policy, RAID, same, SHIP, shuffle, STARPORT, type Target, type Task } from "./game.ts";
import { cluster, name, RESOURCES, type Resource, SYSTEMS, TYPE } from "./map.ts";

/** A Negotiation action in a Summit: what one player does for a Rival. */
export type Deal =
  | { a: "cede"; system: number; piece: Target }
  | { a: "delegate"; card: number }
  | { a: "favor" }
  | { a: "captive"; of: number }
  | { a: "trophy"; of: number; k: number }
  | { a: "owed"; of: number }
  | { a: "resource"; slot: number }
  | { a: "league"; k: number }
  | { a: "invite" };

export type CampaignChoice =
  | { kind: "fate"; fate: string }
  | { kind: "settle"; system: number; piece: "city" | "starport" }
  | { kind: "event"; card: Card }
  | { kind: "summit" }
  | { kind: "resolve"; what: "crises" | "edicts" }
  | { kind: "loot"; resource: Resource }
  | { kind: "petition" }
  | { kind: "leave" }
  | { kind: "revive" }
  | { kind: "force"; from: number; deal: Deal }
  | { kind: "offer"; to: number; deal: Deal | null }
  | { kind: "ask"; deal: Deal | null }
  | { kind: "answer"; accept: boolean }
  | { kind: "enforce" }
  | { kind: "policy"; policy: Govern }
  | { kind: "demand"; resource: Resource }
  | { kind: "claim"; what: "captive" | "trophy"; of: number; k: number }
  | { kind: "exile" }
  | { kind: "requisition"; system: number }
  | { kind: "plunder" }
  | { kind: "place"; card: number }
  | { kind: "drop"; card: number }
  | { kind: "purge"; cluster: number }
  | { kind: "parade"; system: number }
  | { kind: "export"; slots: number[] }
  | { kind: "spy"; to: number; card: Card }
  | { kind: "hand"; card: Card }
  | { kind: "teach"; card: number }
  | { kind: "awaken" }
  | { kind: "golem"; golem: number }
  | { kind: "smite"; system: number }
  | { kind: "lodge"; to: number }
  | { kind: "snatch"; golem: number }
  | { kind: "hush" }
  | { kind: "recover"; card: number }
  | { kind: "foundry"; system: number; piece: "fresh" | "damaged" };

export type CampaignTask =
  | { t: "fate"; seat: number }
  | { t: "fateSetup"; seat: number }
  | { t: "regent" }
  | { t: "settle"; seat: number }
  | { t: "fill" }
  | { t: "council"; seat: number }
  | { t: "event"; seat: number }
  | { t: "call"; seat: number }
  | { t: "crown"; seat: number }
  | { t: "loot"; seat: number }
  | { t: "choose"; seat: number }
  | { t: "dice"; seat: number }
  | { t: "order"; seat: number; left: boolean; revived: boolean }
  | { t: "talks"; seat: number; passes: number; made: number[] }
  | { t: "ask"; seat: number; to: number; give: Deal | null }
  | { t: "answer"; seat: number; from: number; give: Deal | null; get: Deal | null }
  | { t: "crises"; seat: number; rolled: boolean }
  | { t: "vox"; seat: number; card: Court }
  | { t: "fiasco"; seat: number }
  | { t: "anthem"; seat: number }
  | { t: "agents"; seat: number; n: number }
  | { t: "looms"; seat: number }
  | { t: "edicts" }
  | { t: "envoys" }
  | { t: "govern"; seat: number }
  | { t: "demand"; seat: number; from: number }
  | { t: "imperial"; seat: number }
  | { t: "requisition"; seat: number }
  | { t: "intermission" }
  | { t: "parade"; seat: number }
  | { t: "defect"; seat: number }
  | { t: "league"; seat: number; n: number }
  | { t: "foundries"; seat: number; used: number[] }
  | { t: "inform"; seat: number; to: number }
  | { t: "golemAct"; seat: number; golem: number }
  | { t: "lodge"; seat: number; golem: number }
  | { t: "speakers"; seat: number };

/** Proposals a player may make in one Summit's Negotiations. */
const PROPOSALS = 3;
const AUTHORITY: Court = {
  id: "F102",
  name: "Imperial Authority",
  kind: "lore",
  text: "***Bury this if you're an Outlaw.***\n \nYou may **tax *any*** cities controlled by the Empire like they are Loyal, ignoring the Empire's Presence and Truce Laws. *(Don't take Captives.)*",
};
/** The cards tied for the highest number in `hand`. Event cards have no number. */
function highest(hand: readonly Card[]) {
  const cards = hand.filter((c) => !c.event);
  const top = Math.max(...cards.map((c) => c.number));
  return cards.filter((c) => c.number === top);
}
const GOLEMS = ["Warrior", "Protector", "Seeker", "Harvester"];
/** Guild cards' new actions, which Guild Overseers limits. */
const GUILD_ACTIONS = ["manufacture", "synthesize", "pressgang", "execute", "abduct", "trade"];
/** The resources an ambition counts, for the Partisan. */
const COUNTS: Record<Ambition, readonly Resource[]> = { tycoon: ["material", "fuel"], tyrant: [], warlord: ["weapon"], keeper: ["relic"], empath: ["psionic"] };
const EVENT = (i: number): Card => ({ suit: "administration", number: -1 - i, pips: 0, event: true });
const box = (r: Resource): Ambition => (r === "material" || r === "fuel" ? "tycoon" : r === "weapon" ? "warlord" : r === "relic" ? "keeper" : "empath");

/**
 * The Blighted Reach campaign's first Act. Imperial ships, Blight and Free buildings sit in the
 * same arrays as players' pieces, as seats `E`, `B` and `F` past the players.
 */
export class Campaign extends Game {
  era = 1;
  /** The Empire's, the Blight's and the Free States' seats. */
  E: number;
  B: number;
  F: number;
  /** Pieces in the general supply. Free buildings past the supply are proxies, so these can go below 0. */
  imperial = 15;
  blight = 24;
  freeCities = 28;
  freeStarports = 14;
  /** The two Imperial clusters of setup. */
  clusters: number[];
  regent: boolean[];
  /** The First Regent's seat, and the Imperial Trust on their tile. */
  first: number | null = null;
  trust: Resource[] = [];
  /** Favors: `favors[holder][owner]` agents of `owner` on `holder`'s Fate card. */
  favors: number[][];
  /** The 2 Fates each seat drew, then the one they chose. */
  offered: string[][];
  fate: (string | null)[];
  /** Each objective marker's space on the Power track. 0 is complete. */
  objective: number[];
  /** Whether the Imperial Council is In Session, and whose played card it's tucked under. */
  session = true;
  tucked: number | null = null;
  /** Event cards played this round. */
  events = 0;
  /** Govern the Imperial Reach's Policies, the one in force first. */
  govern: Govern[];
  /** The event and number dice as last rolled: a planet ID symbol 1 to 3, the Edict icon, and a cluster. */
  rolled = { symbol: 1, edict: false, cluster: 0 };
  /** Court cards scrapped. */
  scrapped: Court[] = [];
  /** Imperial ships moving with the Loyal ships in the hop under way, and a Catapult's limit on them. */
  moving = 0;
  cap: [number, number] | null = null;
  warlord = false;
  /** Fate cards gained in setup, which the Court deck's count grows by. */
  issued = 0;
  /** Resources on Merchant League. */
  league: Resource[] = [];
  /** Whether Summit Negotiations are under way, and the Favors and resources the Magnate gave each Rival in them. */
  talking = false;
  lent: number[] = [];
  /** Whether Informants spied this turn. */
  spied = false;
  /** Cards attached to Court cards. */
  attachments: { under: Court; card: Court }[] = [];
  /** The Faithful action card stack by number, the top card last. */
  faith: number[] = [];
  /** Faithful cards in the action deck, by number, and base action cards scrapped from it. */
  joined: number[] = [];
  burned: Card[] = [];
  /** The Golems: Warrior, Protector, Seeker and Harvester. Each is in a system or with a seat. */
  golems: { awake: boolean; system: number | null; seat: number | null }[] = [];

  constructor(o: { players: number; rng: () => number; policies?: Policy | Policy[]; first?: number; fates?: string[]; log?: (line: string) => void }) {
    super({ players: o.players, rng: o.rng, policies: o.policies, first: o.first, setup: { name: "Campaign", blocked: [], seats: [] }, log: o.log });
    const n = this.n;
    const rng = this.rng;
    [this.E, this.B, this.F] = [n, n + 1, n + 2];
    this.fresh = Array.from({ length: SYSTEMS }, () => Array(n + 3).fill(0));
    this.damaged = Array.from({ length: SYSTEMS }, () => Array(n + 3).fill(0));
    for (const p of this.players) p.trophies = Array.from({ length: n + 3 }, () => [0, 0, 0, 0]);
    this.regent = Array(n).fill(true);
    this.favors = Array.from({ length: n }, () => Array(n).fill(0));
    this.fate = Array(n).fill(null);
    this.objective = Array(n).fill(0);

    const cc = shuffle(CAMPAIGN_COURT, rng);
    this.court = [COUNCIL, ...cc.splice(0, n === 2 ? 3 : 4)].map((card) => ({ card, agents: Array(n).fill(0) }));
    this.courtDeck = shuffle([...cc, ...shuffle(LORE_COURT, rng).slice(0, n)], rng);
    this.courtDiscard = [];
    this.govern = shuffle(GOVERN, rng);

    const c = Math.floor(rng() * 6);
    this.clusters = [c, (c + 1) % 6];
    const symbol = 1 + Math.floor(rng() * 3);
    for (let s = 0; s < SYSTEMS; s++) {
      if (this.clusters.includes(cluster(s))) {
        this.fresh[s][this.E] = 1;
        this.imperial--;
        const r = TYPE[s];
        if (n === 2 && r) {
          this.supply[r]--;
          this.neutral![box(r)]++;
        }
        continue;
      }
      this.damaged[s][this.B] = 1;
      this.blight--;
      if (s % 4 === symbol) this.free(s, "city");
    }

    const fates = shuffle(
      FATES.filter((f) => READY.includes(f.id)),
      rng,
    ).map((f) => f.id);
    // 2 Fates each, or 1 while too few are ready
    const k = fates.length >= 2 * n ? 2 : 1;
    this.offered = this.players.map((_, seat) => (o.fates ? [o.fates[seat]] : fates.slice(seat * k, seat * k + k)));
    const order = this.order();
    const each = (t: (seat: number) => Task) => [...order].reverse().map(t);
    this.stack = [
      { t: "chapter" },
      { t: "fill" },
      ...order.map((seat): Task => ({ t: "settle", seat })),
      ...each((seat) => ({ t: "settle", seat })),
      { t: "regent" },
      ...each((seat) => ({ t: "fateSetup", seat })),
      ...each((seat) => ({ t: "fate", seat })),
    ];
  }

  clone(): Campaign {
    const g = super.clone() as Campaign;
    g.clusters = this.clusters.slice();
    g.regent = this.regent.slice();
    g.trust = this.trust.slice();
    g.favors = this.favors.map((f) => f.slice());
    g.offered = this.offered.map((f) => f.slice());
    g.fate = this.fate.slice();
    g.objective = this.objective.slice();
    g.govern = this.govern.slice();
    g.rolled = { ...this.rolled };
    g.scrapped = this.scrapped.slice();
    g.league = this.league.slice();
    g.lent = this.lent.slice();
    g.attachments = this.attachments.slice();
    g.faith = this.faith.slice();
    g.joined = this.joined.slice();
    g.burned = this.burned.slice();
    g.golems = this.golems.map((x) => ({ ...x }));
    return g;
  }

  // Reading the board

  cards(): readonly Card[] {
    return [...deck(this.n).filter((c) => !this.burned.some((x) => same(x, c))), ...Array.from({ length: this.n === 4 ? 3 : 2 }, (_, i) => EVENT(i)), ...this.joined.map((k) => FAITHFUL[k - 1])];
  }
  /** `hand` with each Faithful card on both its sides. */
  sides(hand: Card[]): Card[] {
    return hand.flatMap((c) => (c.faithful ? [c, { ...c, suit: c.suit === "zeal" ? ("wisdom" as const) : ("zeal" as const) }] : [c]));
  }
  /** `t`'s options with `seat`'s Faithful cards playable on either side. */
  eitherSide(seat: number, t: Task) {
    const p = this.players[seat];
    const hand = p.hand;
    p.hand = this.sides(hand);
    const out = super.options(t);
    p.hand = hand;
    return out;
  }
  /** `seat` draws the Faithful card `card` stands for into their hand. */
  draw(seat: number, card: Court) {
    const k = +card.id.slice(5);
    this.joined.push(k);
    this.issued--;
    this.players[seat].hand.push(FAITHFUL[k - 1]);
  }
  /** The seat with Golem Hearth, or -1. */
  hearth() {
    return this.players.findIndex((p) => p.lore.includes("F503"));
  }
  /** A Golem a Rival of the Hearth's holder has fills one of their resource slots. */
  open(p: Player) {
    const held = p.lore.includes("F503") ? 0 : (this.golems?.filter((g) => g.seat === p.seat).length ?? 0);
    return Math.max(0, super.open(p) - held);
  }
  /** A Golem's raid cost: 2 keys on Golem Hearth, or the cost of the slot it fills, the rightmost open one. */
  ransom(seat: number) {
    return seat === this.hearth() ? 2 : RAID[super.open(this.players[seat]) - 1];
  }
  /** The damaged ships the Warrior Golem destroys for `seat` in `s`, by owner. The Truce Law still binds a Regent. */
  smites(seat: number, s: number) {
    const safe = this.regent[seat] && this.fleet(s) > 0;
    const out: number[] = [];
    for (let owner = 0; owner <= this.n; owner++) {
      if (!this.damaged[s][owner]) continue;
      if (owner === this.E ? this.regent[seat] : owner !== seat && safe && this.regent[owner]) continue;
      out.push(owner);
    }
    return out;
  }
  /** `seat` takes Golem `i`. */
  receive(seat: number, i: number) {
    const g = this.golems[i];
    [g.system, g.seat] = [null, seat];
    this.fit(seat);
  }
  is() {
    return false;
  }
  knows(seat: number, lore: string) {
    return seat < this.n && super.knows(seat, lore);
  }
  /** Imperial ships in `s`, fresh and damaged. */
  fleet(s: number) {
    return this.fresh[s][this.E] + this.damaged[s][this.E];
  }
  /** Whether a law of the Empire doesn't bind `seat`. */
  ignores(seat: number, law: "presence" | "movement" | "truce") {
    return law !== "truce" && this.has(this.players[seat], "F702");
  }
  /** Merchant League's frozen resources count as resources its holder has. */
  holding(p: Player, r: Resource) {
    return super.holding(p, r) + (this.has(p, "F302") ? this.league.filter((x) => x === r).length : 0);
  }
  /** Whether `seat` is in first or second place for a declared ambition. */
  placing(seat: number) {
    return this.markers.some((m) => m.box && this.places(m.box)[seat] > 0);
  }
  /** Whether `seat` is winning a declared ambition. */
  winning(seat: number) {
    return this.markers.some((m) => m.box && this.places(m.box)[seat] === 1);
  }
  /** The Presence Law: whether `seat`, a Regent, may act with the Imperial ships in `s`. */
  commands(seat: number, s: number) {
    return this.regent[seat] && (this.present(s, seat) || this.ignores(seat, "presence"));
  }
  /** On their turn a Regent controls the Empire-controlled systems the Presence Law gives them. */
  controls(s: number, seat: number) {
    if (this.fresh[s][this.E]) return this.turn?.seat === seat && this.commands(seat, s);
    return this.controller(s) === seat;
  }
  /** Control for ambitions, objectives and events: the First Regent controls every Empire-controlled system. */
  holds(s: number, seat: number) {
    return this.fresh[s][this.E] ? this.first === seat : this.controller(s) === seat;
  }
  hostile(s: number, seat: number) {
    return this.fresh[s][this.E] ? !this.controls(s, seat) : super.hostile(s, seat);
  }
  halts(seat: number, to: number, ctl: number | null) {
    if (this.fresh[to][this.B] + this.damaged[to][this.B]) return true;
    if (this.fresh[to][this.E]) return !this.regent[seat];
    if (ctl === null || ctl === seat) return false;
    return !(this.regent[ctl] && this.moving > 0);
  }
  catapults(seat: number, s: number) {
    return super.catapults(seat, s) || (this.buildings[s].some((b) => b?.owner === this.F && b.kind === "starport") && this.controls(s, seat));
  }
  capture(by: number, owner: number) {
    if (owner < this.n) super.capture(by, owner);
  }
  /** The seats tied for the most Power, in turn order. */
  ahead(seats = this.order()) {
    const best = Math.max(...seats.map((s) => this.players[s].power));
    return seats.filter((s) => this.players[s].power === best);
  }

  // Changing the board

  /** Places a Free building in `s`'s first empty slot. */
  free(s: number, kind: "city" | "starport") {
    const i = this.buildings[s].indexOf(null);
    if (i < 0) return;
    this.buildings[s][i] = { owner: this.F, kind, damaged: false };
    if (kind === "city") this.freeCities--;
    else this.freeStarports--;
  }
  /** Returns a piece of `owner`'s to its supply. */
  restore(owner: number, k: number, count = 1) {
    const p = this.players[owner];
    if (owner === this.E) this.imperial += count;
    else if (owner === this.B) this.blight += count;
    else if (owner === this.F) {
      if (k === CITY) this.freeCities += count;
      else this.freeStarports += count;
    } else if (k === SHIP) p.ships += count;
    else if (k === AGENT) p.agents += count;
    else if (k === STARPORT) p.starports += count;
    else {
      p.cities += count;
      this.fit(owner);
    }
  }
  /** `by` destroyed a piece of `owner`'s. The First Regent takes what the Empire destroys. Blight and the Free States take nothing. */
  trophy(by: number, owner: number, k: number) {
    if (by === this.E) by = this.first ?? by;
    if (by >= this.n || by === owner) return this.restore(owner, k);
    this.players[by].trophies[owner][k]++;
    // the Admiral
    if (this.fate[by] === "F7" && this.regent[by] && this.battle?.imperial && this.battle.attacker === by) this.advance(by, 1);
  }
  hit(s: number, owner: number, target: Target, by: number) {
    if (target === "imperial" || target === "damaged imperial") [owner, target] = [this.E, target === "imperial" ? "fresh" : "damaged"];
    this.log?.(`${by} hits ${owner}'s ${target} at ${name(s)}`);
    if (target === "fresh") {
      this.fresh[s][owner]--;
      this.damaged[s][owner]++;
      return;
    }
    if (target === "damaged") {
      this.damaged[s][owner]--;
      return this.trophy(by, owner, SHIP);
    }
    const kind = target.endsWith("city") ? "city" : "starport";
    const damaged = target.startsWith("damaged");
    const i = this.buildings[s].findIndex((b) => b?.owner === owner && b.kind === kind && b.damaged === damaged);
    if (!damaged) {
      this.buildings[s][i]!.damaged = true;
      return;
    }
    this.raze(s, i);
    this.trophy(by, owner, kind === "city" ? CITY : STARPORT);
    if (kind !== "city" || by >= this.n) return;
    const types = TYPE[s] ? [TYPE[s]] : this.gateTypes(s);
    if (this.battle) this.battle.razed.push(types);
    else types.forEach((r, j) => this.outrage(by, r, j ? null : owner));
  }
  /** Places up to `k` Blight in `s`. An empty supply takes it from the player with the most Blight Trophies. */
  infest(s: number, k: number, damaged: boolean) {
    for (; k > 0; k--) {
      if (this.blight) this.blight--;
      else {
        const most = this.order().reduce((a, b) => (this.players[b].trophies[this.B][SHIP] > this.players[a].trophies[this.B][SHIP] ? b : a));
        if (!this.players[most].trophies[this.B][SHIP]) return;
        this.players[most].trophies[this.B][SHIP]--;
      }
      if (damaged) this.damaged[s][this.B]++;
      else this.fresh[s][this.B]++;
    }
  }
  /** Advances `seat`'s objective marker `k` spaces toward 0. */
  advance(seat: number, k: number) {
    if (k <= 0 || !this.objective[seat]) return;
    this.objective[seat] = Math.max(0, this.objective[seat] - k);
    this.log?.(`${seat} advances ${k}, to ${this.objective[seat]}`);
  }
  /** Flips the Imperial Council to In Session. If it's tucked under a card, it returns to the Court unresolved. */
  convene() {
    this.session = true;
    if (this.tucked === null) return;
    this.tucked = null;
    this.court.unshift({ card: COUNCIL, agents: Array(this.n).fill(0) });
  }
  /** `seat` flips their title to Outlaw. A First Regent hands the tile to the Regent with the most Power. */
  outlaw(seat: number) {
    this.regent[seat] = false;
    this.log?.(`${seat} becomes an Outlaw`);
    const p = this.players[seat];
    // Imperial Authority and Imperial Officers
    if (p.lore.includes("F102")) {
      p.lore = p.lore.filter((x) => x !== "F102");
      this.courtDeck.push(AUTHORITY);
    }
    this.courtDeck.push(...p.guild.filter((c) => c.id === "F702"));
    p.guild = p.guild.filter((c) => c.id !== "F702");
    if (this.first !== seat) return;
    const regents = this.order().filter((s) => this.regent[s]);
    if (regents.length) {
      this.first = this.ahead(regents)[0];
      return;
    }
    p.power = Math.max(0, p.power - this.trust.length);
    for (const r of this.trust) this.supply[r]++;
    this.trust = [];
    this.first = null;
  }
  /** Removes Court card `i` without anyone securing it: its agents go home and the Court refills. */
  remove(i: number) {
    const [{ card, agents }] = this.court.splice(i, 1);
    agents.forEach((k, owner) => (this.players[owner].agents += k));
    this.refill(i);
    return card;
  }
  /** Rolls the event and number dice. */
  dice() {
    const f = Math.floor(this.rng() * 6);
    this.rolled = { symbol: 1 + (f % 3), edict: f >= 3, cluster: Math.floor(this.rng() * 6) };
    this.log?.(`rolls ${["arrow", "moon", "hex"][f % 3]}${f >= 3 ? " edict" : " crisis"} and ${this.rolled.cluster + 1}`);
  }

  // Options

  actions(seat: number, allowed: readonly Action[], any = false, out: Choice[] = []): Choice[] {
    const p = this.players[seat];
    const turn = this.turn!;
    const reg = this.regent[seat];
    for (const a of allowed) {
      if (any && out.length) return out;
      const start = out.length;
      if (a === "battle") {
        this.battles(seat, out);
        super
          .actions(
            seat,
            [a],
            false,
            out.filter(() => false),
          )
          .forEach((c) => c.kind !== "battle" && out.push(c));
        continue;
      }
      super.actions(seat, [a], false, out);
      if (a === "tax") {
        // the Truce Law
        const kept = out.slice(start).filter((c) => {
          if (c.kind !== "tax" && c.kind !== "trade") return true;
          const o = this.buildings[c.system][c.slot]!.owner;
          return !(reg && o !== seat && o < this.n && this.regent[o] && this.fleet(c.system) && !this.ignores(seat, "truce"));
        });
        out.length = start;
        out.push(...kept);
        // Imperial Authority
        if (this.knows(seat, "F102"))
          for (let s = 0; s < SYSTEMS; s++)
            if (this.fresh[s][this.E])
              this.buildings[s].forEach((b, slot) => {
                if (b?.kind !== "city" || turn.taxed.includes(`${s}.${slot}`)) return;
                if (!kept.some((c) => c.kind === "tax" && c.system === s && c.slot === slot)) out.push({ kind: "tax", system: s, slot });
              });
      }
      if (a === "move") {
        // Imperial Officers: Imperial ships move without Loyal ships
        if (reg && this.ignores(seat, "movement"))
          for (let from = 0; from < SYSTEMS; from++) {
            const [f, d] = [this.fresh[from][this.E], this.damaged[from][this.E]];
            if (f + d) for (const to of this.adj[from]) for (let x = 0; x <= f; x++) for (let y = 0; y <= d; y++) if (x || y) out.push({ kind: "move", from, to, fresh: 0, damaged: 0, imperial: [x, y] });
          }
        // Guild Investigators
        if (this.has(p, "F402") && this.placing(seat) && this.courtDiscard.some((c) => c.kind === "guild"))
          this.court.forEach(({ card, agents }, i) => !agents.some(Boolean) && !this.attachments.some((x) => x.under === card) && out.push({ kind: "recover", card: i }));
      }
      if (a === "influence") {
        // Spreading the Faith
        if (this.knows(seat, "F803") && this.faith.length) {
          const types = new Set<Resource | null>();
          this.buildings.forEach((bs, s) => bs.some((b) => b?.owner === seat && b.kind === "city") && types.add(TYPE[s]));
          this.court.forEach(({ card }, i) => card.kind === "guild" && types.has(card.suit!) && !this.attachments.some((x) => x.under === card) && out.push({ kind: "teach", card: i }));
        }
        // Golem Beacon
        if (this.knows(seat, "F502") && this.golems.some((g) => g.system !== null && this.controls(g.system, seat))) out.push({ kind: "awaken" });
      }
      // Informants
      if (a === "influence" && this.has(p, "F602") && !this.spied) for (const card of highest(p.hand)) for (let to = 0; to < this.n; to++) if (to !== seat) out.push({ kind: "spy", to, card });
      if (a === "build" && p.ships)
        for (let s = 0; s < SYSTEMS; s++) {
          let [own, free] = [0, 0];
          for (const b of this.buildings[s]) {
            if (b?.kind !== "starport") continue;
            if (b.owner === seat) own++;
            else if (b.owner === this.F) free++;
          }
          if (!free || !this.controls(s, seat)) continue;
          const built = turn.built.filter((x) => x === s).length;
          if (own <= built && own + free > built) out.push({ kind: "build", system: s, piece: "ship" });
        }
      if (a === "repair")
        for (let s = 0; s < SYSTEMS; s++) {
          if (this.damaged[s][this.E] && this.commands(seat, s)) out.push({ kind: "repair", system: s, piece: "imperial" });
          if (!this.controls(s, seat)) continue;
          for (const kind of ["city", "starport"] as const) if (this.buildings[s].some((b) => b?.owner === this.F && b.kind === kind && b.damaged)) out.push({ kind: "repair", system: s, piece: `free ${kind}` });
        }
      if (a === "influence" || a === "secure") {
        const council = this.court.findIndex((c) => c.card.kind === "council");
        if (!this.session && council >= 0) {
          const kept = out.slice(start).filter((c) => !((c.kind === "influence" || c.kind === "secure") && c.card === council));
          out.length = start;
          out.push(...kept);
        }
      }
      // Guild Overseers
      if (this.has(p, "F403") && !this.placing(seat)) {
        const kept = out.slice(start).filter((c) => !GUILD_ACTIONS.includes(c.kind));
        out.length = start;
        out.push(...kept);
      }
    }
    return out;
  }

  /** Battles: against a Rival, the Empire, the Blight or the Free States, with the Imperial ships a Regent commands or without. */
  battles(seat: number, out: Choice[]) {
    const reg = this.regent[seat];
    const truce = reg && !this.ignores(seat, "truce");
    let homeless: boolean[] | null = null;
    for (let s = 0; s < SYSTEMS; s++) {
      const loyal = this.ships(s, seat);
      const fleet = this.fleet(s);
      const imperial = fleet && this.commands(seat, s) ? fleet : 0;
      if (!loyal && !imperial) continue;
      const extra = super.extraDice(seat, s);
      const defenders: [number, boolean][] = [];
      for (let def = 0; def < this.n; def++) {
        if (def === seat || !this.present(s, def) || (truce && this.regent[def] && fleet)) continue;
        const harbor = this.knows(def, "L05") && this.buildings[s].some((b) => b?.owner === def && b.kind === "starport" && !b.damaged);
        homeless ??= this.players.map((_, d) => !this.buildings.some((bs) => bs.some((b) => b?.owner === d)));
        defenders.push([def, !harbor && (this.buildings[s].some((b) => b?.owner === def) || homeless[def])]);
      }
      // the Raid Dice Limit: the Empire and the Blight have no Loyal buildings on the map
      if (!reg && fleet) defenders.push([this.E, true]);
      if (this.fresh[s][this.B] + this.damaged[s][this.B]) defenders.push([this.B, true]);
      if (this.buildings[s].some((b) => b?.owner === this.F)) defenders.push([this.F, true]);
      for (const [defender, raids] of defenders)
        for (const withFleet of imperial ? [false, true] : [false]) {
          const dice = (withFleet ? loyal + imperial : loyal) + extra;
          if (!withFleet && !loyal) continue;
          for (let x = 0; x <= Math.min(6, dice); x++)
            for (let y = 0; x + y <= dice && y <= 6; y++)
              for (let z = 0; x + y + z <= dice && z <= (raids ? 6 : 0); z++) {
                if (!x && !y && !z) continue;
                out.push(withFleet ? { kind: "battle", system: s, defender, assault: x, skirmish: y, raid: z, imperial: true } : { kind: "battle", system: s, defender, assault: x, skirmish: y, raid: z });
              }
        }
    }
  }
  extraDice(seat: number, s: number) {
    return super.extraDice(seat, s) + (this.battle?.imperial && this.battle.attacker === seat && this.battle.system === s ? this.fleet(s) : 0);
  }

  /** The Movement Law: a Regent moves 1 Imperial ship for each Loyal ship moving along. */
  moves(seat: number, from: number, fresh: number, damaged: number, out: Choice[]) {
    const start = out.length;
    super.moves(seat, from, fresh, damaged, out);
    if (!this.regent[seat]) return;
    const free = this.ignores(seat, "movement");
    const [f, d] = this.cap ?? [this.fresh[from][this.E], this.damaged[from][this.E]];
    if (!f && !d) return;
    for (let i = start, end = out.length; i < end; i++) {
      const m = out[i] as Extract<Choice, { kind: "move" }>;
      for (let a = 0; a <= f; a++) for (let b = 0; b <= d && (free || a + b <= m.fresh + m.damaged); b++) if (a || b) out.push({ ...m, imperial: [a, b] });
    }
  }
  hop(seat: number, c: Extract<Choice, { kind: "move" }>, catapult: boolean, hops: number, sprint: [number, number][] | null = null) {
    const fleet = c.imperial;
    if (fleet) {
      this.fresh[c.from][this.E] -= fleet[0];
      this.damaged[c.from][this.E] -= fleet[1];
      this.fresh[c.to][this.E] += fleet[0];
      this.damaged[c.to][this.E] += fleet[1];
      this.moving = fleet[0] + fleet[1];
    }
    super.hop(seat, c, catapult, hops, sprint);
    this.moving = 0;
    const top = this.stack.at(-1);
    if (fleet && top?.t === "catapult" && top.at === c.to) top.imperial = fleet;
  }

  /** Negotiation actions `from` can take for `to`. */
  deals(from: number, to: number): Deal[] {
    const p = this.players[from];
    const q = this.players[to];
    const out: Deal[] = [];
    let [ships, cities, starports] = [0, 0, 0];
    for (let s = 0; s < SYSTEMS; s++) {
      ships += this.ships(s, from);
      for (const b of this.buildings[s]) {
        if (b?.owner !== from) continue;
        if (b.kind === "city") cities++;
        else starports++;
      }
    }
    for (let s = 0; s < SYSTEMS; s++) {
      if (q.ships && ships > 1) {
        if (this.fresh[s][from]) out.push({ a: "cede", system: s, piece: "fresh" });
        if (this.damaged[s][from]) out.push({ a: "cede", system: s, piece: "damaged" });
      }
      if (this.ships(s, from)) continue;
      const seen = new Set<Target>();
      for (const b of this.buildings[s]) {
        if (b?.owner !== from || (b.kind === "city" ? cities < 2 || !q.cities : starports < 2 || !q.starports)) continue;
        const piece: Target = b.damaged ? `damaged ${b.kind}` : b.kind;
        if (!seen.has(piece)) out.push({ a: "cede", system: s, piece });
        seen.add(piece);
      }
    }
    if (q.agents) this.court.forEach(({ agents }, card) => agents[from] && out.push({ a: "delegate", card }));
    if (p.agents) out.push({ a: "favor" });
    p.captives.forEach((k, of) => k && out.push({ a: "captive", of }));
    p.trophies.forEach((t, of) => t.forEach((n, k) => n && out.push({ a: "trophy", of, k })));
    this.favors[from].forEach((k, of) => k && out.push({ a: "owed", of }));
    p.slots.forEach((r, slot) => r && out.push({ a: "resource", slot }));
    if (this.has(p, "F302")) this.league.forEach((r, k) => this.league.indexOf(r) === k && out.push({ a: "league", k }));
    if (this.first === from && !this.regent[to]) out.push({ a: "invite" });
    return out;
  }
  /** `from` takes Negotiation action `d` for `to`. */
  deal(from: number, to: number, d: Deal) {
    const p = this.players[from];
    const q = this.players[to];
    this.log?.(`${from} to ${to}: ${JSON.stringify(d)}`);
    // the Magnate
    if (this.talking && (d.a === "favor" || d.a === "owed" || d.a === "resource" || d.a === "league")) {
      if (this.fate[from] === "F3") this.lent[to]++;
      else if (this.fate[to] === "F3") {
        if (this.lent[from]) this.lent[from]--;
        else this.advance(to, 2);
      }
    }
    switch (d.a) {
      case "cede": {
        const s = d.system;
        if (d.piece === "fresh" || d.piece === "damaged") {
          const row = d.piece === "fresh" ? this.fresh[s] : this.damaged[s];
          row[from]--;
          row[to]++;
          p.ships++;
          q.ships--;
          return;
        }
        const kind = d.piece.endsWith("city") ? "city" : "starport";
        const b = this.buildings[s].find((b) => b?.owner === from && b.kind === kind && b.damaged === d.piece.startsWith("damaged"))!;
        b.owner = to;
        if (kind === "city") {
          p.cities++;
          q.cities--;
          this.fit(from);
          this.fit(to);
        } else {
          p.starports++;
          q.starports--;
        }
        return;
      }
      case "delegate":
        this.court[d.card].agents[from]--;
        this.court[d.card].agents[to]++;
        p.agents++;
        q.agents--;
        return;
      case "favor":
        p.agents--;
        this.favors[to][from]++;
        return;
      case "captive":
        p.captives[d.of]--;
        if (d.of === to) q.agents++;
        else q.captives[d.of]++;
        return;
      case "trophy":
        p.trophies[d.of][d.k]--;
        if (d.of === to) this.restore(to, d.k);
        else q.trophies[d.of][d.k]++;
        return;
      case "owed":
        this.favors[from][d.of]--;
        if (d.of === to) q.agents++;
        else this.favors[to][d.of]++;
        return;
      case "resource": {
        const r = p.slots[d.slot]!;
        p.slots[d.slot] = null;
        return this.hold(to, r);
      }
      case "league":
        return this.hold(to, this.league.splice(d.k, 1)[0]);
      case "invite":
        this.regent[to] = true;
        return;
    }
  }

  options(t: Task): Choice[] | null {
    const n = this.n;
    switch (t.t) {
      case "lead": {
        const out = this.eitherSide(this.initiative, t);
        return out && out.filter((c) => !(c.kind === "lead" && c.card.event));
      }
      case "follow": {
        const out = this.eitherSide(t.seat, t);
        if (!out) return out;
        const p = this.players[t.seat];
        const events = p.hand.filter((c) => c.event);
        // a Faithful card copies face down, so its side doesn't matter
        const copies = (c: Choice) => c.kind === "play" && c.mode === "copy" && c.card.faithful && !p.hand.some((x) => x.faithful && same(x, c.card));
        return [...out.filter((c) => !(c.kind === "play" && c.card.event) && !copies(c)), ...events.map((card): Choice => ({ kind: "event", card }))];
      }
      case "golemAct": {
        if (t.golem === 0) {
          const out: Choice[] = [{ kind: "stop" }];
          for (let s = 0; s < SYSTEMS; s++) if (this.smites(t.seat, s).length) out.push({ kind: "smite", system: s });
          return out.length > 1 ? out : null;
        }
        if (t.golem === 2) {
          const moves = this.actions(t.seat, ["move"]).filter((c) => c.kind === "move");
          return moves.length ? [{ kind: "stop" }, ...moves] : null;
        }
        if (t.golem === 3) {
          const out: Choice[] = [{ kind: "stop" }];
          for (const resource of RESOURCES) if (this.supply[resource]) out.push({ kind: "gain", resource });
          return out.length > 1 ? out : null;
        }
        return null;
      }
      case "lodge": {
        const out: Choice[] = [];
        for (let to = 0; to < n; to++) if (to !== t.seat && (to === this.hearth() || this.empty(this.players[to]))) out.push({ kind: "lodge", to });
        return out.length ? out : null;
      }
      case "speakers":
        return [{ kind: "stop" }, { kind: "hush" }];
      case "seize": {
        // Partisan Seizing
        if (this.knows(t.seat, "F603")) {
          const free = RESOURCES.filter((r) => !this.players[t.seat].outrage.includes(r));
          return this.canSeize(t.seat) && free.length ? [{ kind: "seize", card: null }, ...free.map((resource): Choice => ({ kind: "outrage", resource }))] : null;
        }
        const out = super.options(t);
        return out && out.filter((c) => !(c.kind === "seize" && c.card?.event));
      }
      case "catapult": {
        this.cap = t.imperial ?? [0, 0];
        const out = super.options(t);
        this.cap = null;
        return out;
      }
      case "hits": {
        const b = this.battle!;
        const s = b.system;
        const targets: Target[] = [];
        const ships = (seat: number, fleet: boolean | undefined) => {
          if (this.fresh[s][seat]) targets.push("fresh");
          if (this.damaged[s][seat]) targets.push("damaged");
          if (fleet && this.fresh[s][this.E]) targets.push("imperial");
          if (fleet && this.damaged[s][this.E]) targets.push("damaged imperial");
        };
        if (t.on === "attacker") ships(b.attacker, b.imperial);
        else {
          if (t.on === "ships") ships(b.defender, b.guard);
          if (!targets.length)
            for (const x of this.buildings[s]) {
              if (x?.owner !== b.defender) continue;
              const target: Target = x.damaged ? `damaged ${x.kind}` : x.kind;
              if (!targets.includes(target)) targets.push(target);
            }
        }
        return targets.length ? targets.map((target) => ({ kind: "hit", target })) : null;
      }
      case "raid": {
        const b = this.battle!;
        if (b.defender < n) {
          // Golems
          const out = super.options(t) ?? [];
          const room = b.attacker === this.hearth() || this.empty(this.players[b.attacker]) > 0;
          if (room && this.ships(b.system, b.attacker)) this.golems.forEach((g, golem) => g.seat === b.defender && this.ransom(b.defender) <= t.keys && out.push({ kind: "snatch", golem }));
          return out.length ? (out[0].kind === "stop" ? out : [{ kind: "stop" }, ...out]) : null;
        }
        if (b.defender !== this.F) return null;
        const r = TYPE[b.system];
        return r && this.supply[r] && this.ships(b.system, b.attacker) + (b.imperial ? this.fleet(b.system) : 0) ? [{ kind: "stop" }, { kind: "plunder" }] : null;
      }
      case "song": {
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < SYSTEMS; s++) if (this.controls(s, t.seat)) this.buildings[s].forEach((b, slot) => b?.kind === "city" && b.owner < n && out.push({ kind: "liberate", system: s, slot }));
        return out.length > 1 ? out : null;
      }
      case "fate":
        return this.offered[t.seat].map((fate) => ({ kind: "fate", fate }));
      case "settle": {
        const p = this.players[t.seat];
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) {
          if (!TYPE[s] || !this.fleet(s) || !this.buildings[s].includes(null)) continue;
          if (p.cities) out.push({ kind: "settle", system: s, piece: "city" });
          if (p.starports) out.push({ kind: "settle", system: s, piece: "starport" });
        }
        return out.length ? out : null;
      }
      case "call":
        return [{ kind: "stop" }, { kind: "summit" }];
      case "loot": {
        if (!this.empty(this.players[t.seat]) || !this.trust.length) return null;
        return [{ kind: "stop" }, ...[...new Set(this.trust)].map((resource): Choice => ({ kind: "loot", resource }))];
      }
      case "choose":
        return [
          { kind: "resolve", what: "crises" },
          { kind: "resolve", what: "edicts" },
        ];
      case "order": {
        const out: Choice[] = [{ kind: "stop" }];
        if (!this.session) out.push({ kind: "petition" });
        if (this.regent[t.seat] && !t.left) out.push({ kind: "leave" });
        if (!this.regent.includes(true) && !t.revived) out.push({ kind: "revive" });
        for (let from = 0; from < n; from++) {
          const favors = this.favors[t.seat][from];
          if (from === t.seat || !favors) continue;
          for (const deal of this.deals(from, t.seat)) if (deal.a !== "favor" && this.cost(deal) <= favors) out.push({ kind: "force", from, deal });
        }
        return out;
      }
      case "talks": {
        const out: Choice[] = [{ kind: "stop" }];
        // the Magnate
        if (this.fate[t.seat] === "F3") {
          const slots = this.players[t.seat].slots;
          const seen = new Set<string>();
          for (let i = 0; i < slots.length; i++)
            for (let j = i + 1; j < slots.length; j++)
              for (let k = j + 1; k < slots.length; k++) {
                if (!slots[i] || !slots[j] || !slots[k]) continue;
                const key = [slots[i], slots[j], slots[k]].sort().join();
                if (!seen.has(key)) out.push({ kind: "export", slots: [i, j, k] });
                seen.add(key);
              }
        }
        if (t.made[t.seat] >= PROPOSALS) return out;
        for (let to = 0; to < n; to++) {
          if (to === t.seat) continue;
          out.push({ kind: "offer", to, deal: null });
          for (const deal of this.deals(t.seat, to)) out.push({ kind: "offer", to, deal });
        }
        return out;
      }
      case "ask": {
        const out: Choice[] = this.deals(t.to, t.seat).map((deal) => ({ kind: "ask", deal }));
        if (t.give) out.push({ kind: "ask", deal: null });
        return out.length ? out : null;
      }
      case "answer":
        return [
          { kind: "answer", accept: false },
          { kind: "answer", accept: true },
        ];
      case "fiasco": {
        const p = this.players[t.seat];
        if (p.guild.length <= p.agents) return null;
        const out: Choice[] = [];
        p.guild.forEach((c, card) => c.keys !== 0 && out.push({ kind: "drop", card }));
        return out.length ? out : null;
      }
      case "anthem": {
        const out: Choice[] = [];
        this.buildings.forEach((bs, system) => bs.forEach((b, slot) => b?.owner === t.seat && b.kind === "city" && out.push({ kind: "liberate", system, slot })));
        return out.length ? out : null;
      }
      case "agents": {
        if (!t.n || !this.players[t.seat].agents) return null;
        return [{ kind: "stop" }, ...this.court.map((_, card): Choice => ({ kind: "place", card }))];
      }
      case "looms": {
        const out: Choice[] = [{ kind: "stop" }];
        for (let c = 0; c < 6; c++) {
          const systems = [0, 1, 2, 3].map((k) => c * 4 + k);
          if (systems.some((s) => this.present(s, t.seat)) && systems.some((s) => this.damaged[s][this.B])) out.push({ kind: "purge", cluster: c });
        }
        return out.length > 1 ? out : null;
      }
      case "govern":
        return [{ kind: "enforce" }, ...this.govern.slice(1).map((policy): Choice => ({ kind: "policy", policy }))];
      case "demand": {
        const p = this.players[t.from];
        const out: Choice[] = [];
        if (this.govern[0] === "war") {
          p.captives.forEach((k, of) => k && !this.regent[of] && out.push({ kind: "claim", what: "captive", of, k: AGENT }));
          p.trophies.forEach((x, of) => of !== this.E && !this.regent[of] && x.forEach((count, k) => count && out.push({ kind: "claim", what: "trophy", of, k })));
        } else for (const resource of DEMAND[this.govern[0]]) if (p.slots.includes(resource)) out.push({ kind: "demand", resource });
        if (out.length) return out;
        return t.from !== t.seat && !p.agents ? [{ kind: "stop" }, { kind: "exile" }] : null;
      }
      case "parade": {
        if (!this.players[t.seat].ships) return null;
        const out: Choice[] = [{ kind: "stop" }];
        for (let s = 0; s < SYSTEMS; s++) if (this.buildings[s].some((b) => b?.owner === this.F && b.kind === "city")) out.push({ kind: "parade", system: s });
        return out.length > 1 ? out : null;
      }
      case "defect":
        return this.regent[t.seat] ? [{ kind: "stop" }, { kind: "leave" }] : null;
      case "league": {
        const out: Choice[] = [{ kind: "stop" }];
        if (t.n) for (const resource of RESOURCES) if (this.supply[resource]) out.push({ kind: "gain", resource });
        return out.length > 1 ? out : null;
      }
      case "inform":
        return highest(this.players[t.seat].hand).map((card) => ({ kind: "hand", card }));
      case "foundries": {
        const out: Choice[] = [{ kind: "stop" }];
        if (this.imperial)
          for (let s = 0; s < SYSTEMS; s++) {
            const ports = this.buildings[s].filter((b) => b?.owner === t.seat && b.kind === "starport").length;
            if (ports <= t.used.filter((x) => x === s).length) continue;
            if (this.fresh[s][t.seat]) out.push({ kind: "foundry", system: s, piece: "fresh" });
            if (this.damaged[s][t.seat]) out.push({ kind: "foundry", system: s, piece: "damaged" });
          }
        return out.length > 1 ? out : null;
      }
      case "requisition": {
        if (!this.imperial) return null;
        const out: Choice[] = [];
        for (let s = 0; s < SYSTEMS; s++) if (this.fresh[s][this.E]) out.push({ kind: "requisition", system: s });
        if (!out.length) for (let s = 0; s < SYSTEMS; s++) if (this.buildings[s].some((b) => b?.owner === t.seat && b.kind === "starport")) out.push({ kind: "requisition", system: s });
        return out.length ? out : null;
      }
    }
    return super.options(t);
  }
  /** Favors a forced Negotiation action costs: a resource's raid cost, or 1. */
  cost(d: Deal) {
    return d.a === "resource" ? RAID[d.slot] : 1;
  }

  auto(t: Task) {
    const n = this.n;
    const b = this.battle;
    switch (t.t) {
      case "rolled":
        if (b!.defender === this.B) [b!.roll.hit, b!.roll.building] = [Math.floor(b!.roll.hit / 2), 0];
        if (b!.defender >= n && b!.defender !== this.F) b!.roll.key = 0;
        break;
      case "intercept": {
        this.stack.pop();
        if (!t.rolled || b!.defender === this.B) return;
        const k = this.fresh[b!.system][b!.defender] + (b!.guard ? this.fresh[b!.system][this.E] : 0);
        if (k) this.stack.push({ t: "hits", on: "attacker", n: k });
        return;
      }
      case "fateSetup":
        this.stack.pop();
        return this.fateSetup(t.seat);
      case "regent":
        this.stack.pop();
        this.first ??= this.initiative;
        return;
      case "fill":
        this.stack.pop();
        for (let s = 0; s < SYSTEMS; s++) if (TYPE[s] && this.fleet(s)) while (this.buildings[s].includes(null)) this.free(s, "city");
        return;
      case "council":
        this.stack.pop();
        this.tucked = null;
        this.session = false;
        this.court.unshift({ card: COUNCIL, agents: Array(n).fill(0) });
        this.stack.push({ t: "choose", seat: t.seat }, { t: "crown", seat: t.seat }, { t: "call", seat: t.seat });
        return;
      case "event":
        this.stack.pop();
        this.stack.push({ t: "dice", seat: t.seat }, { t: "call", seat: t.seat });
        return;
      case "crown":
        this.stack.pop();
        if (this.regent[t.seat]) this.first = t.seat;
        else if (this.first !== null) this.stack.push({ t: "loot", seat: t.seat });
        return;
      case "dice":
        this.stack.pop();
        this.dice();
        this.stack.push(this.rolled.edict ? { t: "edicts" } : { t: "crises", seat: t.seat, rolled: true });
        return;
      case "crises": {
        this.stack.pop();
        this.blights();
        if (!t.rolled) this.dice();
        const vox = this.court.filter((c) => c.card.kind === "vox").map((c): Task => ({ t: "vox", seat: t.seat, card: c.card }));
        this.stack.push(...vox.reverse(), ...this.fateCrises().reverse());
        return;
      }
      case "vox":
        this.stack.pop();
        return this.crisis(t.card);
      case "edicts": {
        this.stack.pop();
        const edicts: Task[] = [];
        if (n === 2) edicts.push({ t: "envoys" });
        if (this.first !== null) edicts.push({ t: "govern", seat: this.first });
        edicts.push(...this.fateEdicts());
        this.stack.push(...edicts.reverse());
        return;
      }
      case "envoys":
        this.stack.pop();
        for (let i = this.court.length - 1; i >= 0; i--) if (this.court[i].card.kind === "guild" && !this.court[i].agents.some(Boolean)) this.courtDeck.push(this.court.splice(i, 1)[0].card);
        while (this.court.length < 5 && this.courtDeck.length) this.refill(this.court.length);
        return;
      case "demand": {
        this.stack.pop();
        const p = this.players[t.from];
        if (t.from === t.seat || !p.agents) return;
        p.agents--;
        this.favors[t.seat][t.from]++;
        return;
      }
      case "imperial": {
        this.stack.pop();
        const policy = this.govern[0];
        const regents = this.order().filter((s) => this.regent[s]);
        if (policy === "peace") for (const s of regents) this.players[s].power += this.bonus(this.players[s]);
        else if (policy === "escalation") this.stack.push({ t: "requisition", seat: t.seat });
        else
          for (const s of regents) {
            if (this.supply.weapon) this.gain(s, "weapon");
            else if (this.trust.includes("weapon")) {
              this.trust.splice(this.trust.indexOf("weapon"), 1);
              this.hold(s, "weapon");
            }
          }
        return;
      }
      case "intermission":
        this.stack.pop();
        return this.intermission();
      case "turn":
        this.spied = false;
        break;
      case "talks":
        this.stack.pop();
        this.talking = false;
        return;
      case "golemAct":
      case "lodge":
      case "inform":
      case "parade":
      case "defect":
      case "league":
      case "foundries":
      case "settle":
      case "loot":
      case "fiasco":
      case "anthem":
      case "agents":
      case "looms":
      case "ask":
      case "requisition":
        this.stack.pop();
        return;
    }
    super.auto(t);
  }

  apply(c: Choice) {
    const t = this.stack[this.stack.length - 1];
    const n = this.n;
    switch (c.kind) {
      case "mulligan": {
        if (!c.redraw) break;
        this.stack.pop();
        const p = this.players[(t as { seat: number }).seat];
        const rest = p.hand.filter((x) => !x.event);
        p.hand = [...p.hand.filter((x) => x.event), ...this.discard.splice(-rest.length)];
        this.discard.unshift(...rest);
        return;
      }
      case "event": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const p = this.players[seat];
        p.hand = p.hand.filter((x) => !same(x, c.card));
        this.played.push({ seat, card: c.card, up: true });
        const lead = this.lead!;
        const live = !this.events && this.tucked === null;
        this.events++;
        this.log?.(`${seat} plays an Event`);
        this.stack.push({ t: "turn", seat, card: c.card, suit: lead.suit, pips: live ? lead.pips : 0, mode: "event" }, { t: "seize", seat });
        return;
      }
      case "fate": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.fate[seat] = c.fate;
        this.objective[seat] = FATES.find((f) => f.id === c.fate)!.start[n - 2];
        return;
      }
      case "settle": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.place(seat, c.system, 3);
        this.found(seat, c.system, c.piece, false);
        if (c.piece === "city") this.fit(seat);
        this.gain(seat, TYPE[c.system]!);
        return;
      }
      case "plunder":
        this.stack.pop();
        return this.gain(this.battle!.attacker, TYPE[this.battle!.system]!);
      case "liberate": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const b = this.buildings[c.system][c.slot]!;
        this.players[b.owner].cities++;
        this.fit(b.owner);
        b.owner = this.F;
        this.freeCities--;
        if (t.t === "song") this.stack.push({ t: "initiative", seat });
        return;
      }
      case "summit": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.log?.(`${seat} calls a Summit`);
        this.lent = Array(n).fill(0);
        this.stack.push({ t: "talks", seat, passes: 0, made: Array(n).fill(0) }, { t: "order", seat, left: false, revived: false });
        return;
      }
      case "resolve": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        this.stack.push(c.what === "edicts" ? { t: "edicts" } : { t: "crises", seat, rolled: false });
        return;
      }
      case "loot": {
        const { seat } = t as { seat: number };
        this.trust.splice(this.trust.indexOf(c.resource), 1);
        const first = this.players[this.first!];
        first.power = Math.max(0, first.power - 1);
        return this.hold(seat, c.resource);
      }
      case "petition":
        return this.convene();
      case "leave":
        if (t.t === "order") t.left = true;
        else this.stack.pop();
        return this.outlaw((t as { seat: number }).seat);
      case "outrage":
        if (t.t !== "seize") break;
        this.stack.pop();
        this.seized = t.seat;
        this.log?.(`${t.seat} seizes the initiative`);
        return this.outrage(t.seat, c.resource, null);
      case "parade": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        return this.place(seat, c.system, Math.min(2, this.players[seat].ships));
      }
      case "lead":
      case "play": {
        if (!c.card.faithful) break;
        // the hand's copy turns to the side played
        const seat = c.kind === "lead" ? this.initiative : (t as { seat: number }).seat;
        const p = this.players[seat];
        p.hand = p.hand.map((x) => (x.faithful && x.number === c.card.number ? c.card : x));
        const seized = this.seized;
        super.apply(c);
        // a Faithful 7 doesn't seize by Surpassing
        if (c.kind === "play" && c.mode === "surpass" && c.card.number === 7 && seized === null) {
          this.seized = null;
          this.stack.push({ t: "seize", seat });
        }
        return;
      }
      case "golem": {
        const seat = this.turn!.seat;
        const g = this.golems[c.golem];
        g.awake = false;
        this.log?.(`${seat} spends the ${GOLEMS[c.golem]}`);
        this.advance(this.fate.indexOf("F5"), 2);
        this.stack.push({ t: "lodge", seat, golem: c.golem });
        // Protector: repair any ships
        if (c.golem === 1)
          for (let s = 0; s < SYSTEMS; s++) {
            this.fresh[s][seat] += this.damaged[s][seat];
            this.damaged[s][seat] = 0;
          }
        else this.stack.push({ t: "golemAct", seat, golem: c.golem });
        return;
      }
      case "smite": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        for (const owner of this.smites(seat, c.system)) while (this.damaged[c.system][owner]) this.hit(c.system, owner, "damaged", seat);
        return;
      }
      case "move": {
        if (t.t !== "golemAct") break;
        this.stack.pop();
        return this.hop(t.seat, c, true, 0);
      }
      case "lodge": {
        const { golem } = t as Extract<Task, { t: "lodge" }>;
        this.stack.pop();
        return this.receive(c.to, golem);
      }
      case "snatch": {
        const b = this.battle!;
        (t as { keys: number }).keys -= this.ransom(b.defender);
        this.receive(b.attacker, c.golem);
        return this.fit(b.defender);
      }
      case "hush": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        // the turn ends: one not begun leaves the stack, and one under way loses its pips and Prelude
        const i = this.stack.findLastIndex((x) => x.t === "turn" && x.seat === seat);
        if (i >= 0) this.stack.splice(i, 1);
        else if (this.turn?.seat === seat) {
          this.endPrelude();
          this.turn.pips = 0;
        }
        this.golems.forEach((g, k) => g.seat !== null && g.seat !== seat && this.receive(seat, k));
        this.dice();
        if (!this.rolled.edict) this.stack.push({ t: "crises", seat, rolled: true });
        return;
      }
      case "gain": {
        if (t.t === "golemAct") {
          this.stack.pop();
          return this.gain(t.seat, c.resource);
        }
        if (t.t !== "league") break;
        this.supply[c.resource]--;
        this.league.push(c.resource);
        if (!--t.n) this.stack.pop();
        return;
      }
      case "hand": {
        const { seat, to } = t as Extract<Task, { t: "inform" }>;
        this.stack.pop();
        this.players[seat].hand = this.players[seat].hand.filter((x) => !same(x, c.card));
        this.players[to].hand = [...this.players[to].hand, c.card];
        return;
      }
      case "export": {
        const { seat } = t as { seat: number };
        const p = this.players[seat];
        for (const i of c.slots) [this.supply[p.slots[i]!], p.slots[i]] = [this.supply[p.slots[i]!] + 1, null];
        return this.advance(seat, 2);
      }
      case "foundry": {
        const f = t as Extract<Task, { t: "foundries" }>;
        const row = c.piece === "fresh" ? this.fresh[c.system] : this.damaged[c.system];
        row[f.seat]--;
        row[this.E]++;
        this.players[f.seat].ships++;
        this.imperial--;
        f.used.push(c.system);
        return this.placed(1);
      }
      case "revive": {
        const order = t as Extract<Task, { t: "order" }>;
        order.revived = true;
        this.regent[order.seat] = true;
        this.first = order.seat;
        return;
      }
      case "force": {
        const { seat } = t as { seat: number };
        const cost = this.cost(c.deal);
        this.favors[seat][c.from] -= cost;
        this.players[c.from].agents += cost;
        return this.deal(c.from, seat, c.deal);
      }
      case "offer": {
        const talks = t as Extract<Task, { t: "talks" }>;
        const seat = talks.seat;
        talks.made[seat]++;
        talks.passes = 0;
        talks.seat = (seat + 1) % n;
        this.stack.push({ t: "ask", seat, to: c.to, give: c.deal });
        return;
      }
      case "ask": {
        const ask = t as Extract<Task, { t: "ask" }>;
        this.stack.pop();
        this.stack.push({ t: "answer", seat: ask.to, from: ask.seat, give: ask.give, get: c.deal });
        return;
      }
      case "answer": {
        const a = t as Extract<Task, { t: "answer" }>;
        this.stack.pop();
        if (!c.accept) return;
        this.talking = true;
        if (a.give) this.deal(a.from, a.seat, a.give);
        if (a.get) this.deal(a.seat, a.from, a.get);
        this.talking = false;
        return;
      }
      case "drop": {
        const { seat } = t as { seat: number };
        this.courtDiscard.push(...this.players[seat].guild.splice(c.card, 1));
        return;
      }
      case "place": {
        const agents = t as Extract<Task, { t: "agents" }>;
        agents.n--;
        this.players[agents.seat].agents--;
        this.court[c.card].agents[agents.seat]++;
        return;
      }
      case "purge": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        for (let s = c.cluster * 4; s < c.cluster * 4 + 4; s++) {
          this.players[seat].trophies[this.B][SHIP] += this.damaged[s][this.B];
          this.damaged[s][this.B] = 0;
        }
        return;
      }
      case "enforce": {
        const { seat } = t as { seat: number };
        this.stack.pop();
        const from = this.order().filter((s) => this.regent[s] && (s !== seat || this.govern[0] !== "war"));
        this.stack.push({ t: "imperial", seat }, ...from.reverse().map((s): Task => ({ t: "demand", seat, from: s })));
        return;
      }
      case "policy":
        this.stack.pop();
        this.govern = [c.policy, ...this.govern.filter((x) => x !== c.policy)];
        return;
      case "demand": {
        const d = t as Extract<Task, { t: "demand" }>;
        this.stack.pop();
        const p = this.players[d.from];
        p.slots[p.slots.indexOf(c.resource)] = null;
        this.trust.push(c.resource);
        return;
      }
      case "claim": {
        const d = t as Extract<Task, { t: "demand" }>;
        this.stack.pop();
        const [p, q] = [this.players[d.from], this.players[d.seat]];
        if (c.what === "captive") {
          p.captives[c.of]--;
          q.captives[c.of]++;
        } else {
          p.trophies[c.of][c.k]--;
          q.trophies[c.of][c.k]++;
        }
        return;
      }
      case "exile":
        this.stack.pop();
        return this.outlaw((t as Extract<Task, { t: "demand" }>).from);
      case "requisition": {
        this.stack.pop();
        const k = Math.min(2, this.imperial);
        this.imperial -= k;
        this.fresh[c.system][this.E] += k;
        return this.placed(k);
      }
      case "stop":
        if (t.t === "talks") {
          if (++t.passes >= n) this.stack.pop();
          else t.seat = (t.seat + 1) % n;
          return;
        }
        break;
    }
    super.apply(c);
  }

  act(seat: number, c: Choice, pip = true) {
    if (c.kind === "battle") {
      const s = c.system;
      const def = c.defender;
      const guard = def < this.n && this.regent[def] && this.fleet(s) > 0;
      this.battle = {
        attacker: seat,
        defender: def,
        system: s,
        roll: face(""),
        razed: [],
        kept: [],
        fresh: !this.damaged[s][seat] && !(c.imperial && this.damaged[s][this.E]),
        assaults: 0,
        assault: null,
        imperial: !!c.imperial,
        guard,
      };
      if (this.knows(seat, "L07")) this.stack.push({ t: "drones" });
      if (this.knows(def, "L12") && this.fresh[s][def]) this.stack.push({ t: "roll", c }, { t: "hits", on: "attacker", n: 1 });
      else this.roll(c);
      return;
    }
    const p = this.players[seat];
    if (c.kind === "tax") {
      // Imperial Authority: like a Loyal city, without a Captive
      const b = this.buildings[c.system][c.slot]!;
      if (b.owner !== seat && this.knows(seat, "F102") && this.fresh[c.system][this.E] && (!this.controls(c.system, seat) || (b.owner < this.n && this.regent[b.owner]))) {
        this.turn!.taxed.push(`${c.system}.${c.slot}`);
        this.log?.(`${seat} taxes ${name(c.system)}`);
        if (TYPE[c.system]) this.gain(seat, TYPE[c.system]!);
        return this.attuned(seat, pip);
      }
    }
    if (c.kind === "teach") {
      const k = this.faith.pop()!;
      this.attachments.push({ under: this.court[c.card].card, card: { id: `FAITH${k}`, name: "Faithful Action Card", kind: "faithful", text: "When you secure this, draw it into your hand." } });
      this.issued++;
      const i = this.discard.findIndex((x) => !x.event);
      if (i < 0) return;
      const [x] = this.discard.splice(i, 1);
      if (x.faithful) this.joined = this.joined.filter((n) => n !== x.number);
      this.burned.push(x);
      return;
    }
    if (c.kind === "awaken") {
      const awake = this.winning(seat);
      this.golems.forEach((g, k) => {
        if (g.system === null || !this.controls(g.system, seat)) return;
        this.receive(seat, k);
        g.awake ||= awake;
      });
      return;
    }
    if (c.kind === "spy") {
      const q = this.players[c.to];
      p.hand = p.hand.filter((x) => !same(x, c.card));
      q.hand = [...q.hand, c.card];
      this.spied = true;
      this.stack.push({ t: "inform", seat: c.to, to: seat });
      return;
    }
    if (c.kind === "recover") {
      const i = this.courtDiscard.findLastIndex((x) => x.kind === "guild");
      this.attachments.push({ under: this.court[c.card].card, card: this.courtDiscard.splice(i, 1)[0] });
      if (this.fate[seat] === "F4" && this.has(p, "F403")) this.advance(seat, 2);
      return;
    }
    if (c.kind === "repair" && c.piece === "imperial") {
      this.damaged[c.system][this.E]--;
      this.fresh[c.system][this.E]++;
      return;
    }
    if (c.kind === "repair" && (c.piece === "free city" || c.piece === "free starport")) {
      this.buildings[c.system].find((b) => b?.owner === this.F && b.damaged && b.kind === c.piece.slice(5))!.damaged = false;
      return;
    }
    super.act(seat, c, pip);
  }

  /** A card's attached card slides down into its place in the Court. */
  refill(i: number) {
    // the base constructor fills the Court before `attachments` exists
    const k = this.attachments?.findIndex((x) => !this.court.some((c) => c.card === x.under)) ?? -1;
    if (k < 0) return super.refill(i);
    this.court.splice(i, 0, { card: this.attachments.splice(k, 1)[0].card, agents: Array(this.n).fill(0) });
  }
  preludes(seat: number): Choice[] {
    const out = super.preludes(seat);
    // Golem Actions
    this.golems.forEach((g, golem) => g.seat === seat && g.awake && out.push({ kind: "golem", golem }));
    // Guild Overseers
    return this.has(this.players[seat], "F403") && !this.placing(seat) ? out.filter((c) => c.kind !== "prelude") : out;
  }
  prelude(seat: number, c: Extract<Choice, { kind: "prelude" }>) {
    super.prelude(seat, c);
    const p = this.players[seat];
    if (this.fate[seat] === "F4" && this.has(p, "F403") && !this.has(p, c.card)) this.advance(seat, 3);
  }
  declare(seat: number, a: Ambition) {
    super.declare(seat, a);
    const p = this.players[seat];
    if (this.has(p, "F202")) this.stack.push({ t: "defect", seat }, { t: "parade", seat });
    if (this.has(p, "F302")) this.stack.push({ t: "league", seat, n: 2 });
    if (this.has(p, "F504")) this.stack.push({ t: "speakers", seat });
    // Faithful Disciples
    const last = this.played.at(-1);
    if (this.has(p, "F802") && last?.seat === seat && last.card.faithful && this.places(a)[seat] === 1) {
      const turn = this.stack.findLast((t): t is Extract<Task, { t: "turn" }> => t.t === "turn" && t.seat === seat);
      if (turn) turn.pips++;
      else if (this.turn?.seat === seat) this.turn.pips++;
    }
  }
  passInitiative(chose: boolean) {
    const before = this.initiative;
    super.passInitiative(chose);
    this.handed(before);
  }
  /** The Partisan advances each time they get the initiative marker. */
  handed(before: number) {
    if (this.initiative !== before && this.fate[this.initiative] === "F6") this.advance(this.initiative, 1);
  }

  take(seat: number, i: number, as: "captives" | "trophies") {
    const { card, agents } = this.court[i];
    const p = this.players[seat];
    const k = this.attachments.findIndex((x) => x.under === card);
    if (k >= 0) {
      const attached = this.attachments.splice(k, 1)[0].card;
      if (attached.kind === "faithful") this.draw(seat, attached);
      else p.guild.push(attached);
    }
    // the Admiral: agents a battle's ransack takes are Trophies taken in battle
    if (as === "trophies" && this.fate[seat] === "F7" && this.regent[seat] && this.battle?.imperial && this.battle.attacker === seat)
      this.advance(
        seat,
        agents.reduce((x, n, owner) => x + (owner === seat ? 0 : n), 0),
      );
    if (card.kind === "guild") return super.take(seat, i, as);
    this.court.splice(i, 1);
    agents.forEach((k, owner) => {
      if (owner === seat) p.agents += k;
      else p.captives[owner] += k;
    });
    this.log?.(`${seat} secures ${card.id}`);
    if (card.kind === "council") {
      this.session = false;
      this.tucked = seat;
      return;
    }
    this.stack.push({ t: "refill", i });
    if (card.kind === "faithful") return this.draw(seat, card);
    if (card.kind === "lore") {
      p.lore = [...p.lore, card.id];
      if (card.id === "L13") p.slots = [...p.slots, null];
      return;
    }
    this.secured(seat, card, agents[seat]);
  }
  /** A campaign Vox card's When Secured. */
  secured(seat: number, card: Court, loyal: number) {
    const order = this.order();
    switch (card.id) {
      case "CC11":
        if (this.markers.some((m) => !m.box)) this.stack.push({ t: "declare", seat, ambitions: AMBITIONS });
        break;
      case "CC12":
        this.convene();
        this.stack.push({ t: "agents", seat, n: loyal });
        break;
      case "CC13":
        this.stack.push(
          ...order
            .filter((s) => s !== seat)
            .reverse()
            .map((s): Task => ({ t: "fiasco", seat: s })),
        );
        break;
      case "CC14":
        this.courtDeck = shuffle([...this.courtDeck, card], this.rng);
        this.stack.push({ t: "song", seat });
        return;
      case "CC15":
        this.stack.push({ t: "looms", seat });
        break;
    }
    this.courtDeck.push(card);
  }
  /** A Vox card's Crisis, if it's still in the Court. */
  crisis(card: Court) {
    const i = this.court.findIndex((c) => c.card === card);
    if (i < 0) return;
    const bury = () => this.courtDeck.push(this.remove(i));
    switch (card.id) {
      case "CC11": {
        const m = this.markers.filter((m) => m.box).sort((a, b) => b.first - a.first)[0];
        if (m) m.box = null;
        return;
      }
      case "CC12": {
        this.convene();
        const [{ agents }] = this.court.splice(
          this.court.findIndex((c) => c.card === card),
          1,
        );
        const council = this.court.find((c) => c.card.kind === "council")!;
        agents.forEach((k, owner) => (council.agents[owner] += k));
        this.courtDeck.push(card);
        this.refill(this.court.length);
        return;
      }
      case "CC13":
        bury();
        this.stack.push(
          ...this.order()
            .reverse()
            .map((seat): Task => ({ t: "fiasco", seat })),
        );
        return;
      case "CC14":
        this.stack.push({ t: "anthem", seat: this.ahead()[0] });
        return;
      case "CC15": {
        const c = this.rolled.cluster;
        for (let s = c * 4; s < c * 4 + 4; s++) [this.fresh[s][this.B], this.damaged[s][this.B]] = [this.fresh[s][this.B] + this.damaged[s][this.B], 0];
        for (let s = this.rolled.symbol; s < SYSTEMS; s += 4) if (!this.fresh[s][this.B] && !this.damaged[s][this.B]) this.infest(s, 1, true);
        bury();
        return;
      }
    }
  }

  /** Blight Crises: each fresh Blight deals 3 hits and each damaged one 1, to Imperial ships first, then to every player's Loyal ships. */
  blights() {
    for (let s = 0; s < SYSTEMS; s++) {
      let hits = 3 * this.fresh[s][this.B] + this.damaged[s][this.B];
      if (!hits) continue;
      const strike = (seat: number, k: number) => {
        for (; k > 0 && this.ships(s, seat); k--) {
          if (this.fresh[s][seat]) this.hit(s, seat, "fresh", this.B);
          else this.hit(s, seat, "damaged", this.B);
        }
        return k;
      };
      hits = strike(this.E, hits);
      for (let seat = 0; seat < this.n; seat++) strike(seat, hits);
    }
  }

  endRound() {
    const events = this.events;
    const before = this.initiative;
    this.events = 0;
    super.endRound();
    this.handed(before);
    if (this.tucked !== null) this.stack.push({ t: "council", seat: this.tucked });
    else if (events) this.stack.push({ t: "event", seat: this.initiative });
  }

  ends() {
    return false;
  }
  following(): Task {
    return this.chapter >= (this.era < 3 ? 3 : 4) ? { t: "intermission" } : { t: "chapter" };
  }
  scored(a: Ambition, place: number[], before: number[]) {
    if (a === "warlord") this.warlord = true;
    this.players.forEach((p, seat) => place[seat] === 1 && this.won(seat, a, p.power - before[seat]));
  }
  endChapter() {
    this.warlord = false;
    super.endChapter();
    if (this.warlord)
      for (const p of this.players)
        for (const owner of [this.E, this.B, this.F])
          p.trophies[owner].forEach((count, k) => {
            this.restore(owner, k, count);
            p.trophies[owner][k] = 0;
          });
    this.chapterEnd();
  }

  /** The Intermission after Act I, steps A to E. The campaign stops there for now. */
  intermission() {
    const n = this.n;
    this.players.forEach((p, seat) => (p.power = Math.max(0, p.power - this.objective[seat])));
    // B. Clear Court
    for (const { card, agents } of this.court) {
      agents.forEach((k, owner) => (this.players[owner].agents += k));
      agents.fill(0);
      if (card.kind !== "council") this.courtDeck.push(card);
    }
    this.court = this.court.filter((c) => c.card.kind === "council");
    this.scrapped.push(...this.courtDiscard.splice(0));
    // C. Clear Pieces
    for (const p of this.players) {
      p.captives.forEach((k, owner) => (this.players[owner].agents += k));
      p.captives.fill(0);
      p.trophies.forEach((x, owner) =>
        x.forEach((count, k) => {
          this.restore(owner, k, count);
          x[k] = 0;
        }),
      );
    }
    for (const r of this.trust.splice(0)) this.supply[r]++;
    if (this.neutral)
      for (let s = 0; s < SYSTEMS; s++) {
        const r = TYPE[s];
        if (!r || !this.clusters.includes(cluster(s))) continue;
        this.supply[r]++;
        this.neutral[box(r)]--;
      }
    // D. Repair & Destroy Pieces
    for (let s = 0; s < SYSTEMS; s++) {
      [this.fresh[s][this.B], this.damaged[s][this.B]] = [this.fresh[s][this.B] + this.damaged[s][this.B], 0];
      for (let seat = 0; seat <= n; seat++) {
        this.restore(seat, SHIP, this.damaged[s][seat]);
        this.damaged[s][seat] = 0;
      }
      const empty = this.fresh[s][this.B] > 0 && !this.fresh[s].some((k, seat) => k && seat !== this.B);
      for (let i = this.buildings[s].length - 1; i >= 0; i--) {
        const b = this.buildings[s][i];
        if (!b || !(b.damaged || empty)) continue;
        this.raze(s, i);
        this.restore(b.owner, b.kind === "city" ? CITY : STARPORT);
      }
    }
    // E. Shift Initiative & Power
    this.initiative = this.ahead()[0];
    for (const p of this.players) if (p.power > 1) p.power -= Math.floor(p.power / 2);
    this.over = true;
    this.winner = this.ahead()[0];
    this.log?.(`Act I ends: objectives ${this.objective.join(" ")}, Power ${this.players.map((p) => p.power).join(" ")}`);
  }

  // Fates

  /** A Fate's Act I setup card. */
  fateSetup(seat: number) {
    const p = this.players[seat];
    const gain = (...ids: string[]) => {
      p.guild.push(...ids.map((id) => FATE_CARDS[id]));
      this.issued += ids.length;
    };
    switch (this.fate[seat]) {
      case "F1":
        p.lore = [...p.lore, "F102"];
        this.issued++;
        gain("F103");
        this.first = seat;
        return;
      case "F2":
        return gain("F202");
      case "F3":
        return gain("F302");
      case "F4":
        return gain("F402", "F403");
      case "F5": {
        p.lore = [...p.lore, "F502", "F503"];
        this.issued += 2;
        gain("F504");
        const gates = [0, 1, 2, 3, 4, 5].filter((c) => !this.clusters.includes(c)).map((c) => c * 4);
        const kinds = shuffle([0, 1, 2, 3], this.rng);
        this.golems = [];
        gates.forEach((system, i) => (this.golems[kinds[i]] = { awake: false, system, seat: null }));
        return;
      }
      case "F6":
        p.lore = [...p.lore, "F603"];
        this.issued++;
        return gain("F602");
      case "F8":
        p.lore = [...p.lore, "F803"];
        this.issued++;
        this.faith = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        return gain("F802");
      case "F7":
        gain("F702");
        if (!this.fate.includes("F1")) this.first = seat;
        return;
    }
  }
  /** Fate cards' Crises. Merchant League discards its resources. */
  fateCrises(): Task[] {
    for (const r of this.league.splice(0)) this.supply[r]++;
    // Golem Hearth
    if (this.hearth() >= 0) for (const g of this.golems) if (g.seat !== null) g.awake = true;
    return [];
  }
  /** Fate cards' Edicts. Whoever has Imperial Officers may Use Imperial Foundries. */
  fateEdicts(): Task[] {
    const seat = this.players.findIndex((p) => this.has(p, "F702"));
    return seat < 0 ? [] : [{ t: "foundries", seat, used: [] }];
  }
  /** `seat` won ambition `a`, first place and not tied, for `power` Power. */
  won(seat: number, a: Ambition, power: number) {
    const p = this.players[seat];
    switch (this.fate[seat]) {
      case "F1":
        if (this.first === seat) this.advance(seat, power);
        return;
      case "F2":
        if (!this.regent[seat]) this.advance(seat, 3);
        return;
      case "F5":
        return this.advance(seat, 2 * this.golems.filter((g) => g.seat === seat).length);
      case "F6":
        if (!COUNTS[a].some((r) => p.outrage.includes(r))) this.advance(seat, 2);
        return;
      case "F8":
        return this.advance(seat, this.faith.length ? FAITHFUL[this.faith.at(-1)! - 1].pips : 10);
    }
  }
  /** After a chapter's scoring. An Outlaw Founder advances for each system they control. */
  chapterEnd() {
    const seat = this.fate.indexOf("F2");
    if (seat < 0 || this.regent[seat]) return;
    let k = 0;
    for (let s = 0; s < SYSTEMS; s++) if (this.controller(s) === seat) k++;
    this.advance(seat, k);
  }
  /** Someone placed `k` Imperial ships on the map. A Regent Admiral winning an ambition advances. */
  placed(k: number) {
    const seat = this.fate.indexOf("F7");
    if (seat >= 0 && this.regent[seat] && this.winning(seat)) this.advance(seat, k);
  }
}

/** The Fates whose Act I the engine plays. */
export const READY = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8"];
