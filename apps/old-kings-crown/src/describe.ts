import { CARDS, COUNCILS, FACTIONS, FAVOURS, KC, KINGDOM, LOCATIONS, REGIONS, type Rule, TACTICS } from "./cards.ts";
import { type Choice, type Game, PERMS, regionOf, type Task } from "./game.ts";

/** Each Faction's name, capitalized. */
export const FACTION_NAMES = FACTIONS.map((f) => `The ${f[0].toUpperCase()}${f.slice(1)}`);

const kc = (n: number) => KINGDOM[KC[n]].name;
const hq = (rule: Rule) => CARDS.find((c) => c.rule === rule && c.hq)?.name ?? rule;

/** Actions and Picks named after the Kingdom Card, Tactic or HQ card that grants them. */
const SOURCE: Record<string, () => string> = {
  monument: () => kc(2),
  palace: () => kc(6),
  bothies: () => kc(13),
  pardons: () => kc(14),
  estate: () => kc(16),
  rumours: () => kc(19),
  clockwork: () => kc(20),
  clockwork2: () => kc(20),
  book: () => kc(21),
  lantern: () => kc(22),
  innkeeper: () => kc(23),
  diary: () => kc(24),
  diaryPurge: () => kc(24),
  boatman: () => kc(25),
  enchantress: () => kc(26),
  mirror: () => kc(29),
  siren: () => kc(30),
  bell: () => kc(31),
  gear: () => kc(32),
  reservists: () => kc(36),
  workshop: () => kc(37),
  tourney: () => kc(38),
  tourneyWin: () => kc(38),
  lanes: () => kc(40),
  banner: () => kc(42),
  smuggler: () => kc(44),
  swansong: () => kc(45),
  sword: () => kc(46),
  sundial: () => kc(47),
  ring: () => kc(48),
  spear: () => kc(50),
  shield: () => kc(51),
  court: () => kc(10),
  simulacrum: () => kc(28),
  spy: () => FAVOURS[1],
  prophet: () => FAVOURS[0],
  prophetHerald: () => FAVOURS[0],
  regal: () => FAVOURS[2],
  moon: () => FAVOURS[3],
  storms: () => TACTICS[0][0],
  seaLanes: () => TACTICS[0][1],
  salt: () => TACTICS[0][2],
  riverRunners: () => TACTICS[0][3],
  streets: () => TACTICS[1][0],
  falseOrders: () => TACTICS[1][1],
  safehouses: () => TACTICS[1][2],
  nightRaids: () => TACTICS[1][3],
  stones: () => TACTICS[2][0],
  witchTrial: () => TACTICS[2][2],
  witchTop: () => TACTICS[2][2],
  martial: () => TACTICS[2][3],
  stars: () => TACTICS[3][0],
  outBeyond: () => TACTICS[3][1],
  foragers: () => TACTICS[3][2],
  sacrifice: () => TACTICS[3][3],
  sacrificeDraw: () => TACTICS[3][3],
  harbour: () => hq("harbour"),
  cove: () => hq("cove"),
  bank: () => hq("bank"),
  embassy: () => hq("embassy"),
  oaths: () => "The Council of Oaths",
  secrets: () => "The Council of Secrets",
  secretsClaim: () => "The Council of Secrets",
};

const titled = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * A card as `viewer` may see it: its name, unless it's another player's face-down card next to a
 * Region, which shows only where it lies.
 */
export function cardName(g: Game, viewer: number, card: number) {
  if (card < 0) return card === -1 ? "a Syndicate marker" : "a Bringer marker";
  for (let r = 0; r < 3; r++) for (const s of g.regions[r]) if (s.card === card && !s.up && s.seat !== viewer) return `a face-down card by the ${REGIONS[r]}`;
  return CARDS[card].name;
}

/** A card with its Strength. */
const strong = (g: Game, viewer: number, card: number) => {
  const name = cardName(g, viewer, card);
  return name === CARDS[card]?.name ? `${name} (${CARDS[card].strength})` : name;
};

