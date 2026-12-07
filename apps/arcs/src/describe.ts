import type { Card } from "./cards.ts";
import { courtName } from "./court.ts";
import { type Choice, type Game, RAID } from "./game.ts";
import { LEADERS, LORE } from "./leaders.ts";
import { cluster, id, symbol, TYPE } from "./map.ts";

/** A system as players read it: its cluster, and a planet's resource or "gate". With `symbols`, a planet's ID symbol follows, for the campaign. */
export const place = (s: number, symbols = false) => `${cluster(s) + 1} ${TYPE[s] ?? "gate"}${symbols && TYPE[s] ? ` ${symbol(s)}` : ""}`;

export const cardName = (c: Card) => `${c.number} ${c.suit}`;

/** In a raid, a key for each a steal costs. */
const keys = (g: Game, cost: number) => (g.stack.at(-1)?.t === "raid" && cost ? ` ${"⚷".repeat(cost)}` : "");

/** The systems an option involves, for finding it on the map. */
export function systems(c: Choice): number[] {
  if (c.kind === "move") return [c.from, c.to];
  if ("system" in c && c.system !== undefined) return [c.system];
  return [];
}

/** How others see a card played face down: a copy, or a card given up to seize the initiative. Null for the rest. */
export function faceDown(c: Choice): string | null {
  if (c.kind === "play" && c.mode === "copy") return "Copy with a card face down";
  if (c.kind === "seize" && c.card) return "Seize the initiative with a card face down";
  return null;
}

/** A leader's or lore card's name. */
export const cardTitle = (id: string) => [...LEADERS, ...LORE].find((c) => c.id === id)?.name ?? id;

/** A choice in a few words, as `seat` would say it, naming other seats by `who`. */
export function describe(g: Game, seat: number, c: Choice, who = (s: number) => `seat ${s + 1}`): string {
  const at = (s: number) => place(s, "rolled" in g);
  switch (c.kind) {
    case "lead":
      return `Lead ${cardName(c.card)}${c.declare ? `, declaring ${c.declare}` : ""}`;
    case "play":
      return `${c.mode[0].toUpperCase()}${c.mode.slice(1)} with ${cardName(c.card)}`;
    case "pass":
      return "Pass";
    case "seize":
      return c.card ? `Seize the initiative with ${cardName(c.card)}` : "Don't seize";
    case "mulligan":
      return c.redraw ? "Redraw my hand" : "Keep my hand";
    case "tax": {
      const owner = g.buildings[c.system][c.slot]?.owner;
      const r = c.as ?? TYPE[c.system];
      return `Tax ${owner === seat ? "my" : "a Rival's"} city at ${at(c.system)}${c.as ? ` for ${c.as}` : r ? "" : " for nothing"}${!r || g.supply[r] ? "" : " (the supply is out)"}`;
    }
    case "build":
      return c.summon ? `Summon a ship at ${at(c.system)}` : `Build a ${c.cloud ? "cloud city" : c.piece} at ${at(c.system)}${c.cloud ? `, paying ${TYPE[c.system]}` : ""}`;
    case "repair":
      return `Repair a ${c.piece} at ${at(c.system)}`;
    case "move": {
      const ships = [c.fresh && `${c.fresh} ship${c.fresh > 1 ? "s" : ""}`, c.damaged && `${c.damaged} damaged`].filter(Boolean).join(" and ");
      return `Move ${ships} from ${at(c.from)} to ${at(c.to)}`;
    }
    case "battle":
      return `Battle ${who(c.defender)} at ${at(c.system)}: ${[c.assault && `${c.assault} assault`, c.skirmish && `${c.skirmish} skirmish`, c.raid && `${c.raid} raid`].filter(Boolean).join(", ")}`;
    case "influence":
      return `Influence ${courtName(g.court[c.card].card.id)}`;
    case "secure":
      return `Secure ${courtName(g.court[c.card].card.id)}`;
    case "spend":
      return `Spend ${g.players[seat].slots[c.slot]}${g.players[seat].slots[c.slot] !== c.as ? ` as ${c.as}` : ""} to ${c.as === "weapon" ? "battle" : g.grants(c.as).join(" or ")}`;
    case "done":
      return "End my turn";
    case "stop":
      return "Stop";
    case "hit":
      return `Hit a ${c.target} piece`;
    case "steal":
      return `Steal ${g.players[c.from].slots[c.slot]} from ${who(c.from)}${keys(g, RAID[c.slot])}`;
    case "take":
      return `Take ${courtName(g.players[c.from].guild[c.card].id)} from ${who(c.from)}${keys(g, g.players[c.from].guild[c.card].keys ?? 0)}`;
    case "discard":
      return `Discard ${c.resource}`;
    case "arrange":
      return `Arrange ${[3, 2, 1]
        .map((k) => [k, c.slots.filter((r, i) => r && RAID[i] === k)] as const)
        .filter(([, rs]) => rs.length)
        .map(([k, rs]) => `${rs.join(", ")} at ${k} ${k === 1 ? "key" : "keys"}`)
        .join("; ")}`;
    case "ransack":
      return `Ransack ${courtName(g.court[c.card].card.id)}`;
    case "gate":
      return `Into ${at(c.system)}`;
    case "prelude": {
      const what = [c.system !== undefined && `at ${at(c.system)}`, c.count !== undefined && `×${c.count}`, c.target !== undefined && `by ${cardName(g.played[c.target].card)}`].filter(Boolean).join(" ");
      return `Use ${courtName(c.card)}${what ? ` ${what}` : ""}`;
    }
    case "captive":
      return `Return a Captive of ${who(c.owner)}${c.resource ? ` for ${c.resource}` : ""}`;
    case "abduct":
      return `Capture agents from ${courtName(g.court[c.card].card.id)}`;
    case "trade":
      return `Trade ${c.give} at ${at(c.system)}`;
    case "reroll":
      return c.hits || c.blanks ? `Reroll ${c.hits} hits and ${c.blanks} blanks` : "Don't reroll";
    case "manufacture":
      return "Manufacture: gain 1 Material";
    case "synthesize":
      return "Synthesize: gain 1 Fuel";
    case "pressgang":
      return "Pressgang: return Captives for resources";
    case "execute":
      return "Execute: Captives to Trophies";
    case "declare":
      return `Declare ${c.ambition}`;
    case "swap":
      return `Swap ${cardName(c.give)} for ${who(c.seat)}'s ${cardName(c.take)}`;
    case "toss":
      return `Discard ${cardName(c.card)}`;
    case "cluster":
      return `Cluster ${c.cluster + 1}`;
    case "outrage":
      return `${c.resource} Outrage`;
    case "liberate":
      return `Return my city at ${at(c.system)}`;
    case "initiative":
      return "Take the initiative";
    case "draft":
      return `Take ${cardTitle(c.card)}`;
    case "first":
      return `${c.action === "move" ? "Move" : "Influence"} first`;
    case "gain":
      return `Gain ${c.resource}`;
    case "give":
      return `Give ${courtName(g.players[seat].guild[c.card].id)} to ${who(c.to)}`;
    case "nurture":
      return `Nurture my city at ${at(c.system)}${c.as ? ` for ${c.as}` : ""}`;
    case "prune":
      return `Prune my ${g.buildings[c.system][c.slot]?.kind} at ${at(c.system)}`;
    case "rifles":
      return `Fire rifles from ${at(c.system)} at ${who(c.defender)} in ${at(c.target)}`;
    case "torpedo": {
      const faces = ["intercept hit", "self hit hit", "self hit", "", "hit hit", "blank"];
      const rerolls = c.dice.flatMap((k, f) => (k ? [`${k} ${faces[f]}`] : []));
      return rerolls.length ? `Reroll ${rerolls.join(", ")}` : "Don't reroll";
    }
    default:
      return (c as Choice).kind;
  }
}

