import {
  type Also,
  ARSENAL,
  BANNER,
  BUNKER,
  CADRE,
  Campaign,
  CELLS,
  type Deal,
  type Flagship,
  GOLEMS,
  HOARD,
  hidden,
  LEAGUE,
  LIGHTS,
  PROPOSALS,
  sides,
  SYMPATHY,
  TRUST,
  TWISTED,
  UPGRADES,
  VAULT,
  WELL,
} from "./campaign.ts";
import { type Card, FAITHFUL, label, SUITS } from "./cards.ts";
import { COURT, type Court, courtName } from "./court.ts";
import { ALL_FATES, CAMPAIGN_CARDS, COUNCIL, dealtIn, LIAISONS } from "./fates.ts";
import KIT from "./kit.json" with { type: "json" };
import NAMES from "./names.json" with { type: "json" };
import { type Choice, CRATES, type Face, type Game, keysOf, RAID, SHIP, TARGET, type Target, type Task, TROPHIES } from "./game.ts";
import { ARTIFACTS, SUPPORT, VAULTS_LEADERS, ZEALOTS } from "./artifacts.ts";
import { LEADERS, LORE } from "./leaders.ts";
import { VAULTS_COURT } from "./vaults.ts";
import { SLOTS, cluster, id, RESOURCES, TYPE, VOID, type Resource } from "./map.ts";

/** A system as players read it: its cluster, and a planet's resource or "gate". */
export const place = (s: number, g?: Game) => (s === TWISTED ? (g?.feature ? "the Void" : "the Twisted Passage") : `${cluster(s) + 1} ${(g ? g.planet(s) : TYPE[s]) ?? "gate"}`);

/** An action card's name, its pips as ✦, which `WithIcons` draws as the card's pip. */
/** "a, b, and c". */
export const list = (xs: string[]) => new Intl.ListFormat("en").format(xs);
export const capitalize = (s: string) => s.replace(/^./, (x) => x.toUpperCase());
export const cardName = (c: Card) => (c.event ? (c.machine ? "the Machine's Event card" : "an Event card") : `${c.mandate ? "the Mandate" : `${c.number} ${c.suit}`} ${"✦".repeat(c.pips)}`);

/** Campaign Kit One's version of the card with printed id `id`, if it has one. */
export const kitCard = (id: string) => (KIT as Record<string, { name: string; text: string } | undefined>)[id];

/** A Faithful card's name in the Court by id, `FAITH1` to `FAITH9`, like "Faithful 3 ✦✦✦". Undefined for other cards. */
export const faithTitle = (id: string) => {
  const c = id.startsWith("FAITH") ? FAITHFUL[+id.slice(5) - 1] : undefined;
  return c && `Faithful ${c.number} ${"✦".repeat(c.pips)}`;
};

/** A Court card's name in `g`. */
export const courtTitle = (g: Game, card: { id: string; name: string }) => faithTitle(card.id) ?? (((g as Partial<Campaign>).kit && kitCard(card.id)?.name) || card.name);

/** Court card `i`'s name, or the top of the Court deck's for -1. */
const inCourt = (g: Game, i: number) => (i < 0 ? `${courtTitle(g, g.courtDeck[0])} from the deck` : courtTitle(g, g.court[i].card));

/** In a raid, a key for each a steal costs. */
const keys = (g: Game, cost: number) => (g.stack.at(-1)?.t === "raid" && cost ? ` ${"⚷".repeat(cost)}` : "");

/** The raid cost of each of `slots`. */
const costs = (slots?: number[]) => slots?.map((i) => ` ${"⚷".repeat(RAID[i])}`).join("") ?? "";

/** The keys of the copy of `r` a choice takes from `seat`, the leftmost when it names no slot. */
const copy = (g: Game, seat: number, r: Resource, slot = g.players[seat].slots.indexOf(r)) => (slot >= 0 && slot < CRATES ? slotKeys(g, seat, slot) : "");
/** The keys of `seat`'s slot `slot`, when the same resource sits in slots that cost a raid different keys. */
const slotKeys = (g: Game, seat: number, slot: number) => {
  const { slots } = g.players[seat];
  return slots.some((x, i) => x === slots[slot] && RAID[i] !== RAID[slot]) ? ` ${"⚷".repeat(RAID[slot])}` : "";
};

/** The card that holds a resource, for a slot that isn't on a board. */
const onCard = (slot?: number) =>
  slot === undefined || slot < WELL
    ? ""
    : ` on ${slot === WELL ? "the Well of Empathy" : slot === SYMPATHY ? "Council Sympathizer" : slot === ARSENAL ? "Arsenal Keepers" : slot >= CELLS ? "the Captives box" : slot >= LEAGUE ? "Merchant League" : slot >= VAULT ? "the Green Vault" : "the Pirate Hoard"}`;

/** Which copy a choice pays with: its keys, or the card that holds it. */
const from = (g: Game, seat: number, slot?: number) => (slot !== undefined && slot < CRATES ? slotKeys(g, seat, slot) : onCard(slot));

/** The systems an option involves, for finding it on the map. */
export function systems(c: Choice): number[] {
  if (c.kind === "move" || c.kind === "witness" || c.kind === "drift" || c.kind === "guide") return [c.from, c.to];
  if (c.kind === "slipstream" || c.kind === "pilgrim") return [c.to];
  if ("system" in c && c.system !== undefined) return [c.system];
  return [];
}

/** The systems whose boxes offer `seat`'s option `c`: where its pieces are now, or both ends of a Guide, which can go either way. */
export function starts(g: Game, seat: number, c: Choice): number[] {
  if (c.kind === "move" || c.kind === "witness" || c.kind === "drift") return [c.from];
  if (c.kind === "guide") return [c.from, c.to];
  if ("system" in c && c.system !== undefined) return [c.system];
  if ("deal" in c && c.deal && "system" in c.deal && c.deal.system !== undefined) return [c.deal.system];
  if (!("rolled" in g)) return [];
  const k = g as Campaign;
  if (c.kind === "slipstream") return [k.flagship[c.by ?? seat]!.system];
  if (c.kind === "pilgrim") return [k.pilgrims[c.token]];
  if (c.kind === "deliver" || c.kind === "seek") return [k.portal!];
  if (c.kind === "rumor") return [k.rumors[c.token].system];
  if (c.kind === "unclue") return [k.clues[c.clue].system];
  return [];
}

/** How `viewer` sees another's pick that moves a card they can't see: a copy, a discard, or a card that passes between two others' hands. Null for the rest. */
export function faceDown(g: Game, c: Choice, viewer: number, who: (s: number) => string): string | null {
  if (c.kind === "prelude" && LIGHTS.includes(c.card)) return `Use ${cardTitle(c.card)}, discarding a card`;
  if (c.kind === "toss") return "Discard a card";
  if (c.kind === "haven") return "Hide the Pirate Haven";
  if (c.kind === "spread") return `Place a Rumor at ${place(c.system)}`;
  if (c.kind === "portal") return "Hide the Portal";
  if (c.kind === "swap" && c.seat !== viewer) return `Swap a card with ${who(c.seat)}`;
  if (c.kind === "manipulate" && c.take !== undefined && c.rival !== viewer) return `Take a card from ${who(c.rival)} and give one back`;
  if (c.kind === "spy" && c.to !== viewer) return `Give a card to ${who(c.to)}`;
  if (c.kind === "hand") {
    const { to } = g.stack.at(-1) as Extract<Task, { t: "inform" }>;
    if (to !== viewer) return `Give a card to ${who(to)}`;
  }
  if (c.kind === "present") {
    const { to } = g.stack.at(-1) as Extract<Task, { t: "present" }>;
    return `Pass a card to ${who(to)}`;
  }
  if (c.kind === "play" && c.mode === "copy") return "Copy with a card face down";
  if (g.stack.at(-1)?.t === "heir") return "Pick a leader";
  if (c.kind === "prophesy") return "Write down an ambition";
  if (c.kind === "slip") {
    const t = g.stack.at(-1)!;
    if (!("to" in t)) return "Take an action card";
    if (t.to !== viewer) return `Give a card to ${who(t.to as number)}`;
  }
  if (c.kind === "seize" && c.card && !c.reveal) return "Seize the initiative with a card face down";
  return null;
}

/** The Policy Regime each Policy lets the Councilor place. */
export const REGIMES = { war: "CO11", escalation: "CO12", peace: "CO13" };

const NAMED = NAMES as Record<string, string>;
/** An Act's name, like "Act II". */
export const actName = (act: number) => `Act ${["I", "II", "III"][act - 1]}`;

/** A card's name by id. A two-sided card goes by its front. */
export const cardTitle = (id: string) =>
  [...LEADERS, ...VAULTS_LEADERS, ...ZEALOTS, ...ARTIFACTS, ...SUPPORT, ...LORE].find((c) => c.id === id)?.name ?? NAMED[id] ?? NAMED[`${id}A`] ?? courtName(id) ?? CAMPAIGN_CARDS.get(id)?.name ?? kitCard(id)?.name ?? id;

/** The cards behind the names in `g`. A campaign prints some of the base game's Court cards with other text. */
export const prints = (g: Game): ReadonlyMap<string, Court> => {
  const also = g instanceof Campaign ? g.attachments.map((x) => x.card) : [...COURT, ...VAULTS_COURT];
  return new Map([...also, ...g.court.map((c) => c.card), ...g.players.flatMap((p) => p.guild)].map((c) => [c.name, c]));
};

/** A Court card's name by id, from wherever it is in `g`. */
export const named = (g: Game, id: string) =>
  faithTitle(id) ?? [...g.court.map((c) => c.card), ...g.players.flatMap((p) => p.guild)].find((c) => c.id === id)?.name ?? courtName(id) ?? CAMPAIGN_CARDS.get(id)?.name ?? cardTitle(id);

/** A Trophy of kind `k` taken from seat `of`. The Blight's are Blight. */
const trophy = (g: Game, k: number, of: number, who: (s: number) => string) =>
  of === g.n + 1 && !k ? "a Blight Trophy" : k >= CADRE ? `a ${RESOURCES[k - CADRE]} Cadre Trophy` : `a ${k === BANNER ? "Banner" : k === BUNKER ? "Bunker" : TROPHIES[k]} Trophy of ${who(of)}`;
const captive = (of: number, ship: boolean, who: (s: number) => string) => `a Captive${ship ? " ship" : ""} of ${who(of)}`;

const TARGETS: Partial<Record<Target, string>> = {
  imperial: "fresh Imperial ship",
  "damaged imperial": "damaged Imperial ship",
  judged: "fresh Judge's ship",
  "damaged judged": "damaged Judge's ship",
  bunker: "Bunker",
  banner: "Banner",
  cadre: "Cadre",
};
const REPAIRS: Record<string, string> = { imperial: "an Imperial ship", judged: "a Judge's ship", blight: "Blight", bunker: "a Bunker", banner: "a Banner", cadre: "a Cadre" };
/** Ships moving: Loyal ones as the base game says them, then Imperial ones and the Judge's. */
function ships(c: { fresh: number; damaged: number; imperial?: [number, number]; judged?: [number, number, true?] }) {
  const loyal = [c.fresh && `${c.fresh} ship${c.fresh > 1 ? "s" : ""}`, c.damaged && `${c.damaged} damaged`].filter(Boolean).join(" and ");
  // the Judge's fresh count includes their Flagship when it moves
  const judged = c.judged && ([c.judged[0] - (c.judged[2] ? 1 : 0), c.judged[1]] as [number, number]);
  return [loyal, ...of(c.imperial, "Imperial"), ...of(judged, "Judge's"), c.judged?.[2] && "the Judge's Flagship"].filter(Boolean).join(", ");
}
const of = (k: [number, number] | undefined, whose: string) => (k ?? [0, 0]).map((n, i) => n && `${n} ${i ? "damaged " : ""}${whose} ship${n > 1 ? "s" : ""}`);

/** What's built on a Flagship, an Upgrade a line. */
export function outfitted(f: Flagship) {
  const lines = f.upgrades.flatMap((up, i) => {
    if (!up) return [];
    const [piece, armor] = [up, f.armor[i]].map((p) => p && `${p.damaged ? "damaged " : ""}${p.kind}`);
    return [`${UPGRADES[i]}: ${piece}${armor ? `, with ${armor} Armor` : ""}`];
  });
  return lines.join("\n") || "No Upgrades";
}

type Words = [asks: string, stop: string];
type Ask<K extends Task["t"]> = Words | ((t: Extract<Task, { t: K }>, g: Game, who: (s: number) => string) => Words);

/** The second Court deck: what each moment its cards work asks. */
const WHENS: Record<Extract<Task, { t: "when" }>["on"], Words> = {
  seize: ["You seized the initiative", "Use nothing"],
  pass: ["You passed the initiative", "Use nothing"],
  play: ["Use all the pips?", "Keep the card"],
  declare: ["You declared an ambition", "Use nothing"],
  battle: ["After the battle", "Use nothing"],
  tax: ["Pillager Gang", "Don't damage the city"],
};