/** What the decision the game waits on asks, in a sentence. */
export function prompt(g: Game): string {
  const t = g.stack[g.stack.length - 1];
  switch (t.t) {
    case "bid":
      return "Bid a card for the Kingdom Cards.";
    case "seal":
      return `${TACTICS[2][1]}: make every rival's Bid 0?`;
    case "resolve":
      return `Your Bid totals ${t.total}. Take a Kingdom Card, steal one, or take the Bid back.`;
    case "slot":
      return `Where does ${KINGDOM[t.k].name} go?`;
    case "where":
      return `Put ${KINGDOM[t.k].name} on a ${t.on === "region" ? "Region" : "Location"}.`;
    case "beacon":
      return "Take a card from your Site of Power for free.";
    case "herald":
      return "Send your Herald to a Location.";
    case "place":
      return "Place a card face-down next to each Region.";
    case "act":
      return t.step === "spring" ? "Spring: take an Action, or end your Spring." : t.step === "autumn" ? "Autumn: take an Action, or end your Autumn." : `Day in the ${REGIONS[g.clash!.region]}: take an Action, or pass.`;
    case "markers":
      return "Set the order of this year's Clashes.";
    case "tie":
      return "The Clash is tied. Play a card from your hand to break it, or pass.";
    case "claim":
      return `You won the ${REGIONS[t.region]}. Claim a Location.`;
    case "relics":
      return "The Council of Relics: take a Relic's reward.";
    case "castle":
      return "The Castle: Govern a card into a Council, purging it.";
    case "wilderness":
      return "The Wilderness: Journey with a card.";
    case "shrine":
      return `The Shrine: put up to ${t.n} more cards on the bottom of your Deck.`;
    case "necro":
      return `The Necropolis: draw up to ${t.n} more cards from your Discard Pile.`;
    case "dump":
      return "Discard cards from your hand?";
    case "spend":
      return "Spend Lore on your Site of Power.";
    case "maybe":
      return {
        helm: `${kc(33)}: keep ${CARDS[t.card].name}?`,
        council: `Keep ${CARDS[t.card].name}, leaving its Council?`,
        airship: `${kc(18)}: keep ${CARDS[t.card].name}?`,
        smuggle: `${kc(44)}: keep ${CARDS[t.card].name}?`,
        door: `The Door in the Night: Ambush ${CARDS[t.card].name} from your Discard Pile?`,
      }[t.what];
    case "overflow":
      return "Your hand is too full. Discard a card.";
    case "raid":
      return `${TACTICS[1][3]}: discard ${t.n} more card${t.n === 1 ? "" : "s"}.`;
    case "propaganda":
      return "Set the Order Track.";
    case "pick":
      return PICKS[t.what] ?? `${SOURCE[t.what]?.() ?? titled(t.what)}: choose.`;
  }
  return "Choose.";
}

const PICKS: Partial<Record<string, string>> = {
  supporters: "Place a Supporter on a Region, or stop.",
  retreat: "Retreat: take a card, a Supporter or your Herald out of the Clash.",
  flank: "Flank to which Region?",
  ambush: "Ambush: bring a card into the Clash.",
  rally2: "Rally: take back up to two Active cards.",
  govern: "Govern into which Council?",
  journey: "Journey with which card?",
  target: "Target which card?",
  secrets: "The Council of Secrets: put a marker on a Location.",
  secretsClaim: "The Council of Secrets: claim a Location.",
  raze: "Raze: remove a Supporter?",
  deploy: "Deploy: put a card into a Region.",
};

/** Picks that hide the card from everyone else: Bids, placements and tie-breaks are face-down. */
export const HIDDEN = new Set(["bid", "place", "tie"]);

/** A pick as someone else at the table sees it. */
export function history(g: Game, viewer: number, seat: number, c: Choice, who: (seat: number) => string) {
  if (seat !== viewer && HIDDEN.has(c.kind)) return c.kind === "place" ? `A card by the ${REGIONS[c.b!]}` : c.kind === "bid" ? "A Bid" : "A card to break the tie";
  return label(g, viewer, c, who);
}