/** An engine log line in the site's words, or null for one a pick already says. */
export function say(line: string, who: (seat: number) => string): string | null {
  if (/^\d (leads|surpass|copy|pivot|taxes|builds|declares|secures) /.test(line) || /^\d (copy|surpass|pivot)$/.test(line)) return null;
  const battle = line.match(/^(\d) battles (\d) at ([\d.]+): (\{.*\})$/);
  if (battle) {
    const r = JSON.parse(battle[4]) as Record<string, number>;
    const parts = [
      r.hit && `${r.hit} hit${r.hit > 1 ? "s" : ""}`,
      r.building && `${r.building} on buildings`,
      r.key && `${r.key} key${r.key > 1 ? "s" : ""}`,
      r.self && `${r.self} self-hit${r.self > 1 ? "s" : ""}`,
      r.intercept && "intercept",
    ].filter(Boolean);
    return `${who(+battle[1])} battles ${who(+battle[2])} at ${place(id(battle[3]))} and rolls ${parts.join(", ") || "nothing"}`;
  }
  const intercept = line.match(/^(\d) intercepts for (\d+)$/);
  if (intercept) return `${who(+intercept[1])}'s intercept lands ${intercept[2]} hit${+intercept[2] > 1 ? "s" : ""}`;
  const winner = line.match(/^winner (\d) with (\d+)/);
  if (winner) return `${who(+winner[1])} wins with ${winner[2]} Power`;
  const chapter = line.match(/^chapter (\d+)/);
  if (chapter) return `Chapter ${chapter[1]} begins`;
  const scored = line.match(/^(\w+): ([\d ]+?)(?: \((\d+)\))? → ([\d ]+?)(?: \+([-\d ]+))?$/);
  if (scored) {
    const gains = (scored[5] ?? "").split(" ").flatMap((k, s) => (+k ? [`${who(s)} +${k}`] : []));
    return `${scored[1][0].toUpperCase()}${scored[1].slice(1)} scores${gains.length ? `: ${gains.join(", ")}` : " nothing"}`;
  }
  return line
    .replace(/\bBC\d\d\b/g, (id) => courtName(id))
    .replace(/\b\d\.\d\b/g, (n) => place(id(n)))
    .replace(/\b(\d)(?='s| captures| gains| damages| destroys| secures| uses| steals| provokes| seizes| trades)/g, (seat) => who(+seat))
    .replace(/agent of (\d)/, (_, seat) => `agent of ${who(+seat)}`)
    .replace(/^everyone passes$/, "Everyone passes")
    .replace(/^./, (x) => x.toUpperCase());
}