/** What each task that can be stopped asks, and what stopping does. */
const STOPS: { [K in Task["t"]]?: Ask<K> } = {
  replace: ["Pick an Imperial ship to replace", ""],
  heir: (t, g) => [`Pick a leader. Your artifact is ${cardTitle(g.trove!.offers[t.seat].artifact)}`, ""],
  archives: ["Search the archives", ""],
  gathering: ["Take an action card", ""],
  prophesy: ["Ancient Prophecy: write down an ambition", ""],
  prophecy: (t) => [`Ancient Prophecy: ${t.a}`, "Don't add to it"],
  placing: ["Emperor's Crown", "Declare with the highest Available marker"],
  lobby: (t) => [`Hegemon's Scepter: ${t.n} left`, "Influence no more cards"],
  reap: (t, g) => [`${t.r === "relic" ? "Crystal Egg" : "Soul Waters"}: ${t.n} of ${g.chapter} left`, `Take no more ${t.r}`],
  repatriate: (t) => [`Glass Diadem: return ${t.n} more`, ""],
  keep: ["Jade Box: keep which resource?", ""],
  creed: ["Flip the Doctrine to a side", ""],
  stoke: ["Place a Seizing card", ""],
  tithe: ["Discard a resource", ""],
  disarm: ["Irregular: discard a Weapon", ""],
  inquire: ["Prescient: ask for a card?", "Ask for nothing"],
  yield: (t, _, who) => [`Give ${who(t.to)} a card`, ""],
  return: (t, _, who) => [`Give ${who(t.to)} any card`, ""],
  free: (t) => [t.may ? "Take the action?" : "Take the action", "Take no action"],
  extra: ["Another action?", "Take no more actions"],
  catapult: (t, g) => ["Keep moving?", `Stop at ${place(t.at, g)}`],
  sprint: ["Sprinter Drives", "Move no more ships"],
  beloved: ["Beloved", "Don't influence"],
  bold: ["Bold", "Influence no more cards"],
  gain: (t) => [t.of ? "Scrappy" : "Ambitious", "Gain nothing"],
  when: (t) => WHENS[t.on],
  spare: (t) => ["Bliss Monger", `Provoke ${t.resource} Outrage`],
  muster: ["Logistics Chief", "Move no more ships, then repair and build"],
  hoard: ["Highborn", "Gain no more resources"],
  riots: ["Tax Riots", "Tax no cities"],
  strikes: ["Starport Strikes", "Build no more ships"],
  scoring: (t) => ["Parade-Masters", `Score only first place in ${t.a}`],
  raid: ["Raid", "End the raid"],
  rob: ["Steal", "Steal nothing"],
  propaganda: ["Steal or take a Weapon card", ""],
  trophies: (t, _, who) => [`Bloody Politics: ${t.n === 1 ? "an agent" : `${t.n} agents`} of ${who(t.owner)}`, ""],
  asking: ["Cordial Politics: who answers first?", ""],
  bribe: (t, _, who) => [`Cordial Politics: ${who(t.by)} takes ${t.n === 1 ? "your agent" : `your ${t.n} agents`}`, "Give nothing"],
  connected: ["Connected", ""],
  unearthed: (t) => [t.hit ? "Unearth: the die destroys the Vault" : "Unearth: the die misses the Vault", "Keep the roll"],
  captives: ["Return Captives", "Return no more Captives"],
  declare: ["Declare an ambition?", "Declare nothing"],
  uprising: ["Mass Uprising: choose a cluster", ""],
  landing: (t, g) => [`Place a ship in which systems? ${g.players[t.seat].ships} left`, ""],
  recasts: ["Which card rerolls dice first?", ""],
  resilient: (t, _, who) => [`Resilient: ${who(t.of)} repairs first?`, "Repair after my move or card"],
  farseers: (t, g, who) => [
    t.of !== undefined && !g.players[t.seat].hand.length ? `Farseers: ${who(t.of)} has ${g.players[t.of].hand.map(cardName).join(", ")}` : "Farseers",
    t.early ? `Use ${{ LEAD04: "Ambitious", LEAD08: "Bold" }[g.players[t.seat].leader!] ?? "Connected"} first` : "Swap nothing",
  ],
  toss: (t) => ["Farseers", `Discard no more and draw ${t.k} card${t.k === 1 ? "" : "s"}`],
  spreads: ["Outrage Spreads", "Choose no Outrage"],
  song: (_, g) => ((g as Partial<Campaign>).kit ? ["Free States Revolt: free a city?", "Free no city"] : ["Return a city?", "Return no city"]),
  initiative: ["Seize the initiative?", "Leave the initiative"],
  seize: ["Seize the initiative?", ""],
  ruthless: ["Ruthless", "Don't hit the building"],
  mythic: ["Mythic", "Leave the planet as it is"],
  sensors: ["Predictive Sensors", "Move no more ships"],
  charm: ["Tycoon’s Charm", "Discard nothing more"],

  doctrine: (_, g) => ["Set Doctrine", `Keep the doctrine at ${(g as Campaign).doctrine}`],
  society: ["Blight Society", "Keep my psionic"],
  court: ["Feudal Courts", "Place no Court token"],
  sow: ["Sower of Division", "Place no agent"],
  scheme: ["Conspiracies", "Refill the Court from its deck"],
  dread: ["Provoke Outrage?", "Provoke no Outrage"],
  boon: (t, _, who) => [t.seat === t.from ? `Give ${who(t.to)} a Favor` : `Take a Favor from ${who(t.from)}`, ""],
  clashed: (t) => [`Empath’s Vision: reroll your Clash dice? (${t.hits} hit${t.hits === 1 ? "" : "s"})`, "Don’t reroll"],
  exposed: (t, _, who) => [`Empath’s Vision: reroll the dice for ${who(t.of)}’s Spies? (${t.hits} hit${t.hits === 1 ? "" : "s"})`, "Don’t reroll"],
  maul: (t) => [`Empath’s Vision: reroll your dice against the Planet-Eater? (${t.hits} hit${t.hits === 1 ? "" : "s"})`, "Don’t reroll"],
  herd: ["Bring Blight along?", "Leave the Blight"],
  omen: (_, g) => {
    const { symbol, edict, cluster } = (g as Campaign).rolled;
    const alone = (g.stack as { t: string }[]).at(-2)?.t === "hushed";
    return [`Empath’s Vision: reroll the event ${alone ? "die" : "dice"}? (${edict ? "Edict" : "Crisis"} ${["▲", "☾", "⬡"][symbol - 1]}${alone ? "" : `, cluster ${cluster + 1}`})`, "Don’t reroll"];
  },
  feed: (t) => ["The Caretaker", t.lore ? "Keep my lore cards" : "Keep my Golems"],
  arbiter: ["The Arbiter", "Give nothing more"],
  commonwealth: ["Commonwealth Ambition", "Don't add the marker"],
  resettle: ["Resettle?", "Keep my Flagship"],
  sycophants: ["Sycophants", "Place no ships"],
  resist: (t, _, who) => [`Battle ${who(t.against)}?`, "Don't battle"],
  armistice: ["Call for Armistice", "Attach no Armistice"],
  golemAct: (t, g) => {
    const { kind } = (g as Campaign).golems[t.golem];
    return [`${GOLEMS[kind]} Golem`, ["Destroy nothing", "Repair nothing more", "Move no ships", "Gain nothing"][kind]];
  },
  liaison: ["Liaisons", "Gain nothing"],
  mob: (t, g, who) => [`Mob Captain: ${who(t.by)} is securing ${courtTitle(g, g.court[t.card].card)}`, "Let them secure it"],
  expose: ["Expose a Rival's Spies?", "Expose nobody"],
  jam: ["Comms Jamming", "Keep it"],
  dance: ["Dance Caller: pass the initiative to any Rival", "Pass it on as usual"],
  waltz: ["The Grand Ball", "Swap nothing"],
  beckon: ["An Invitation: name an action card", ""],
  barter: ["Nectar Dealer", "Swap nothing"],
  couple: ["Dance Partners", ""],
  endorse: ["Councilor: choose the First Regent", ""],
  tribute: ["Council Inquisitor: take a Favor", ""],
  regime: ["Institute Policy Regime", "Place no regime"],
  solidarity: ["Solidarity", "Leave Free States Revolt tucked"],
  congress: ["Call the Congress", "Leave Freestate Congress tucked"],
  freeing: ["Free States Revolt", ""],
  reserve: ["Radical: which Vox card joins the Court deck?", ""],
  source: (t) => [`Growing Discontent: gain ${t.r} from where?`, ""],
  foremost: ["Cleanup: which resolves first?", ""],
  unrest: (t) => [`Growing Discontent: the ${t.r} supply is empty`, "Free no city"],
  pledge: (t) => [`Reach Congress: resources on the ${t.a} box`, "Place nothing more"],
  unpledge: (t) => [`Freestate Ambitions: return a resource from the ${t.a} box`, ""],
  canvass: ["Freestate Congress", ""],
  present: (t, _, who) => [`Dance Partners: pass a card to ${who(t.to)}`, ""],
  heed: (t) => [`${t.card === "HE10" ? "The Monarch" : "The Warrior"}`, t.card === "HE10" ? "Influence nothing" : "Build nothing"],
  heist: ["Spies steal Sworn Guardians: in which order?", ""],
  mug: (t) => [`Clash: ${t.hits} hit${t.hits === 1 ? "" : "s"} left`, ""],
  surrender: ["Clash: who takes my agents?", ""],
  speakers: (_, g) => ["Stone-Speakers", (g as Campaign).kit ? "Don't roll the event die" : "Keep my turn"],
  ships: (t, _, who) => [`Requisition Ships: replace a ship of ${who(t.regents[0])}'s`, "Replace no ships"],
  rebel: ["Becoming an Outlaw", "Place no Outlaw title"],
  revolt: (t) => ["Free States Revolt", `Gain no more ${t.r}`],
  throne: ["Imperial Council", "Leave the First Regent title"],
  call: ["Call a Summit?", "Don't call a Summit"],
  loot: ["The Imperial Trust", "Take nothing more"],
  order: (_, g) => [(g as Campaign).kit ? "Summit: Return Favors" : "Summit: Call to Order", "Go on to Negotiations"],
  talks: (t) => {
    const left = PROPOSALS - t.made[t.seat];
    return [`Summit: ${left} proposal${left === 1 ? "" : "s"} left`, "Make no more proposals"];
  },
  ask: (t, g, who) => {
    const { give, get } = sides(t);
    const side = (from: number, x: Deal[]) => deals(g as Campaign, from, x, anyone(g, who), (s) => place(s, g));
    return [`Proposal to ${who(t.to)}: give ${side(t.seat, give)}${get.length ? `, get ${side(t.to, get)}` : ""}`, ""];
  },
  agents: ["Place agents", "Place no more agents"],
  looms: ["Blight Looms", "Purge nothing"],
  fiasco: (t) => [t.once ? "Envoys Protest" : "Diplomatic Fiasco", ""],
  poach: (t, _, who) => [`Diplomatic Fiasco: a Favor from ${who(t.rivals[0])}`, ""],
  tiebreak: (t) => [t.step === "action" ? "Who may take the Imperial Action?" : "Who may change the policy?", ""],
  arms: ["Policy of War: who gains a Weapon next?", ""],
  manage: (t, g, who) => [g.players[t.seat].hand.length ? `Swap a card with ${who(t.rival)}` : `${who(t.rival)}'s hand: ${g.players[t.rival].hand.map(cardName).join(", ")}`, ""],
  leaving: ["Who becomes an Outlaw next?", ""],
  short: ["Requisition Ships: whose ship may be replaced?", ""],
  dividends: ["Peace Dividends: place a ship at a gate", ""],
  laugh: ["Laugh at Your Rivals’ Folly", ""],
  rebuke: ["Who gains a Psionic from Rebuke of the Empaths?", ""],
  unmonopoly: ["Which Monopoly returns to the supply?", ""],
  titles: ["Which resolves first?", ""],
  rogue: ["Rogue Admirals: bury a Guild card", ""],
  forfeit: ["Diplomatic Fiasco: return a Favor", ""],
  anthem: (_, g) => [`${(g as Partial<Campaign>).kit ? "Free States Revolt" : "Song of Freedom"}: free which city?`, ""],
  garrison: (t, g, who) => [`Policy of Escalation: a starport of ${(g as Campaign).imperial < t.regents.length ? "a Regent who paid" : who(t.regents[0])}`, ""],
  speak: ["Steal an Awake Golem", ""],
  summon: ["Advocate’s Demand", "Demand nothing"],
  librarians: ["Librarians", "Draw no lore card"],
  hosts: ["Happy Hosts", "Keep no more Captives"],
  defectors: ["Imperial Defectors", "Don't resolve the Crisis"],
  guildmaster: ["Guildmasters", "Steal nothing"],
  pilgrimage: ["Pilgrimage", "Choose no suit"],
  stash: ["The Pirate Hoard", "Return the rest to the supply"],
  pilgrims: ["Pilgrims", "Move no more Pilgrims"],
  freeze: ["Green Vault", "Don't freeze it"],
  colors: ["Banners", "Take no more Banners"],
  agenda: ["Judge Sets Agenda", "Declare nothing"],
  alt: (t, g) => ["Which ambition?", `Keep ${(t.plot ?? g.markers[t.marker].box) === "tycoon" ? "Tycoon" : "Empath"}`],
  storm: ["Passage Storms", "Move no more ships"],
  fealty: ["Lord of the Fief", "Leave the card"],
  release: ["Captive Release", "Choose no Bunker"],
  foil: ["Foil a Conspiracy?", "Guess nothing"],
  feast: ["Feast Day", "Replace no city"],
  balk: ["Empire Balks at Peace", "Flip no Ceasefire token"],
  rumor: ["Rumors of the Haven", "Investigate nothing"],
  seek: ["Seek the Portal", "Scrap no more ships"],
  apostasy: ["Breaking the Faith", "Leave the ideals"],
  endow: ["Imperial Sponsor", "Keep my resources"],
  reprisal: ["Navy Reprisal", "Hit nothing"],
  insiders: ["Council Insiders", "Don't use Council Insiders"],
  enlist: ["Join the Empire?", "Stay an Outlaw"],
  hero: ["People’s Hero", "Calm no Outrage"],
  quorum: (t) => (t.step === "action" ? ["Take the Imperial Action?", "Take no Imperial Action"] : ["Change the policy?", "Keep the policy"]),
  demand: (t, g, who) => [`Imperial Demand: ${who(t.from)} pays`, g.players[t.from].agents ? `Take a Favor from ${who(t.from)}` : `Don't outlaw ${who(t.from)}`],
  parade: ["Parade Fleets", "Place no ships"],
  defect: ["Become an Outlaw?", "Stay a Regent"],
  league: ["Merchant League", "Gain no more resources"],
  foundries: ["Use Imperial Foundries", "Trade no more ships"],
  extort: (t) => [t.then ? "Ceasefires: spend a Weapon" : t.paid ? "Blight Fury: spend a Psionic" : `Discard a ${t.r}`, ""],
};