/** The option `c` in words, as `viewer` may see it; `who` names a seat. */
export function label(g: Game, viewer: number, c: Choice, who: (seat: number) => string): string {
  const t = g.stack[g.stack.length - 1] as Task & { seat?: number };
  const card = (x: number) => cardName(g, viewer, x);
  const p = t.seat === undefined ? null : g.players[t.seat];
  switch (c.kind) {
    case "done":
      return t.t === "act" ? (t.step === "day" || t.step === "fresh" ? "Pass" : `End ${titled(t.step)}`) : "Done";
    case "bid":
    case "tie":
      return `${t.t === "tie" ? "Play" : "Bid"} ${strong(g, viewer, c.a!)}`;
    case "pass":
      return "Pass";
    case "seal":
      return c.a ? "Seal the Bids" : "Leave the Bids";
    case "return":
      return "Take the Bid back";
    case "take":
      if (t.t === "pick" && t.what === "riverRunners") return `Take ${KINGDOM[g.players[c.a!].kingdom[c.b!]!.k].name} from ${who(c.a!)}, Occupying it with ${card(c.c!)}`;
      return c.b === undefined ? `Take ${KINGDOM[c.a!].name}` : `Take ${KINGDOM[c.a!].name}, Occupying it with ${card(c.b)}`;
    case "steal": {
      const k = g.players[c.a!].kingdom[c.b!]!;
      return `Steal ${KINGDOM[k.k].name} from ${who(c.a!)}`;
    }
    case "slot": {
      const o = p?.kingdom[c.a!];
      return o ? `Replace ${KINGDOM[o.k].name}` : "An empty space";
    }
    case "where":
      return t.t === "where" && t.on === "loc" ? LOCATIONS[c.a!] : REGIONS[c.a!];
    case "herald":
      if (t.t === "herald") return `${LOCATIONS[c.a!]}, ${REGIONS[regionOf(c.a!)]}`;
      return c.a === undefined ? "Your Herald" : `Move ${who(c.a)}'s Herald`;
    case "place":
      return `${strong(g, viewer, c.a!)} by the ${REGIONS[c.b!]}`;
    case "markers":
      return PERMS[c.a!].map((r) => REGIONS[r]).join(", then ");
    case "loc":
      return LOCATIONS[c.a!];
    case "order":
      return who(c.a!);
    case "relic":
      return c.a === -1 ? "Your Syndicate marker" : c.a === -2 ? "Your Bringer marker" : card(c.a!);
    case "castle":
      return `Govern ${card(c.a!)} into the Council of ${COUNCILS[c.b!]}`;
    case "journey":
      return `Journey with ${card(c.a!)}`;
    case "govern":
      return `Govern ${card(c.a!)}`;
    case "shrine":
    case "dump":
      return card(c.a!);
    case "draw":
      return "Draw a card";
    case "buy":
      return `${t.t === "beacon" ? "Take" : "Buy"} ${card(c.a!)} (${CARDS[c.a!].cost} Lore)`;
    case "yes":
      return "Yes";
    case "no":
      return "No";
    case "top":
      return "All on top of your Deck";
    case "bottom":
      return "All on the bottom of your Deck";
    case "supporters":
      return "Place Supporters";
    case "to":
      if (c.a === -1) return "Back to your Supply";
      return t.t === "pick" && t.what === "harbour" ? `A Supporter to the ${REGIONS[c.a!]}` : `To the ${REGIONS[c.a!]}`;
    case "supporter":
      return "A Supporter";
    case "council":
      return c.b === undefined ? `The Council of ${COUNCILS[c.a!]}` : `${card(c.a!)} into the Council of ${COUNCILS[c.b]}`;
    case "card":
      return strong(g, viewer, c.a!);
    case "discard":
      return `${card(c.a!)}, from your Discard Pile`;
    case "swap":
      return `Swap ${card(c.a!)} and ${card(c.b!)}`;
    case "swapOcc": {
      const o = g.players[g.owner(c.a!)].kingdom[c.b!];
      return `Swap ${card(c.a!)} with the card Occupying ${o ? KINGDOM[o.k].name : "a Kingdom Card"}`;
    }
    case "copy":
      return `${card(c.a!)} copies ${CARDS[c.b!].name}`;
    case "tactic":
      return p ? TACTICS[p.faction][c.a!] : `Tactic ${c.a}`;
    case "from":
      return `Supporters from the ${REGIONS[c.a!]}`;
    case "inf":
      return "1 Influence";
    case "lore":
      return "Lore";
    case "guard":
      return "Invulnerable this Round";
    case "both":
      return `${card(c.a!)}, and 1 Influence`;
    case "favour":
      return FAVOURS[c.a!];
    case "simulacrum":
      return `${kc(28)}: ${FAVOURS[c.a!]}`;
    case "ambush":
    case "retreat":
    case "flank":
    case "rally":
    case "rally2":
    case "deploy":
    case "wall":
    case "tooth":
    case "highCourt":
    case "bringer":
      return `${titled(c.kind === "rally2" ? "rally" : c.kind === "highCourt" ? "High Court:" : c.kind === "bringer" ? "Bringer:" : c.kind)} ${card(c.a!)}`;
  }
  if (c.kind === "door") return "The Door in the Night";
  return SOURCE[c.kind]?.() ?? titled(c.kind);
}