function words(g: Game, who: (s: number) => string): Words | undefined {
  const t = g.stack.at(-1);
  const ask = t && (STOPS[t.t] as Ask<Task["t"]> | undefined);
  return typeof ask === "function" ? ask(t as never, g, who) : ask;
}

/** The abilities that give another action. */
const ANOTHER: Record<string, string> = { LEAD06: "Tactical", LEAD07: "Charismatic", LEAD12: "Influential", LEAD21: "Efficient" };
/** What opened the current decision, unless its title says so. */
export function cause(g: Game, who: (s: number) => string) {
  const id = g.stack.at(-1)?.cause;
  if (!id) return null;
  const name = ANOTHER[id] ?? courtTitle(g, { id, name: named(g, id) });
  return asks(g, who)?.includes(name) ? null : { id, name };
}

type Split = RegExp | [RegExp, row: string, button: string];
/**
 * How each kind of option splits into the row's words and its button's, as `$1` and `$2` or as
 * replacements. A kind with nothing to pick isn't here and gets a line of its own, like leaving
 * the Empire or ending a turn.
 */
const ROWS: { [K in Choice["kind"]]?: Split } = {
  abduct: /^(Capture agents from) (.*)$/,
  agenda: /^(Declare .* for) (.*)$/,
  angered: /^(Unleash the Blight on) (.*)$/,
  annex: /^(Annex .* at) (.*)$/,
  anoint: [/^(?:(Take their agent from|Return a Favor of) (.*)|(Name) (.*)( the Judge's Chosen))$/, "$1$3$5", "$2$4"],
  apostasy: /^(Remove) (.*)$/,
  armistice: /^(Sign the Armistice on) (.*)$/,
  add: /^(First, also give|First, also ask for) (.*)$/,
  ask: [/^Ask for (.*) in return$/, "Propose it, asking for", "$1"],
  balk: /^(Balk at peace in) (.*)$/,
  bargain: /^(Bargain with .*? for) (.*)$/,
  bestow: /^(Give .* to) (.*)$/,
  bodies: /^(Call Bodies at) (.*)$/,
  bribe: [/^Give (.*) (to stay .*)$/, "Give $2", "$1"],
  break: /^(Break) (.*)$/,
  build: /^(Build|Summon) (a .*)$/,
  bunker: /^(Build a Bunker at(?: .*, capturing)?) (.*)$/,
  calm: /^(Calm) (.*)$/,
  captive: [/^(Return a Captive of .*?)(?: for (.*))?$/, "$1 for", "$2"],
  charm: /^(Discard .* to gain) (.*)$/,
  claim: /^(Claim) (.*)$/,
  clash: /^(Clash at) (.*)$/,
  mug: /^(Take an agent of) (.*)$/,
  waltz: [/^(Swap .*?) (for .*)$/, "$1", "$2"],
  beckon: /^(Name \w+) (\d.*)$/,
  present: /^(Pass) (.*)$/,
  dance: /^(Pass the initiative to) (.*)$/,
  barter: /^(Swap .* for) (.*)$/,
  couple: /^(Take .* as Current Partner), (and .*)$/,
  endorse: /^(Give First Regent and the initiative to) (.*)$/,
  tribute: /^(Take a Favor from) (.*)$/,
  shape: /^(Change the policy to) (.*)$/,
  rally: /^(Rally: place a damaged Cadre at) (.*)$/,
  reserve: /^(Shuffle in) (.*)$/,
  tap: /^(Gain it from) (.*)$/,
  pledge: /^(Place) (.*)$/,
  unpledge: /^(Return) (.*)$/,
  canvass: [/^(?:(Place .* on) (.*)|(Gain) (.*))$/, "$1$3", "$2$4"],
  expand: /^(Expand the Machine Mind with) (.*)$/,
  fee: /^(Spend) (.*)$/,
  forge: /^(Draw) (.*)$/,
  entrust: /^(Give .*?) (The .*)$/,
  infiltrate: /^((?:Place|Spend .* to place) a Spy on) (.*)$/,
  clue: /^(Uncover a clue with) (.*)$/,
  cluster: /^(Cluster) (.*)$/,
  land: /^(Place a ship at) (.*)$/,
  colors: /^(Take the Banner at) (.*)$/,
  compel: /^(Spend a Favor to compel) (.*)$/,
  court: /^(Place my Court token for) (.*)$/,
  declare: /^(Declare) (.*)$/,
  demand: /^(Pay|Take .*?'s) (.*)$/,
  discard: /^(Discard) (.*)$/,
  doctrine: /^(Switch the doctrine to) (.*)$/,
  draft: /^(Take) (.*)$/,
  dread: /^(Provoke .* Outrage for 2 ships at) (.*)$/,
  drift: /^(Drift .* to) (.*)$/,
  drop: /^(Bury|Discard) (.*)$/,
  eat: /^(Scrap) (.*)$/,
  endow: /^(Endow) (.*)$/,
  exile: /^(Outlaw|Flip) (.*)$/,
  export: /^(Export) (.*)$/,
  extort: /^(Discard|Spend) (.*)$/,
  fairness: [/^Take (.*) from (.*?)( ⚷+)?$/, "Take from $2", "$1$3"],
  fawn: /^(Place a ship at) (.*)$/,
  feast: /^(Hold a Feast Day in) (.*)$/,
  feed: /^(Scrap) (.*)$/,
  fief: /^(Claim a Fief over) (.*)$/,
  flagship: /^(Place my Flagship at) (.*)$/,
  flip: /^(Flip) (.*)$/,
  foil: /^(Guess Conspiracy \d+ is) (.*)$/,
  force: /^(Return .* to give) (.*)$/,
  foundry: /^(Trade) (.*)$/,
  fetch: [/^Take (.*) from the Court (.*)$/, "Take from the Court $2", "$1"],
  fragment: /^(Repair the Hammer fragment at) (.*)$/,
  gain: /^(Gain|The) (.*)$/,
  gate: /^(Into) (.*)$/,
  gift: /^(Pass) (.*)$/,
  give: /^(Give .* to) (.*)$/,
  golem: /^(Use) (.*)$/,
  grant: /^(Grant) (.*)$/,
  guess: /^(Guess the Haven is at) (.*)$/,
  guide: /^(Guide ships between .* and|Guide .* to) (.*)$/,
  hand: /^(Give .* to) (.*)$/,
  harvest: /^(Harvest Blight at .* for) (.*)$/,
  haven: /^(Hide the Pirate Haven at) (.*)$/,
  hear: [/^Ask (.*) first$/, "Ask first", "$1"],
  hit: /^(Hit) (.*)$/,
  homestead: /^(Settle at) (.*)$/,
  idol: /^(Wake) (.*)$/,
  influence: /^(Influence) (.*)$/,
  inquire: /^(Ask .* for) (.*)$/,
  keep: /^(Keep) (.*)$/,
  levy: /^(Levy a ship from) (.*)$/,
  liberate: /^((?:Return|Free) .* city at) (.*)$/,
  lodge: /^(Put the Golem on) (.*)$/,
  loot: [/^Steal (.*) from the Imperial Trust$/, "Steal from the Imperial Trust", "$1"],
  manipulate: /^(Take .* from .* for my) (.*)$/,
  martyr: /^(.* at) (.*)$/,
  mythic: /^(Make the planet) (.*)$/,
  nurture: /^(Nurture my city at) (.*)$/,
  offer: /^(Propose to .*, giving) (.*)$/,
  outfit: [/^Place a (.*) as (.*)$/, "Place as $2", "$1"],
  outrage: [/^(.*?)(\w+) (Outrage.*)$/, "$1$3", "$2"],
  parade: /^(Parade ships to|Place ships at) (.*)$/,
  passage: /^(Open the Twisted Passage at) (.*)$/,
  pilfer: [/^Steal (.*) from (.*?)( ⚷+)$/, "Steal from $2", "$1$3"],
  pilgrim: /^(Move a Pilgrim from .* to) (.*)$/,
  pilgrimage: /^(Go on pilgrimage with) (.*)$/,
  place: /^(Place an agent on|Take their agent from) (.*)$/,
  plot: [/^Plot in (.*)'s color$/, "Plot in the color of", "$1"],
  plunder: /^(Plunder) (.*)$/,
  policy: /^(Set the policy to) (.*)$/,
  portal: /^(Hide the Portal at) (.*)$/,
  prelude: /^(Use .*, discarding my|Use .* (?:at|on|by|to declare)|Use .* to gain(?= \d)|Use .*(?= ×)|Use|Spend|Discard) (.*)$/,
  prepare: /^(Prepare the Planet Hammer at) (.*)$/,
  prophesy: /^(Write down) (.*)$/,
  prune: /^(Prune my .* at) (.*)$/,
  purge: /^(Purge the Blight from) (.*)$/,
  raise: /^(Raise a Free .* at) (.*)$/,
  ransack: /^(Ransack|Instead of .*, ransack) (.*)$/,
  recall: /^(Return your agent from) (.*)$/,
  recover: /^(Recover a Guild card under) (.*)$/,
  refit: /^(Repair) (.*)$/,
  release: /^(Release my Captives at) (.*)$/,
  relics: /^(Return) (.*)$/,
  repair: /^(Repair) (.*)$/,
  repatriate: /^(Return) (.*)$/,
  reprisal: /^(Reprisal in) (.*)$/,
  requisition: /^(.* Imperial ship at) (.*)$/,
  resolve: /^(Resolve) (.*)$/,
  recast: /^(Reroll with) (.*)$/,
  revolt: /^(Incite revolt at) (.*)$/,
  rifles: /^(Fire rifles from .* in) (.*)$/,
  rumor: /^(Investigate the rumor at) (.*)$/,
  salve: /^(Repair .* ship at) (.*)$/,
  sate: /^(Scrap) (.*)$/,
  scatter: /^(Scatter the agents on) (.*)$/,
  scheme: /^(Refill the Court with .* to place a Conspiracy on) (.*)$/,
  scrapShip: /^(Scrap a (?:damaged |fresh )?ship (?:at|from)) (.*)$/,
  search: [/^Take (.*) (from the Court .*)$/, "Take $2", "$1"],
  secure: /^(Secure|Instead of .*, secure) (.*)$/,
  seeded: /^(Seed the Blight at) (.*)$/,
  seek: /^(Scrap) (.*)$/,
  settle: [/^Place a (.*) at (.*)$/, "Place at $2", "$1"],
  shed: /^(Discard) (.*)$/,
  shift: /^(Shift from .* to) (.*)$/,
  unearth: /^(Unearth .* at) (.*)$/,
  shelf: /^(Put it under) (.*)$/,
  slip: /^(Take|Give .*? my) (.*)$/,
  smite: /^(Destroy the damaged ships at) (.*)$/,
  snatch: /^(Take) (.*)$/,
  sow: /^(Sow .* Outrage on) (.*)$/,
  spawn: /^(Spawn the Blight at) (.*)$/,
  spend: /^(Spend) (.*)$/,
  spirits: /^(Call Spirits at) (.*)$/,
  sponsor: /^(Sponsor) (.*)$/,
  spread: /^(Place a (?:False|True) Rumor at) (.*)$/,
  spy: /^(Give .* to) (.*)$/,
  stash: [/^Take (.*) from the Hoard$/, "Take from the Hoard", "$1"],
  station: /^(Place a ship at) (.*)$/,
  steal: [/^Steal (.*?) from (.*?)( ⚷+)?$/, "Steal from $2", "$1$3"],
  stipend: [/^Take (.*) from the Imperial Trust$/, "Take from the Imperial Trust", "$1"],
  stoke: [/^Place (.*) Seizing$/, "Place the Seizing card of", "$1"],
  stow: /^(Place .* on|Keep .* in) (.*)$/,
  summon: /^(Demand) (.*)$/,
  swap: /^(Swap .* for .*'s) (.*)$/,
  tag: /^(Bring) (.*)$/,
  take: [/^Take (.*) from (.*?)( ⚷+)?$/, "Take from $2", "$1$3"],
  tax: [/^(Tax .*) at (.*?)( like it's Loyal)?( for .*| \(supply empty\))?$/, "$1$3 at", "$2$4"],
  teach: /^(Spread the Faith to) (.*)$/,
  toss: /^(Discard) (.*)$/,
  trade: [/^Trade (.*) at (.*)$/, "Trade at $2", "$1"],
  upgrade: [/^Build a (.*) as (.*)$/, "Build as $2", "$1"],
  use: /^(Add to Jade Box:|Put in my Captives:|Discard Glass Diadem to return pieces from|Recruit a damaged ship at|Return Rival agents from|Replace .* at|Place .* at|Discard .* to score|Hijack: steal 1 weapon from|Whisper: capture an agent of) (?!second place)(.*)$/,
  withdraw: /^(Return) (.*)$/,
  witness: /^(Move a Witness from .* to) (.*)$/,
  worship: /^(Give up my city at) (.*)$/,
};

const INTERESTS: Record<string, Resource> = { BC02: "material", BC09: "fuel" };

/** What an Interest can bring `seat`: `got` from the supply, then `stolen` once that runs out. */
export function interest(g: Game, seat: number, card: string) {
  const r = INTERESTS[card];
  if (!r) return null;
  const open = new Set(g.options({ t: "rob", seat, what: r, n: 1, optional: false })?.map((c) => (c.kind === "steal" ? c.from : -1)));
  const held = (s: number) => g.purse(s, r) + g.crated(s, r) + (g instanceof Campaign ? g.iced(s, r) + (g.first === s ? g.trust.filter((x) => x === r).length : 0) : 0);
  const rivals = g.players.filter((p) => p.seat !== seat && held(p.seat));
  const most = g.capacity(seat, r);
  const got = Math.min(most, g.supply[r]);
  const stolen = Math.min(
    most - got,
    rivals.reduce((k, p) => k + (open.has(p.seat) ? held(p.seat) : 0), 0),
  );
  return { r, got, stolen, scarce: got + stolen < most };
}
/** The decisions that pick one thing from each of two lists: how an option's words name its two picks, and each list's heading. */
const PAIRS: { [K in Choice["kind"]]?: [RegExp, first: string, second: string] } = {
  agenda: [/^Declare (?<first>.*) for (?<second>.*)$/, "Declare", "For"],
  captive: [/^Return (?:a Captive of )?(?<first>.*?)(?: for (?<second>.*))?$/, "Return a Captive of", "For"],
  charm: [/^Discard (?<first>.*) to gain (?<second>.*)$/, "Discard", "To gain"],
  dread: [/^Provoke (?<first>.*) Outrage for 2 ships at (?<second>.*)$/, "Provoke Outrage of", "Place 2 ships at"],
  foil: [/^Guess (?<first>.*) is (?<second>.*)$/, "Guess", "Is"],
  manipulate: [/^Take (?<second>.*) from (?<of>.*) for my (?<first>.*)$/, "Swap my", "For $<of>’s"],
  scheme: [/^Refill the Court with (?<first>.*) to place a Conspiracy on (?<second>.*)$/, "Refill the Court with", "Place a Conspiracy on"],
  swap: [/^Swap (?<first>.*) for (?<of>.*)'s (?<second>.*)$/, "Swap my", "For $<of>’s"],
  waltz: [/^Swap (?<first>.*) for (?<second>.*)$/, "Swap my", "For"],
};

/** The two picks an option described as `text` makes, and their lists' headings. */
export function pair(c: Choice, text: string) {
  const [match, ...heads] = PAIRS[c.kind] ?? [];
  const found = match?.exec(text)?.groups;
  return found ? { picks: [found.first, found.second ?? "nothing"], heads: heads.map((h) => text.replace(match!, h!)) } : null;
}

/** Whether an option spends a resource or discards a card for nothing. */
export const wasted = (c: Choice) => (c.kind === "spend" || c.kind === "prelude") && !!c.empty;

/** The row that an option described as `text` goes in, and its button there. A resource stays lowercase: its icon replaces it. */
export function row(c: Choice, text: string): [row: string, button: string] | null {
  const split: Split | undefined = wasted(c) ? [/^(\w+) (.*) (without an action|with no effect)$/, "$1 $3", "$2"] : c.kind === "tax" && c.slot < 0 && c.system === VOID ? /^(Tax .* for) (.*)$/ : ROWS[c.kind];
  const [match, words, button] = !split ? [] : split instanceof RegExp ? [split, "$1", "$2"] : split;
  if (!match?.test(text)) return null;
  return [text.replace(match, words!), (text.replace(match, button!) || "nothing").replace(/^(?!(material|fuel|weapon|relic|psionic)\b)./, (x) => x.toUpperCase())];
}

/** What advances each C Fate's final objective. */
const FINALS: Record<string, string> = {
  F17: "resources and planets that match their Outrage",
  F18: "Captives and Bunkers",
  F19: "the Keeper ambition and scrapped Relics",
  F20: "Material and Fuel",
  F21: "systems with fresh Blight",
  F22: "Passages",
  F23: "Conspiracies",
  F24: "ties for first place",
  F30: "ambitions they declared and the Machine's cards",
  F31: "ambitions won with the Herald's Guild cards",
};

/** "tycoon: each seat's count (the neutral's) → each seat's Power after +each seat's gain". A campaign's Power can be below 0. */
export const SCORED = /^(\w+): ([-\d ]+?)(?: \((\d+)\))? → ([-\d ]+?)(?: \+([-\d ]+))?$/;
export const ACT_ENDS = /^Act \d ends: Power ([-\d ]+), objectives ([\d ]+), then ([-\d ]+)$/;

/** Who won a finished game, and why. */
export function ended(g: Game, who: (s: number) => string): [result: string, why: string] | null {
  if (!g.over || g.winner === null) return null;
  const name = who(g.winner);
  const { power } = g.players[g.winner];
  const result = `${name} won with ${power} Power`;
  const tied = g.players.filter((p) => p.power === power).length > 1;
  if (!("rolled" in g)) {
    const target = TARGET[g.n];
    const why =
      power > target ? `That's past the ${g.n}-player target of ${target}.` : power === target ? `That's the ${g.n}-player target.` : `Nobody reached the ${g.n}-player target of ${target} Power by the last chapter.`;
    return [result, why];
  }
  const { fate, objective } = g as Campaign;
  const tier = (s: number) => "ABC"[dealtIn(fate[s]!) - 1];
  const done = (s: number) => tier(s) === "C" && !objective[s] && g.players[s].power >= 1;
  if (done(g.winner)) {
    const others = g.players.filter((p) => p.seat !== g.winner && done(p.seat)).map((p) => who(p.seat));
    const why = `${name} finished the final objective with ${FINALS[fate[g.winner]!]}. That wins at once, whatever the Power.`;
    return [`${name} won as the ${FATE_NAMES[fate[g.winner]!]}`, others.length ? `${why} ${list(others)} finished one too, with no more Power.` : why];
  }
  const most = "Act III ended with nobody finishing a C Fate's final objective, so the most Power won.";
  return [result, tied ? `${most} An A Fate wins a tie over a B Fate, and a B Fate over a C Fate. Turn order breaks the rest.` : most];
}

/** `who`, for seats past the players' too. */
const anyone = (g: Game, who: (s: number) => string) => (s: number) => (s < g.players.length ? who(s) : g.ownerless(s) ? "the Vaults" : ["the Empire", "the Blight", "the Free States"][s - g.players.length]);

/** What the current decision is about, for its header. */
export const asks = (g: Game, who: (s: number) => string) => words(g, who)?.[0];

/** The building Ruthless hits to take `c` again. */
function hit(g: Game, seat: number, c: Extract<Choice, { kind: "tax" | "build" }>) {
  if (g.stack.at(-1)?.t !== "ruthless") return;
  const bs = g.buildings[c.system];
  return c.kind === "tax" ? bs[c.slot] : c.yard !== undefined ? bs[c.yard] : (bs.find((b) => b?.kind === "starport" && b.owner === seat) ?? bs.find((b) => b?.kind === "starport"));
}

/** A choice in a few words, as `seat` would say it, naming other seats by `who`. */
export function describe(g: Game, seat: number, c: Choice, who = (s: number) => `seat ${s + 1}`): string {
  const k = "rolled" in g ? (g as Campaign) : null;
  const at = (s: number) => place(s, g);
  const whom = anyone(g, who);
  switch (c.kind) {
    case "lead":
      return `Lead ${cardName(c.card)}${c.declare ? `, declaring ${c.declare}` : ""}`;
    case "play":
      return `${capitalize(c.mode)} with ${cardName(c.card)}`;
    case "pass":
      return "Pass";
    case "seize":
      return c.card ? `Seize the initiative ${c.reveal ? "by revealing" : "with"} ${cardName(c.card)}` : "Don't seize";
    case "mulligan":
      return c.redraw ? "Redraw my hand" : "Keep my hand";
    case "tax": {
      const owner = g.buildings[c.system][c.slot]?.owner;
      const r = c.as ?? g.planet(c.system);
      // a pip's tax ends the Prelude first, and what was spent in it goes back to the supply
      const empty = !!r && !g.supply[r] && !(g.stack.at(-1)?.t === "act" && g.turn?.prelude && g.turn.spent.includes(r));
      if (c.slot < 0 && c.system === VOID) return `Tax the Void for ${r}${empty ? " (supply empty)" : ""}`;
      if (c.slot < 0) return `Tax the Psionic Storm at ${at(c.system)}${empty ? " (supply empty)" : ""}`;
      const wrecks = hit(g, seat, c);
      const whose = owner === undefined ? "an empty slot" : g.ownerless(owner) ? "the Vault" : `${owner === seat ? "my" : "a Rival's"} city`;
      return `Tax ${whose} at ${at(c.system)}${c.loyal ? " like it's Loyal" : ""}${c.as ? ` for ${c.as}` : r ? "" : " for nothing"}${empty ? " (supply empty)" : ""}${wrecks ? `, ${wrecks.damaged ? "destroying" : "damaging"} it` : ""}`;
    }
    case "build": {
      const wrecks = hit(g, seat, c);
      return c.summon
        ? `Summon a ship at ${at(c.system)}`
        : `Build a ${c.cloud ? "cloud city" : c.piece} at ${at(c.system)}${c.cloud ? `, paying ${c.slot === undefined ? g.planet(c.system) : g.loot(seat, c.slot)}${c.slot === undefined ? "" : onCard(c.slot) || ` ${"⚷".repeat(RAID[c.slot])}`}` : ""}${c.flagship ? (c.judged ? " with the Judge's Flagship" : " with the Ship Crane") : ""}${c.piece === "ship" && !g.players[seat].ships ? " (supply empty)" : ""}${c.yard === undefined ? "" : ` with ${g.buildings[c.system][c.yard]?.owner === seat ? "my" : "a Rival's"} ${g.buildings[c.system][c.yard]?.damaged ? "damaged" : "fresh"} starport`}${wrecks ? `, ${wrecks.damaged ? "destroying" : "damaging"} the starport` : ""}`;
    }
    case "annex": {
      const b = g.buildings[c.system][c.slot]!;
      return `Annex ${g.ownerless(b.owner) ? "the Vault" : `${whom(b.owner)}'s ${b.kind}`} at ${at(c.system)}`;
    }
    case "guide":
      return c.owner === undefined
        ? `Guide ships between ${at(c.from)} and ${at(c.to)}`
        : `Guide ${ships({ fresh: c.fresh!, damaged: c.damaged! }) || "no ships"} of ${whom(c.owner)}${c.flagship ? ", the Flagship too," : ""} from ${at(c.from)} to ${at(c.to)}`;
    case "martyr":
      return c.owner === undefined ? `Destroy a ship of mine at ${at(c.system)}` : `Trade a ship of mine for a ${c.damaged ? "damaged" : "fresh"} ship of ${whom(c.owner)} at ${at(c.system)}`;
    case "mythic":
      return `Make the planet ${c.resource}${c.cartel ? " from the Cartel" : c.slot === undefined ? "" : ` ${"⚷".repeat(RAID[c.slot])}`}`;
    case "charm":
      return `Discard ${c.give}${onCard(c.slot)} to gain ${c.gain}`;
    case "repair":
      return `Repair ${REPAIRS[c.piece] ?? `a ${c.piece}`} at ${at(c.system)}`;
    case "move":
      return `Move ${ships(c)}${c.flagship ? " with my Flagship" : ""} from ${at(c.from)} to ${at(c.to)}${c.plain ? " without a Catapult" : ""}`;
    case "battle": {
      const fleets = [...(c.escort ? of(c.escort, "Imperial") : [c.imperial && "Imperial ships"]), c.judged && "the Judge's ships"].filter(Boolean).join(" and ");
      if (c.cadre) return `Strike ${whom(c.defender)} at ${at(c.system)} with the Cadre: ${c.skirmish} skirmish`;
      return `Battle ${whom(c.defender)} at ${at(c.system)}${fleets ? ` with ${fleets}` : ""}: ${[c.assault && `${c.assault} assault`, c.skirmish && `${c.skirmish} skirmish`, c.raid && `${c.raid} raid`].filter(Boolean).join(", ") || "no dice"}`;
    }
    case "influence":
      return `Influence ${courtTitle(g, g.court[c.card].card)}`;
    case "secure":
      return `${c.instead === undefined || c.card < 0 ? "Secure" : `Instead of ${inCourt(g, c.card)}, secure`} ${inCourt(g, c.instead ?? c.card)}`;
    case "spend": {
      const r = k && c.slot >= WELL ? k.loot(seat, c.slot) : g.players[seat].slots[c.slot];
      const from = c.slot < WELL ? slotKeys(g, seat, c.slot) : onCard(c.slot);
      if (c.empty) return `Spend ${r}${from} without an action`;
      return `Spend ${r}${from}${r !== c.as ? ` as ${c.as}` : ""} to ${c.card !== undefined ? `secure ${inCourt(g, c.card)}` : c.as === "weapon" ? "battle" : g.grants(c.as).join(" or ")}`;
    }
    case "done":
      return "End my turn";
    case "stop":
      return words(g, who)?.[1] ?? "Stop";
    case "titles": {
      const next = g.stack.at(-2)?.t === "event" ? "Event card" : "Council";
      return c.now ? `Flip the Outlaw titles, then resolve the ${next}` : `Resolve the ${next}, then flip the Outlaw titles`;
    }
    case "hit": {
      if (c.vault || (g.battle && g.stack.at(-1)?.t === "hits" && (g.stack.at(-1) as { on?: string }).on !== "attacker" && g.ownerless(g.battle.defender))) return `Hit a ${c.target.replace("city", "Vault")}`;
      const twins = g.battle && c.target.match(/city|starport/) ? g.stack.at(-1) && g.aims(g.battle.system, g.battle.defender).filter((x) => x.target === c.target) : undefined;
      if (twins && twins.length > 1) {
        const { system } = g.battle!;
        const slot = c.slot ?? g.buildings[system].findIndex((b) => b?.owner === g.battle!.defender && c.target === `${b.damaged ? "damaged " : ""}${b.kind}`);
        const mine = slot >= SLOTS[system] ? "the Cloud City" : `the ${c.target} ${g.turn?.taxed.includes(`${system}.${slot}`) ? "taxed" : "not taxed"} this turn`;
        return `Hit ${mine}${slot >= SLOTS[system] && c.target.startsWith("damaged") ? ", damaged" : ""}`;
      }
      const up = c.target.match(/^(judged )?flagship (\d)$/);
      return up ? `Hit the ${UPGRADES[+up[2]]} on ${up[1] ? "the Judge's" : "the"} Flagship` : TARGETS[c.target] ? `Hit a ${TARGETS[c.target]}` : `Hit a ${c.target} piece`;
    }
    case "steal":
      if (k && c.slot === ARSENAL) return `Steal a weapon from ${who(c.from)}'s Arsenal${keys(g, 2)}`;
      if (k && c.slot === SYMPATHY) return `Steal a psionic from ${who(c.from)}'s Council Sympathizer`;
      if (k && c.slot === WELL) return `Steal a psionic from ${who(c.from)}'s Well of Empathy${keys(g, 2)}`;
      if (k && c.slot >= CELLS) return `Steal ${k.loot(c.from, c.slot)} from ${who(c.from)}'s Captives`;
      if (k && c.slot >= LEAGUE) return `Steal ${k.league[c.slot - LEAGUE]} from ${who(c.from)}'s Merchant League`;
      if (k && c.slot >= TRUST) return `Steal ${k.trust[c.slot - TRUST]} from the Imperial Trust`;
      if (k && c.slot >= VAULT) return `Steal ${k.vault[c.slot - VAULT]} from ${who(c.from)}'s Green Vault`;
      if (k && c.slot >= HOARD) return `Steal ${k.hoard[c.slot - HOARD]} from ${who(c.from)}'s Hoard${keys(g, 2)}`;
      if (c.slot >= CRATES) return `Steal ${g.loot(c.from, c.slot)} from ${who(c.from)}'s Captives`;
      return `Steal ${g.players[c.from].slots[c.slot]} from ${who(c.from)}${keys(g, RAID[c.slot]) || copy(g, c.from, g.players[c.from].slots[c.slot]!, c.slot)}`;
    case "pilfer":
      return `Steal ${cardTitle(c.artifact)} from ${who(c.from)}${keys(g, keysOf(c.artifact))}`;
    case "creed":
      return `Flip the Doctrine to ${c.side}`;
    case "stoke":
      return `Place ${c.resource} Seizing`;
    case "keep":
      return `Keep ${c.resource}`;
    case "gather":
      return "Gather support: discard a random lore card for an action card";
    case "slip": {
      const t = g.stack.at(-1)!;
      return "to" in t ? `Give ${who(t.to as number)} my ${cardName(c.card)}` : `Take ${cardName(c.card)}`;
    }
    case "prophesy":
      return `Write down ${c.ambition}`;
    case "inquire":
      return `Ask ${who(c.of)} for ${c.suit === "zeal" ? "a Faithful card" : (c.suit ?? `a ${c.number}`)}`;
    case "repatriate":
      return `Return ${c.crate ? `${c.crate} in Captives` : c.piece === undefined ? `a Captive of ${who(c.owner)}` : trophy(g, c.piece, c.owner, who)}`;
    case "take":
      return `Take ${g.players[c.from].guild[c.card].name} from ${who(c.from)}${keys(g, g.players[c.from].guild[c.card].keys ?? 0)}`;
    case "discard":
      return `Discard ${c.resource}${g.stack.at(-1)?.t === "disarm" && c.slot! < CRATES ? ` ${"⚷".repeat(RAID[c.slot!])}` : from(g, seat, c.slot)}`;
    case "arrange":
      return `Arrange ${[4, 3, 2, 1]
        .map((k) => [k, c.slots.filter((r, i) => r && RAID[i] === k)] as const)
        .filter(([, rs]) => rs.length)
        .map(([k, rs]) => `${rs.join(", ")} ${"⚷".repeat(k)}`)
        .concat((c.golems ?? []).map((slot) => `a Golem ${"⚷".repeat(RAID[slot])}`))
        .join("; ")}`;
    case "ransack":
      return `${c.instead === undefined ? "Ransack" : `Instead of ${inCourt(g, c.card)}, ransack`} ${inCourt(g, c.instead ?? c.card)}`;
    case "shift":
      return `Shift from ${inCourt(g, c.from)} to ${inCourt(g, c.to)}`;
    case "trophies": {
      const { n } = g.stack.at(-1) as Extract<Task, { t: "trophies" }>;
      if (n === 1) return c.count ? "Take it as a Trophy" : "Take it as a Captive";
      return c.count ? `Take ${c.count} as ${c.count === 1 ? "a Trophy" : "Trophies"}` : "Take them all as Captives";
    }
    case "hear":
      return `Ask ${who(c.of)} first`;
    case "bribe":
      return `Give ${g.loot(seat, c.slot)} ${c.slot < CRATES ? "⚷".repeat(RAID[c.slot]) : "from my Captives"} to stay in the Court`;
    case "gate":
      return `Into ${at(c.system)}`;
    case "prelude": {
      if (c.card === "KA09" && !c.ambition) return "Use Herald's Trumpet to score";
      if (c.clear) return `Discard ${cardTitle(c.card)} to clear my Outrage`;
      if (c.ambition) return `Use ${cardTitle(c.card)} to declare ${c.ambition}`;
      if (c.card === "L24") return `Spend ${trophy(g, c.slot!, c.target!, whom)} to influence`;
      if (c.card === "L25") return `Spend ${captive(c.target!, c.slot === SHIP, whom)} to secure`;
      const by = (x: Game["played"][number]) => (x.up || x.seat === seat ? cardName(x.card) : `${who(x.seat)}'s face-down card`);
      const target = c.target === undefined ? null : LIAISONS.some((x) => x.id === c.card) ? `on ${courtTitle(g, c.target < 0 ? COUNCIL : g.court[c.target].card)}` : `by ${by(g.played[c.target])}`;
      const most = interest(g, seat, c.card);
      const count = most ? Math.min(c.count!, Math.max(1, most.got + most.stolen)) : c.count;
      const what = [
        c.system !== undefined && `at ${at(c.system)}`,
        most
          ? `to gain ${count} ${most.r}${most.stolen && count! > most.got ? ` (steal ${count! - most.got})` : ""}`
          : count !== undefined && (c.fuel === undefined ? `×${count}` : `for ${[c.count && `${c.count} material`, c.fuel && `${c.fuel} fuel`].filter(Boolean).join(" and ")}`),
        target,
      ]
        .filter(Boolean)
        .join(" ");
      const cost = LIGHTS.includes(c.card)
        ? `, discarding my ${cardName(g.players[seat].hand[c.slot!])}`
        : c.card === "BC24" && c.slot !== undefined
          ? `, discarding ${g.loot(seat, c.slot)}${onCard(c.slot)}${g.supply.relic || g.loot(seat, c.slot) === "relic" ? "" : `${c.slot < CRATES ? ` ${"⚷".repeat(RAID[c.slot])}` : ""} to gain nothing`}`
          : "";
      return c.empty ? `Discard ${named(g, c.card)} with no effect` : `Use ${named(g, c.card)}${what ? ` ${what}` : ""}${cost}`;
    }
    case "fetch":
      return `Take ${named(g, c.card)} from the Court ${g.courtDiscard.some((x) => x.id === c.card) ? "discard pile" : "deck"}`;
    case "use": {
      const card = courtName(c.card);
      switch (c.card) {
        case "KC01":
        case "KC06":
          return c.system === undefined ? `${c.card === "KC01" ? "Smuggle: gain 1 material" : "Siphon: gain 1 fuel"}` : `Recruit a damaged ship at ${at(c.system)}`;
        case "KC09":
          return c.system === undefined ? `Discard ${card} to muster at my starports` : `Place ${ships({ fresh: c.fresh!, damaged: c.damaged! })} from ${at(c.system)} at ${at(c.to!)}`;
        case "KC11":
          return c.target === undefined ? "Hijack: gain 1 weapon" : `Hijack: steal 1 weapon from ${who(c.target)}${copy(g, c.target, "weapon", c.slot)}`;
        case "KC12":
          return `Return Rival agents from ${courtTitle(g, g.court[c.target!].card)}`;
        case "SP07":
          return c.target === undefined ? `Bury ${named(g, c.card)}` : `Whisper: capture an agent of ${who(c.target)}`;
        case "SP08":
          return `Secure the bottom Guild card with ${named(g, c.card)}`;
        case "KC16":
          return `Whisper: capture an agent of ${who(c.target!)}`;
        case "KC18":
          return `Replace ${who(g.buildings[c.system!][c.slot!]!.owner)}'s city with mine at ${at(c.system!)}`;
        case "KC20":
          return `Discard ${card} to score ${c.ambition}`;
        case "KC02":
        case "KC07":
          return `Discard ${card} to clear Rivals' ${c.card === "KC02" ? "material" : "fuel"}`;
        case "KC04":
          return `Discard ${card} to repair my ships`;
        case "KC13":
        case "KC14":
          return `Discard ${card} for every pip`;
        case "KC15":
          return "Damage the city to tax it again";
        case "KC17":
        case "KC25":
          return `Gain 1 ${c.card === "KC17" ? "psionic" : "relic"} with ${card}`;
        case "KC19":
          return `Discard ${card} to provoke no Outrage`;
        case "KC21":
          return `Secure ${c.instead === undefined ? "the bottom Guild card" : inCourt(g, c.instead)} with ${card}`;
        case "KC22":
          return `Discard ${card} to score second place too`;
        case "KC23":
          return `Place ${card} by my card, so nobody can Surpass`;
        case "KA01":
          return `Add to Jade Box: ${c.resource}`;
        case "KA02":
          return "Discard Hegemon's Scepter to clear my Outrage and influence";
        case "KA03":
          return "Discard Void Key to damage every ship";
        case "KA04":
          if (!c.scrap) return "Tuck the Court deck's bottom Guild card under The Monolith";
          return g.artifact("KA04")!.tucked.length ? "Scrap The Monolith to take its tucked Guild cards" : "Scrap The Monolith, with nothing under it";
        case "KA05":
        case "KA06":
          return `Discard ${cardTitle(c.card)} to gain or steal up to ${g.chapter} ${c.card === "KA05" ? "relic" : "psionic"}`;
        case "KA07":
          return "Declare with the Crown's marker";
        case "KA08":
          return "Place the marker on Emperor's Writ";
        case "KA10":
          return g.artifact("KA10")!.shown ? `Add ${g.chapter} to it` : `Reveal it to add ${g.chapter}`;
        case "KA11":
          return `Discard Glass Diadem to return pieces from ${who(c.target!)}`;
        case "FL14":
          return `Put in my Captives: ${[c.count && `${c.count} material`, c.fuel && `${c.fuel} fuel`].filter(Boolean).join(" and ")}${costs(c.slots)}`;
        case "LEAD26": {
          const { name, suit } = g.players[seat].guild[c.target!];
          return `Discard ${name} to gain 3 ${suit}`;
        }
        case "KC24":
          return `Discard ${card} to gain resources and declare`;
        case "LEAD16":
          return "Repair first";
        case "KC28":
          return "Tax all my cities";
        default:
          return `Use ${named(g, c.card)}`;
      }
    }
    case "captive":
      return `Return ${c.crate ? `a Captive ${c.crate}` : captive(c.owner, !!c.ship, who)}${c.resource ? ` for ${c.resource}` : ""}`;
    case "abduct":
      return `Capture agents from ${courtTitle(g, g.court[c.card].card)}`;
    case "trade":
      return `Trade ${c.give}${onCard(c.pay)} at ${at(c.system)}${c.from === undefined ? "" : ` for the ${c.as ?? g.planet(c.system)}${onCard(c.from)}`}`;
    case "reroll":
      if (["unearthed", "seed", "anger"].includes(g.stack.at(-1)?.t ?? "")) return "Reroll the die";
      return c.hits || c.blanks ? `Reroll ${c.hits} hits and ${c.blanks} blanks` : "Don't reroll";
    case "unearth":
      return `Unearth ${g.feature!.row!.length ? "an artifact" : "nothing"} at ${at(c.system)}`;
    case "manufacture":
      return "Manufacture: gain 1 material";
    case "synthesize":
      return "Synthesize: gain 1 fuel";
    case "pressgang":
      return "Pressgang: return Captives for resources";
    case "execute":
      return "Execute: Captives to Trophies";
    case "declare":
      return `Declare ${c.ambition}`;
    case "look":
      return `Look at ${who(c.of)}'s hand`;
    case "swap":
      return `Swap ${cardName(c.give)} for ${who(c.seat)}'s ${cardName(c.take)}`;
    case "toss":
      return `Discard ${cardName(c.card)}`;
    case "cluster":
      return `Cluster ${c.cluster + 1}`;
    case "land":
      return `Place a ship at ${at(c.system)}`;
    case "outrage":
      return g.stack.at(-1)?.t === "seize" ? `Seize by provoking ${c.resource} Outrage` : `${c.resource} Outrage`;
    case "liberate": {
      const owner = g.buildings[c.system][c.slot]?.owner ?? seat;
      const t = g.stack.at(-1)!;
      return `${t.t === "song" && !(g as Partial<Campaign>).kit ? "Return" : "Free"} ${owner === seat ? "my" : owner < g.n ? `${who(owner)}'s` : "a Free"} city at ${at(c.system)}`;
    }
    case "initiative":
      return "Take the initiative";
    case "draft":
      return `Take ${cardTitle(c.card)}`;
    case "first":
      return `${c.action === "move" ? "Move" : "Influence"} first`;
    case "gain":
      if (g.stack.at(-1)?.t === "unmonopoly") return `The ${c.resource} Monopoly`;
      return `Gain ${c.resource}`;
    case "give":
      return `Give ${g.players[seat].guild[c.card].name} to ${who(c.to)}`;
    case "nurture":
      return `Nurture my city at ${at(c.system)}${c.as ? ` for ${c.as}` : ""}`;
    case "prune":
      return `Prune my ${g.buildings[c.system][c.slot]?.kind} at ${at(c.system)}`;
    case "rifles":
      return `Fire rifles from ${at(c.system)} at ${whom(c.defender)} in ${at(c.target)}${c.dice ? ` with ${c.dice} ${c.dice === 1 ? "die" : "dice"}` : ""}`;
    case "torpedo": {
      const faces = c.raid ? ["intercept key key", "self key", "self building", "", "building key", "intercept"] : ["intercept hit", "self hit hit", "self hit", "", "hit hit", "blank"];
      const rerolls = c.dice.flatMap((k, f) => (k ? [`${k} ${faces[f]}`] : []));
      return rerolls.length ? `Reroll ${rerolls.join(", ")}` : "Don't reroll";
    }
    case "recast":
      return `Reroll with ${courtName(c.card) ?? CAMPAIGN_CARDS.get(c.card)?.name ?? cardTitle(c.card)}`;
    default:
      return k ? campaign(k, seat, c, whom, at) : (c as Choice).kind;
  }
}

export const FATE_NAMES: Record<string, string> = Object.fromEntries(ALL_FATES.map((f) => [f.id, f.name]));
const ordinal = (k: number) => `cluster ${k + 1}`;

/** A Golem by its kind, or by where it is while its kind is hidden. */
function golem(g: Campaign, k: number, at: (s: number) => string): string {
  const x = g.golems[k];
  return hidden(x) ? `the sleeping Golem at ${at(x.system!)}` : `the ${GOLEMS[x.kind]} Golem`;
}

/** Campaign Kit One: everything a forced Cede System or Delegate Authority replaces, and what it leaves. */
function forced(g: Campaign, from: number, d: Deal, at: (s: number) => string): string | undefined {
  if (d.a === "delegate" && d.forced) {
    const left = g.court[d.card].agents[from] - d.forced;
    return `all their agents on ${courtTitle(g, g.court[d.card].card)}${left ? ` except ${left}` : ""}`;
  }
  if (d.a !== "cede" || !d.forced) return;
  const there: Target[] = [
    ...Array<Target>(g.loose(d.system, from)).fill("fresh"),
    ...Array<Target>(g.damaged[d.system][from]).fill("damaged"),
    ...g.buildings[d.system].flatMap((b): Target[] => (b?.owner === from ? [b.damaged ? `damaged ${b.kind}` : b.kind] : [])),
  ];
  for (const x of d.forced) there.splice(there.indexOf(x), 1);
  const left = [...Map.groupBy(there, (x) => x)].map(([x, k]) => (k.length > 1 ? `${k.length} ${`${CEDED[x] ?? x}s`.replace("citys", "cities")}` : `a ${CEDED[x] ?? x}`));
  return `all their pieces at ${at(d.system)}${left.length ? ` except ${list(left)}` : ""}`;
}

const CEDED: Partial<Record<Target, string>> = { fresh: "ship", damaged: "damaged ship" };

/** What `from` does for `to` in a Summit deal. */
function deal(g: Campaign, from: number, d: Deal, who: (s: number) => string, at: (s: number) => string): string {
  switch (d.a) {
    case "cede":
      return `a ${CEDED[d.piece] ?? d.piece} at ${at(d.system)}`;
    case "delegate":
      return `an agent on ${courtTitle(g, g.court[d.card].card)}`;
    case "favor":
      return "a Favor";
    case "captive":
      return captive(d.of, !!d.ship, who);
    case "trophy":
      return trophy(g, d.k, d.of, who);
    case "owed":
      return `a Favor of ${who(d.of)}`;
    case "resource":
      return `${g.loot(from, d.slot) ?? "a resource"}${onCard(d.slot)}${copy(g, from, g.loot(from, d.slot)!, d.slot)}`;
    case "league":
      return `${g.league[d.k]} from the League`;
    case "invite":
      return "an invitation into the Empire";
    case "petition":
      return "consent to Petition Council";
    case "ball":
      return "consent to swap a card in the Grand Ball";
    case "partner":
      return "the Future Partner token";
    case "shape":
      return `consent to ${d.policy === g.govern[0] ? `keep the policy at ${d.policy}` : `change the policy to ${d.policy}`}`;
    case "audit":
      return `consent to steal ${d.resource} from the Imperial Trust`;
    case "pardon":
      return "consent to become an Imperial Regent again";
    case "honor":
      return "consent to become a Senior Regent";
    case "lore":
      return named(g, d.id);
    case "golem":
      return golem(g, d.golem, at);
    case "guild":
      return g.players[from].guild[d.card].name;
    case "forgive":
      return `forgiveness of ${d.r} Outrage`;
    case "share":
      return `a share in the rumor at ${at(g.rumors[d.token].system)}`;
    case "peace":
      return `peace in ${ordinal(d.cluster)}`;
  }
}

/** One side of a Summit proposal, with how many of each thing it has more than one of. */
function deals(g: Campaign, from: number, side: Deal[], who: (s: number) => string, at: (s: number) => string): string {
  const counts = Map.groupBy(
    side.map((d) => deal(g, from, d, who, at)),
    (x) => x,
  );
  return list([...counts].map(([x, all]) => (all.length > 1 ? `${x} ×${all.length}` : x))) || "nothing";
}

/** The campaign's own choices. */
function campaign(g: Campaign, seat: number, c: Choice, who: (s: number) => string, at: (s: number) => string): string {
  const t = g.stack.at(-1) as { seat?: number; to?: number; from?: number; also?: Also; resource?: Resource } | undefined;
  const guild = (card: number) => g.players[seat].guild[card].name;
  const court = (card: number) => courtTitle(g, g.court[card].card);
  const slot = (s: number, armor: boolean) => `${UPGRADES[s]}${armor ? " Armor" : ""}`;
  switch (c.kind) {
    case "fate":
      return `${g.fate[seat] === c.fate ? "Keep" : "Take"} the ${FATE_NAMES[c.fate] ?? c.fate}`;
    case "settle":
      return `Place a ${c.piece} at ${at(c.system)}`;
    case "event":
      return `Play an event card${g.events || g.tucked !== null ? ", for no actions" : ""}`;
    case "summit":
      return "Call a Summit";
    case "resolve":
      if (c.what === "secured") return `Resolve ${cardTitle(c.card)}'${cardTitle(c.card).endsWith("s") ? "" : "s"} When Secured first`;
      return `Resolve the ${c.what === "crises" ? "Crises" : "Edicts"}`;
    case "loot":
      return `Steal ${c.resource} from the Imperial Trust`;
    case "petition":
      return "Petition the Imperial Council";
    case "leave":
      return g.stack.at(-1)?.t === "rebel" ? "Place an Outlaw title on my played card" : "Leave the Empire";
    case "revive":
      return "Revive the Empire as its Regent";
    case "force": {
      const k = g.price(c.from, c.deal);
      const all = forced(g, c.from, c.deal, at);
      const spies = c.spies?.map((i) => g.players[c.from].guild[i].name) ?? [];
      const favors = k - spies.length;
      const cost = [favors > 0 && `${favors} Favor${favors === 1 ? "" : "s"}`, spies.length && `the ${spies.length === 1 ? "Spy" : "Spies"} on ${list(spies)}`].filter(Boolean).join(" and ");
      if (c.deal.a === "forgive") return `Return ${cost} to force ${who(c.from)} to forgive my ${c.deal.r} Outrage`;
      return `Return ${cost} to force ${who(c.from)} to give ${all ?? deal(g, c.from, c.deal, who, at)}`;
    }
    case "offer":
      return `Propose to ${who(c.to)}, giving ${c.deal ? deal(g, seat, c.deal, who, at) : "nothing"}`;
    case "ask":
      return `Ask for ${c.deal ? deal(g, t?.to ?? seat, c.deal, who, at) : t?.also?.get.length ? "nothing more" : "nothing"} in return`;
    case "add":
      return `First, also ${c.give ? "give" : "ask for"} ${deal(g, c.give ? seat : (t?.to ?? seat), c.deal, who, at)}`;
    case "answer": {
      const a = g.stack.at(-1) as { t: string; from: number; to?: number; give: Deal | null; get: Deal | null; also?: Also };
      const all = sides(a);
      const give = deals(g, a.from, all.give, who, at);
      const get = deals(g, a.to ?? seat, all.get, who, at);
      return `${c.accept ? "Accept" : "Refuse"}: ${who(a.from)} gives ${give}${a.t === "consent" ? ` to ${who(a.to!)}` : ""} and gets ${get}`;
    }
    case "enforce":
      return "Enforce the policy";
    case "policy":
      return `Set the policy to ${c.policy}`;
    case "demand":
      return `${t?.from !== undefined && t.from !== seat ? `Take ${who(t.from)}'s` : "Pay"} ${c.resource}${onCard(c.slot).replace("on", "from")}${t?.from === undefined ? "" : copy(g, t.from, c.resource, c.slot)}`;
    case "claim":
      if (c.crate) return `Keep the ${c.crate} in your Captives`;
      return `Claim ${c.what === "captive" ? captive(c.of, c.k === SHIP, who) : trophy(g, c.k, c.of, who)}`;
    case "exile":
      if (g.kit && !g.probate[t?.from ?? seat]) return `Flip ${who(t?.from ?? seat)}'s title to Regent Probate`;
      return `Outlaw ${who(t?.from ?? seat)}`;
    case "requisition":
      return `${g.stack.at(-1)?.t === "garrison" ? "Place a fresh" : "Requisition an"} Imperial ship at ${at(c.system)}`;
    case "plunder":
      return `Plunder ${c.resource ?? (g.battle ? g.planet(g.battle.system) : null) ?? "the planet"}`;
    case "place":
      if (g.stack.at(-1)?.t === "poach") return `Take their agent from ${court(c.card)}`;
      return `Place an agent on ${court(c.card)}`;
    case "drop":
      return `${g.stack.at(-1)?.t === "rogue" ? "Bury" : "Discard"} ${guild(c.card)}`;
    case "purge":
      return `Purge the Blight from ${ordinal(c.cluster)}`;
    case "parade":
      if (g.stack.at(-1)?.t === "dividends") return `Place a ship at ${at(c.system)}`;
      if (g.stack.at(-1)?.t === "looms") return `Place ships at ${at(c.system)}`;
      return `Parade ships to ${at(c.system)}`;
    case "export":
      return `Export ${c.slots.map((i) => g.players[seat].slots[i]).join(", ")}`;
    case "spy":
    case "hand":
      return `Give ${cardName(c.card)} to ${who(c.kind === "spy" ? c.to : (t?.to ?? seat))}`;
    case "teach":
      return `Spread the Faith to ${court(c.card)}`;
    case "awaken":
      return "Awaken my Golems";
    case "golem":
      return `Use ${golem(g, c.golem, at)}`;
    case "smite":
      return `Destroy the damaged ships at ${at(c.system)}`;
    case "lodge":
      return `Put the Golem on ${c.to === seat ? "my" : `${who(c.to)}'s`} board${c.slot !== undefined ? ` ${"⚷".repeat(RAID[c.slot])}` : ""}`;
    case "shed":
      return `Discard ${golem(g, c.golem, at)}`;
    case "bargain":
      return `Bargain with ${who(c.rival)} for ${court(c.card)}`;
    case "snatch":
      return `Take ${golem(g, c.golem, at)}${keys(g, g.ransom(c.golem))}`;
    case "hush":
      if (g.kit) return "Roll the event die";
      return `End my turn and roll the event die${c.golems?.length ? `, taking ${list(c.golems.map((x) => golem(g, x, at)))}` : ""}`;
    case "recover":
      return `Recover a Guild card under ${c.card < 0 ? courtTitle(g, COUNCIL) : court(c.card)}`;
    case "fief":
      return `Claim a Fief over ${court(c.card)}${c.system !== undefined ? ` with a Seat at ${at(c.system)}` : ""}`;
    case "reprisal":
      return `Reprisal in ${ordinal(c.cluster)}${c.imperial ? " with Imperial ships" : ""}`;
    case "insiders":
      return "Use Council Insiders";
    case "revolt":
      return `Incite revolt at ${at(c.system)}`;
    case "withdraw":
      return `Return ${guild(c.card)}`;
    case "defect":
      return `Replace a ${c.damaged ? "damaged" : "fresh"} Imperial ship at ${at(c.system)}`;
    case "apostasy":
      return `Remove the ${c.ambition} ideal`;
    case "pilgrimage":
      return `Go on pilgrimage with a ${c.suit} card`;
    case "scrapShip":
      return c.system < 0 ? "Scrap a ship from your supply" : `Scrap a ${c.damaged === undefined ? "" : c.damaged ? "damaged " : "fresh "}ship at ${at(c.system)}`;
    case "seek":
      return `Scrap a ship of ${who(c.owner)}'s at the Portal`;
    case "pilgrim":
      return `Move a Pilgrim from ${at(g.pilgrims[c.token])} to ${at(c.to)}`;
    case "deliver":
      return "Deliver Pilgrims through the Portal";
    case "rumor":
      return `Investigate the rumor at ${at(g.rumors[c.token].system)}`;
    case "anger":
      return "Anger the Blight";
    case "assemble":
      return "Assemble: gain 1 weapon";
    case "levy":
      return `Levy a ship from ${who(c.vassal)}`;
    case "feast":
      return `Hold a Feast Day in ${ordinal(c.cluster)}`;
    case "agenda":
      return `Declare ${c.ambition} for ${g.markers[c.marker].first}/${g.markers[c.marker].second}`;
    case "anoint":
      if (g.stack.at(-1)?.t === "poach") return "Take their agent from their supply";
      if (["tiebreak", "arms", "leaving", "short"].includes(g.stack.at(-1)?.t ?? "")) return who(c.seat);
      if (g.stack.at(-1)?.t === "forfeit") return `Return a Favor of ${who(c.seat)}`;
      return `Name ${who(c.seat)} the Judge's Chosen`;
    case "stash":
      return `Take ${c.r} from the Hoard`;
    case "outfit":
      return `Place a ${c.piece} as ${slot(c.slot, c.armor)}`;
    case "colors":
      return `Take the Banner at ${at(c.system)} as a Trophy`;
    case "freeze":
      return "Freeze it among my Captives";
    case "break": {
      const { system } = g.stack.at(-1) as { system: number };
      const b = c.slot === null ? null : g.buildings[system][c.slot];
      if (!b) return "Break nothing";
      return `Break ${b.owner === seat ? "my" : b.owner === g.F ? "the Free" : `${who(b.owner)}'s`} ${b.kind}`;
    }
    case "precede":
      return c.cartel ? "The Relic Cartel first" : "The Redeemer's Relics first";
    case "relics":
      if (c.from && c.k)
        return `Return ${list(c.from.flatMap((k, i) => (k ? [`${k} relic${k > 1 ? "s" : ""} from ${["the Imperial Trust", "Merchant League", "the Pirate Hoard", "my Relic card", "my board"][i]}`] : [])))}${costs(c.slots)}`;
      return c.k ? `Return ${c.k} relic${c.k > 1 ? "s" : ""}${costs(c.slots)}` : "Keep my relics";
    case "guess":
      return `Guess the Haven is at ${at(c.system)}`;
    case "alt": {
      const t = g.stack.at(-1) as { marker: number; plot?: string };
      const eden = (t.plot ?? g.markers[t.marker].box) === "tycoon";
      const count = (s: number) => (eden ? g.edenguard(s) : g.blightkin(s));
      const seats = g.players.map((p) => p.seat).sort((a, b) => count(b) - count(a));
      return `Declare ${eden ? "Edenguard" : "Blightkin"} instead (${seats.map((s) => `${who(s)} ${count(s)}`).join(", ")})`;
    }
    case "seed":
      return "Seed the Blight";
    case "seeded":
      return `Seed the Blight at ${at(c.system)}${c.agents ? `, returning ${c.agents} agents` : ""}`;
    case "recall":
      return `Return your agent from ${court(c.card)}`;
    case "passage":
      return `Open the Twisted Passage at ${at(c.system)}`;
    case "bunker":
      return `Build a Bunker at ${at(c.system)}${c.rival !== null ? `, capturing an agent of ${who(c.rival)}` : ""}`;
    case "release":
      return `Release my Captives at ${at(c.system)}`;
    case "ransom":
      return c.yield ? "Yield to the ransom" : "Refuse the ransom and take Outrage";
    case "plot":
      return `Plot in ${who(c.of)}'s color`;
    case "foil":
      return `Guess Conspiracy ${c.plot + 1} is ${who(c.of)}'s`;
    case "balk":
      return `Balk at peace in ${ordinal(c.cluster)}`;
    case "angered":
      return `Unleash the Blight on ${ordinal(c.cluster)}`;
    case "harvest":
      return `Harvest Blight at ${at(c.system)} for ${c.as}`;
    case "manipulate":
      if (c.take === undefined || c.give === undefined) return `Look at ${who(c.rival)}'s hand and swap a card`;
      if (c.give === g.players[seat].hand.length) return "Give back the card I take";
      return `Take ${cardName(g.players[c.rival].hand[c.take])} from ${who(c.rival)} for my ${cardName(g.players[seat].hand[c.give]).replace(/^(an|the) /, "")}`;
    case "clash":
      return `Clash at ${court(c.card)}`;
    case "infiltrate":
      return `${c.slot === undefined ? "Place" : `Spend ${g.loot(seat, c.slot)}${onCard(c.slot) || slotKeys(g, seat, c.slot)} to place`} a Spy on ${who(c.from)}'s ${g.players[c.from].guild[c.card].name}`;
    case "expose":
      return `Expose ${who(c.of)}'s Spies`;
    case "jam":
      return "Bar the Imperial Council and event cards this round, then resolve a Crisis";
    case "dance":
      return `Pass the initiative to ${who(c.to)}`;
    case "waltz":
      return `Swap ${cardName(c.give)} for ${cardName(c.take)}`;
    case "beckon":
      return c.card.event ? "Name an Event card" : `Name ${c.card.suit} ${c.card.number} ${"✦".repeat(c.card.pips)}`;
    case "barter":
      return `Swap ${c.give}${onCard(c.slot)} for ${c.take}${onCard(c.at)} with ${who(c.from)}`;
    case "couple":
      return `Take ${who(c.current)} as Current Partner, and ${who(c.future)} as Future Partner`;
    case "endorse":
      return `Give First Regent and the initiative to ${who(c.to)}`;
    case "rebuke":
      return c.to === seat ? "Gain a Psionic" : `Give a Psionic to ${who(c.to)}`;
    case "tribute":
      return `Take a Favor from ${who(c.from)}`;
    case "regime":
      return `Place ${kitCard(REGIMES[c.policy])!.name}`;
    case "shape":
      return c.policy === g.govern[0] ? `Keep the policy at ${c.policy}` : `Change the policy to ${c.policy}`;
    case "rally":
      return `Rally: place a damaged Cadre at ${at(c.system)}`;
    case "rise":
      return `Attach ${CAMPAIGN_CARDS.get(g.stack.at(-1)!.t === "congress" ? "RA20" : "RA05")!.name} to the Imperial Council`;
    case "mutiny":
      return "Damage every Imperial ship at a Free piece";
    case "reserve":
      return `Shuffle in ${CAMPAIGN_CARDS.get(c.card)!.name}`;
    case "tap":
      return `Gain it from ${c.discontent ? "Growing Discontent" : "the supply"}`;
    case "pledge":
      return `Place ${g.loot(seat, c.slot)}${from(g, seat, c.slot)}`;
    case "unpledge":
      return `Return ${c.resource}`;
    case "foremost":
      return c.first === "stoke" ? "Stoke Discontent first" : "Growing Discontent first";
    case "canvass":
      return c.box === null ? `Gain ${c.resource}` : `Place ${c.resource} on ${c.box}`;
    case "pardon":
      return "Flip my Regent Probate title to Imperial Regent";
    case "honor":
      return "Replace my Imperial Regent title with Senior Regent";
    case "present":
      return `Pass ${cardName(c.card)}`;
    case "ready":
      return "Let the Machine act, then use my pips";
    case "expand":
      return `Expand the Machine Mind with ${cardName(c.card)}`;
    case "fee":
      return `Spend ${c.what === "resource" ? `${g.loot(seat, c.k)}${from(g, seat, c.k)}` : c.what === "captive" ? captive(c.owner, c.k === SHIP, who) : trophy(g, c.k, c.owner, who)}`;
    case "forge":
      return `Draw ${cardName(c.card)}`;
    case "entrust":
      return `Give ${c.to === seat ? "myself" : who(c.to)} ${CAMPAIGN_CARDS.get(c.card)!.name}`;
    case "proclaim":
      return `Proclaim ${kitCard(c.edict)!.name}`;
    case "heed":
      return c.card === "HE10" ? "Influence every card in the Court" : "Build a ship at each of my starports";
    case "heist":
      return c.first ? `Steal ${who(c.from)}'s Sworn Guardians first` : `Steal ${who(c.from)}'s Sworn Guardians last`;
    case "ambush":
      return "Clash first";
    case "mug":
      return `Take an agent of ${who(c.of)}`;
    case "surrender":
      return `${who(c.to)} takes an agent`;
    case "pacify":
      return "Pacify the damaged ships where I rule";
    case "worship":
      return `Give up my city at ${at(c.system)}`;
    case "idol":
      return `Wake ${golem(g, c.golem, at)}`;
    case "feed":
      return c.lore ? `Scrap ${cardTitle(c.lore)} for a grand ambition` : `Scrap ${golem(g, c.golem!, at)} for a grand ambition`;
    case "sate":
      return `Scrap ${guild(c.card)}`;
    case "sponsor":
      return `Sponsor ${c.ambition}`;
    case "endow":
      return `Endow ${c.resource}${from(g, seat, c.slot)}`;
    case "stipend":
      return `Take ${c.resource} from the Imperial Trust`;
    case "grant":
      return `Grant ${c.resource}`;
    case "foundry":
      return `Trade a ${c.piece} ship at ${at(c.system)} for an Imperial ship`;
    case "flagship":
      return `Place my Flagship at ${at(c.system)}`;
    case "upgrade":
      return `Build a ${c.piece} as ${slot(c.slot, c.armor)}`;
    case "dismantle":
      return `Give up my city on ${slot(c.slot, c.armor)}`;
    case "refit":
      return `Repair ${slot(c.slot, c.armor)}${c.owner === undefined ? "" : ` on ${who(c.owner)}'s Flagship`}`;
    case "salve":
      return `Repair ${who(c.owner)}'s ship at ${at(c.system)}`;
    case "slipstream":
      return `Slipstream ${c.flagship && c.by === undefined ? "my Flagship" : ships(c)} to ${at(c.to)}${c.by === undefined ? "" : ` with ${who(c.by)}'s Drive`}`;
    case "collect":
      return c.board ? `Take it from their board${t?.from === undefined ? "" : copy(g, t.from, t.resource!, c.slot)}` : "Take it from the supply";
    case "calm":
      return `Calm ${c.resource} Outrage`;
    case "enlist":
      return g.stack.at(-1)?.t === "throne" ? "Take the First Regent title" : "Join the Empire";
    case "compel":
      return `Spend ${c.spies ? `the Spy on ${g.players[c.holder].guild[c.spies[0]].name}` : "a Favor"} to compel ${who(c.holder)}`;
    case "broker":
      return `Broker peace in ${ordinal(c.cluster)}${c.favors.length ? `, returning ${list(c.favors.map((o, k) => ((c.spies?.[k] ?? -1) >= 0 ? `the Spy on ${g.players[o].guild[c.spies![k]].name}` : `a Favor of ${who(o)}`)))}` : ""}`;
    case "absolve":
      return `Give ${who(c.from)} psionic${from(g, seat, c.slot)} to forgive my ${c.r} Outrage`;
    case "shelve":
      return "Put a lore card under it";
    case "shelf":
      return `Put it under ${court(c.card)}`;
    case "inter":
      return c.bury ? "Bury Imperial Defectors" : "Discard Imperial Defectors";
    case "search":
      return `Take ${courtTitle(g, (c.discard ? g.courtDiscard : g.courtDeck)[c.card])} from the Court ${c.discard ? "discard" : "deck"}`;
    case "gift":
      return `Pass ${guild(c.card)}`;
    case "summon":
      return `Demand ${g.players[c.from].guild[c.card].name} from ${who(c.from)}`;
    case "comply":
      return c.give ? "Give the card" : "Give a Favor";
    case "boon": {
      const { from } = g.stack.at(-1) as { from: number };
      return c.of === from ? `${from === seat ? "My" : "Their"} own agent` : `An agent of ${who(c.of)}'s`;
    }
    case "omen":
      return `Reroll ${c.event && c.number ? "both dice" : c.event ? "the event die" : "the number die"}`;
    case "doctrine":
      return `Switch the doctrine to ${g.doctrine === "zeal" ? "wisdom" : "zeal"}`;
    case "raise":
      return `Raise a Free ${c.piece} at ${at(c.system)}`;
    case "commonwealth":
      return "Add the Commonwealth Ambition marker";
    case "armistice":
      return `Sign the Armistice on ${court(c.card)}`;
    case "scatter":
      return `Scatter the agents on ${court(c.card)}`;
    case "tag":
      return c.k ? `Bring ${c.k} Witness${c.k > 1 ? "es" : ""} along` : "Leave the Witnesses";
    case "laugh":
      return c.says[0] && c.says[1]
        ? "Declare that no Rival pieces and a Loyal piece are in the Haven’s system"
        : c.says[0]
          ? "Declare that no Rival pieces are in the Haven’s system"
          : c.says[1]
            ? "Declare that a Loyal piece is in the Haven’s system"
            : "Declare nothing";
    case "haven":
      return `Hide the Pirate Haven at ${at(c.system)}`;
    case "spread":
      return `Place a ${c.says === "false" ? "False" : "True"} Rumor at ${at(c.system)}`;
    case "portal":
      return `Hide the Portal at ${at(c.system)}`;
    case "eat":
      return c.crate ? `Scrap the ${c.crate} in ${who(c.of)}'s Captives` : `Scrap ${who(c.of)}'s Captive`;
    case "stow": {
      const t = g.stack.at(-1) as { r?: string; to?: string; trust?: true };
      return c.card ? `Place the ${t.r} on the ${t.to === "hoard" ? "Pirate Hoard" : t.to === "well" ? "Well of Empathy" : "Arsenal Keepers"}` : `Keep the ${t.r} in ${t.trust ? "the Imperial Trust" : "my slots"}`;
    }
    case "extort": {
      const { r: owed, paid } = g.stack.at(-1) as { r?: string; paid?: true };
      const r = c.slot >= 0 ? g.loot(seat, c.slot) : owed;
      const verb = paid ? "Spend" : "Discard";
      return c.slot === undefined || c.slot < WELL
        ? `${verb} the ${r} in my slots${c.slot >= 0 ? slotKeys(g, seat, c.slot) : ""}`
        : `${verb} ${[WELL, SYMPATHY, ARSENAL].includes(c.slot) ? "a" : "the"} ${r}${onCard(c.slot)}`;
    }
    case "unclue":
      return `Take the Clue at ${at(g.clues[c.clue].system)} off the map`;
    case "clue": {
      const r = g.loot(seat, c.slot)!;
      const as = (g as Campaign).clued(seat, r);
      return `Uncover a clue with ${r}${from(g, seat, c.slot)}${as === r ? "" : ` as ${as}`}`;
    }
    case "banner":
      return "Plant a Banner";
    case "spirits":
      return `Call Spirits at ${at(c.system)}`;
    case "bodies":
      return `Call Bodies at ${at(c.system)}`;
    case "witness":
      return `Move ${c.k === 1 ? "a Witness" : `${c.k} Witnesses`} from ${at(c.from)} to ${at(c.to)}`;
    case "drift":
      return `Drift ${of([c.fresh, c.damaged], "Blight").filter(Boolean).join(", ")} from ${at(c.from)} to ${at(c.to)}`;
    case "society":
      return `Spend ${g.loot(seat, c.slot)}${from(g, seat, c.slot)} to spare my ships`;
    case "dread":
      return `Provoke ${c.resource} Outrage for 2 ships at ${at(c.system)}`;
    case "scheme":
      return `Refill the Court with ${guild(c.card)} to place a Conspiracy on ${c.box}`;
    case "sow":
      return `Sow ${c.resource} Outrage on ${who(c.rival)}`;
    case "court":
      return `Place my Court token for ${ordinal(c.fief)}`;
    case "uproot":
      return "Resettle my Flagship";
    case "homestead":
      return `Settle at ${at(c.system)}`;
    case "bestow":
    case "fairness": {
      const holder = c.kind === "bestow" ? seat : c.from;
      const what = c.what === "resource" ? `${g.loot(holder, c.k)}${from(g, holder, c.k)}` : c.what === "captive" ? captive(c.owner, c.k === SHIP, who) : trophy(g, c.k, c.owner, who);
      return c.kind === "bestow" ? `Give ${what} to ${who(c.to)}` : `Take ${what} from ${who(c.from)}${keys(g, 1)}`;
    }
    case "flip":
      return `Flip the Witness at ${at(c.system)}`;
    case "spawn":
      return `Spawn the Blight at ${at(c.system)}`;
    case "station":
    case "fawn":
      return `Place a ship at ${at(c.system)}`;
    case "fragment":
      return `Repair the Hammer fragment at ${at(c.system)}`;
    case "prepare":
      return `Prepare the Planet Hammer at ${at(c.system)}`;
    case "breakWorld":
      return "Break the world";
    case "resettle":
      return `Resettle ${named(g, c.card)} at ${at(c.system)}`;
    default:
      return c.kind;
  }
}

const SAID: Partial<Record<Choice["kind"], string>> = {
  build: "builds",
  upgrade: "builds",
  repair: "repairs",
  tax: "taxes",
  secure: "secures",
  clash: "clashes",
  entrust: "gives",
  expand: "expands",
  rally: "places",
  rise: "attaches",
  pledge: "goes",
  canvass: "goes",
  dance: "passes",
  waltz: "swaps",
  beckon: "names",
  barter: "swaps",
  couple: "takes",
  forge: "draws",
  proclaim: "proclaims",
  ransack: "secures",
  lead: "declares",
  declare: "declares",
  agenda: "declares",
};

/** The engine log lines after a pick, without the one that repeats it. An action the engine took because it was the only option stays. */
export function unsaid(c: Choice, lines: string[]): string[] {
  const verb = c.kind === "play" ? c.mode : SAID[c.kind];
  const own = lines.findIndex((l) => l.split(" ")[1] === verb);
  return lines.filter((_, i) => i !== own);
}

/** An engine log line in the site's words, or null for one it leaves out. */
export function say(line: string, who: (seat: number) => string, kit = false, hollow = false): string | null {
  const title = (id: string) => faithTitle(id) ?? ((kit && kitCard(id)?.name) || (courtName(id) ?? CAMPAIGN_CARDS.get(id)?.name ?? cardTitle(id)));
  const at = (n: string) => (hollow && id(n) === VOID ? "the Void" : place(id(n)));
  // only ever a pick
  if (/^\d (leads|surpass|pivot) /.test(line)) return null;
  // the board throws these
  if (line.startsWith("die ")) return null;
  // the board's own
  if (line.startsWith("note ")) return capitalize(line.slice(5).replace(/\{(\d)\}/g, (_, s) => who(+s)));
  // a deal's halves, which the accepted answer or the forced deal already says
  if (/^\d to \d: \{/.test(line)) return null;
  const battle = line.match(/^(\d) battles (\d) at ([\d.]+): (\{.*\})$/);
  if (battle) {
    const r = JSON.parse(battle[4]) as Face & { does?: string };
    const parts = [
      r.hit && `${r.hit} hit${r.hit > 1 ? "s" : ""}`,
      r.building && `${r.building} on buildings`,
      r.key && `${r.key} key${r.key > 1 ? "s" : ""}`,
      r.self && `${r.self} self-hit${r.self > 1 ? "s" : ""}`,
      r.intercept && "intercept",
      r.does,
    ].filter(Boolean);
    return `${who(+battle[1])} battles ${who(+battle[2])} at ${at(battle[3])} and rolls ${parts.join(", ") || "nothing"}`;
  }
  const intercept = line.match(/^(\d) intercepts for (\d+)$/);
  if (intercept) return `${who(+intercept[1])}'s intercept lands ${intercept[2]} hit${+intercept[2] > 1 ? "s" : ""}`;
  const winner = line.match(/^winner (\d) with (-?\d+)/);
  if (winner) return `${who(+winner[1])} wins with ${winner[2]} Power`;
  const chapter = line.match(/^chapter (\d+)/);
  if (chapter) return `Chapter ${chapter[1]} begins`;
  const scored = line.match(SCORED);
  if (scored) {
    const gains = (scored[5] ?? "").split(" ").flatMap((k, s) => (+k ? [`${who(s)} ${+k > 0 ? "+" : "−"}${Math.abs(+k)}`] : []));
    return `${capitalize(scored[1])} scores${gains.length ? `: ${gains.join(", ")}` : " nothing"}`;
  }
  const advance = line.match(/^(\d) advances (\d+), to (\d+)$/);
  if (advance) return `${who(+advance[1])}'s objective advances ${advance[2]}: ${+advance[3] ? `${advance[3]} to go` : "done"}`;
  const back = line.match(/^(\d) falls back (\d+), to (\d+)$/);
  if (back) return `${who(+back[1])}'s objective falls back ${back[2]}: ${back[3]} to go`;
  const objective = line.match(/^(\d) (completes|fails) their objective(?:: (.*))?$/);
  if (objective) {
    const parts = (objective[3]?.split("; ") ?? []).map((part) => {
      const [, verb, cards] = part.match(/^(gains|loses|adds to the Court deck|adds to the Laws|removes from the Laws) (.*)$/)!;
      const names = Map.groupBy(cards.split(", "), title);
      return `${verb} ${list([...names].map(([name, { length }]) => (length > 1 ? `${name} ×${length}` : name)))}`;
    });
    return `${who(+objective[1])} ${objective[2]} their objective${parts.length ? `: ${parts.join("; ")}` : ""}`;
  }
  const passed = line.match(/^(\d) and (\d) pass each other a card$/);
  if (passed) return `${who(+passed[1])} and ${who(+passed[2])} pass each other a card`;
  const favor = line.match(/^(\d) gives (\d) (.* Favors?)$/);
  if (favor) return `${who(+favor[1])} gives ${who(+favor[2])} ${favor[3]}`;
  const given = line.match(/^(\d) gives it to (\d)$/);
  if (given) return `${who(+given[1])} gives it to ${who(+given[2])}`;
  const act = line.match(/^Act (\d) ends/);
  if (act) return `${actName(+act[1])} ends`;
  const roll = line.match(/^rolls (arrow|hex|moon) (crisis|edict) and (\d)$/);
  if (roll) return `The event dice roll ${roll[2] === "crisis" ? "a Crisis" : "an Edict"}: ${{ arrow: "▲", moon: "☾", hex: "⬡" }[roll[1]]} and cluster ${roll[3]}`;
  return line
    .replace(/\bswitches Fate to (F\d+)\b/, (_, f) => `switches Fate to the ${FATE_NAMES[f]}`)
    .replace(/\b([BK]C\d\d|KA\d\d|FL\d\d|CO\d\d|RA\d\d|SO\d\d|BO\d\d|SP\d\d|HE\d\d|MA\d\d|CC\d+|AID\d+|FAITH\d+|LEAD\d+|L\d+|F\d{3,4})\b/g, title)
    .replace(/\b\d\.\d\b/g, at)
    .replace(/'s (fresh|damaged) at/, "'s $1 ship at")
    .replace(/'s flagship (\d)/, (_, k) => `'s Flagship ${UPGRADES[+k]}`)
    .replace(/ at (\d) in (?=.*: \d+ hits?$)/, (_, seat) => ` at ${who(+seat)} in `)
    .replace(/(?<!: )\b(\d)(?='s| captures| gains| damages| destroys| secures| uses| steals| provokes| seizes| trades| advances| fulfills| hits| nurtures| plays| prunes| switches| uncovers)/g, (seat) => who(+seat))
    .replace(/^(\d)(?= )/, (seat) => who(+seat))
    .replace(/ (peeks at|asks) (\d)(.*)/, (_, verb, seat, rest) => ` ${verb} ${who(+seat)}${rest.replace(/ (\d)$/, " a $1")}`)
    .replace(
      / (reveals|draws|with) (\d)([A-Z][a-z]+)$/,
      (_, verb, number, suit) => ` ${verb} ${number} ${([...SUITS, "zeal", "wisdom", "introspection"] as const).find((s) => label({ suit: s, number: 1, pips: 1 }).endsWith(suit))}`,
    )
    .replace(/( steals .*) from (\d)$/, (_, what, seat) => `${what} from ${who(+seat)}`)
    .replace(/(agents?) of (\d)/, (_, agents, seat) => `${agents} of ${who(+seat)}`)
    .replace(/the Vaults's city/, "the Vault")
    .replace(/the Blight's (fresh|damaged) ship\b/, "$1 Blight")
    .replace(/the Blight's (damaged )?ships/, "$1Blight")
    .replace(/ repairs (\D+) at /, (_, piece) => ` repairs ${REPAIRS[piece] ?? `a ${piece}`} at `)
    .replace(/ copy$/, " copies")
    .replace(/^everyone passes$/, "Everyone passes")
    .replace(/^./, (x) => x.toUpperCase());
}
