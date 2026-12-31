// The artifacts, and the Fated Leaders' cards that give a power.
import { AMBITIONS, type Ambition } from "../cards.ts";
import { type Game, SHIP, type Task } from "../game.ts";
import { type Resource, RESOURCES } from "../map.ts";
import type { Power, Rule } from "./rule.ts";

/** Crystal Egg and Soul Waters, for the resource `r`. */
const reaps = (r: Resource, says: string): Power<Game> => ({
  says,
  on: "declare",
  offers: (g, t, id, out) => g.offers({ t: "reap", seat: t.seat, r, n: 1 }) && out.push({ kind: "use", card: id }),
  does(g, t, c) {
    g.shed(c.card);
    g.stack.push({ t: "reap", seat: t.seat, r, n: g.chapter });
  },
});

/** Crystal Egg, Soul Waters, and Glass Diadem: a Rival declares these with the lowest marker. */
const humbles = (says: string, ...ambitions: Ambition[]) => ({ says, ambitions });

export const ARTIFACT_RULES: Record<string, Rule<Game>> = {
  // Jade Box
  KA01: {
    stolen: {
      says: "When a player steals Jade Box, they scrap all but one resource on it.",
      does: (g, thief, a) => a.resources.length > 1 && g.stack.push({ t: "keep", seat: thief }),
    },
    tasks: {
      keep: {
        options: (g) => [...new Set(g.artifact("KA01")!.resources)].map((resource) => ({ kind: "keep", resource })),
        apply: {
          keep(g, t, c) {
            g.stack.pop();
            const box = g.artifact("KA01")!;
            const gone = box.resources.toSpliced(box.resources.indexOf(c.resource), 1);
            box.resources = [c.resource];
            g.log?.(`${new Intl.ListFormat("en").format(gone)} scrapped from KA01`);
          },
        },
      },
    },
    powers: [
      {
        says: "When you declare an ambition, add a resource from the supply to Jade Box.",
        on: "declare",
        must: true,
        offers(g, t, id, out) {
          for (const resource of RESOURCES) if (g.supply[resource]) out.push({ kind: "use", card: id, resource });
        },
        does(g, t, c) {
          g.supply[c.resource!]--;
          g.artifact(c.card)!.resources.push(c.resource!);
          g.log?.(`${t.seat} adds ${c.resource} to KA01`);
        },
      },
    ],
  },
  // Hegemon's Scepter
  KA02: {
    powers: [
      {
        says: "When you declare an ambition, you may discard this to clear all your Outrage, then influence a number of times up to the Chapter.",
        on: "declare",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, t, c) {
          g.shed(c.card);
          g.calm(t.seat);
          g.stack.push({ t: "lobby", seat: t.seat, n: g.chapter });
        },
      },
    ],
  },
  // Void Key
  KA03: {
    powers: [
      {
        says: "When you seize the initiative, you may discard this to damage all ships. (Even yours! Take Rival ships you destroy as Trophies.)",
        on: "seize",
        offers: (g, t, id, out) => out.push({ kind: "use", card: id }),
        does(g, { seat }, c) {
          g.shed(c.card);
          for (let s = 0; s < g.fresh.length; s++)
            for (const { seat: owner } of g.players) {
              const lost = g.damaged[s][owner];
              g.damaged[s][owner] = g.fresh[s][owner];
              g.fresh[s][owner] = 0;
              if (g.sink(s, owner, lost)) continue;
              if (owner === seat) g.restore(owner, SHIP, lost);
              else g.mount(seat, owner, SHIP, lost);
            }
        },
      },
    ],
  },
  // The Monolith
  KA04: {
    stolen: {
      says: "When this card is stolen, scrap a random card tucked under it.",
      does(g, thief, a) {
        if (!a.tucked.length) return;
        const [gone] = a.tucked.splice(Math.floor(g.rng() * a.tucked.length), 1);
        g.log?.(`${gone.id} is scrapped`);
      },
    },
    powers: [
      {
        says: "When you declare an ambition, reveal and tuck the bottom Guild card from the Court deck here, keeping its suit visible, or scrap this to take its tucked Guild cards.",
        on: "declare",
        must: true,
        offers(g, t, id, out) {
          if (g.courtDeck.some((c) => c.kind === "guild")) out.push({ kind: "use", card: id });
          out.push({ kind: "use", card: id, scrap: true });
        },
        does(g, { seat }, c) {
          const a = g.artifact(c.card)!;
          if (c.scrap) {
            g.shed(a.id);
            g.players[seat].guild.push(...a.tucked);
            return;
          }
          const [card] = g.courtDeck.splice(
            g.courtDeck.findLastIndex((x) => x.kind === "guild"),
            1,
          );
          a.tucked.push(card);
          g.log?.(`${seat} tucks ${card.id}`);
        },
      },
    ],
  },
  // Crystal Egg and Soul Waters
  KA05: {
    humbles: humbles("When a Rival declares Keeper, they use the lowest Available ambition marker.", "keeper"),
    powers: [reaps("relic", "When you declare an ambition, you may discard this to gain or steal Relics up to the Chapter number.")],
  },
  KA06: {
    humbles: humbles("When a Rival declares Empath, they use the lowest Available ambition marker.", "empath"),
    powers: [reaps("psionic", "When you declare an ambition, you may discard this to gain or steal Psionic up to the Chapter number.")],
  },
  // Emperor's Crown
  KA07: {
    keeps: { says: ["Keep the ambition marker of highest Power here.", "Only you can place it."], marker: "highest" },
    stolen: {
      says: ["When a player steals Emperor's Crown, discard it.", "If the ambition marker is on it, they may declare any ambition using it."],
      does(g, thief, a) {
        const held = g.markers.some((m) => g.crowned(m) !== null);
        g.shed(a.id);
        if (held) g.stack.push({ t: "declare", seat: thief, ambitions: AMBITIONS, crown: true });
      },
    },
    tasks: {
      placing: {
        options: () => [{ kind: "stop" }, { kind: "use", card: "KA07" }],
        apply: { stop: (g, t) => place(g, t, 1), use: (g, t) => place(g, t, 0) },
      },
    },
  },
  // Emperor's Writ
  KA08: {
    scoring: {
      says: "when scoring, undeclared ambitions score like they have the lowest-Power ambition marker, and they don't add city Power bonuses.",
      undeclared: (g) => !!g.artifact("KA08")?.used,
    },
    powers: [
      {
        says: "Once per game, when you declare an ambition, you may place the marker here",
        on: "declare",
        offers: (g, t, id, out) => !g.artifact(id)!.used && t.marker !== undefined && g.markers[t.marker].box && out.push({ kind: "use", card: id }),
        does(g, t, c) {
          const a = g.artifact(c.card)!;
          a.used = true;
          const m = g.markers[t.marker!];
          g.log?.(`the ${m.first}/${m.second} marker on ${m.box} moves to KA08`);
          [m.box, m.on] = [null, a.id];
        },
      },
    ],
  },
  // Herald's Trumpet
  KA09: {
    prelude: {
      says: "Prelude: Once per game, you may declare any ambition, then score all declared ambitions.",
      offers(g, seat, { id }, i, out) {
        if (g.artifact(id)!.used) return;
        if (g.chapter >= 4 || AMBITIONS.some((a) => g.live(a))) out.push({ kind: "prelude", card: id });
        if (g.placeable(seat) && g.canDeclare(seat)) for (const ambition of AMBITIONS) out.push({ kind: "prelude", card: id, ambition });
      },
      does(g, seat, c) {
        g.artifact(c.card)!.used = true;
        g.stack.push({ t: "herald", seat });
        if (c.ambition) g.declare(seat, c.ambition);
      },
    },
    tasks: {
      herald: {
        auto(g, t) {
          const scored = AMBITIONS.filter((a) => g.live(a));
          g.stack.push({ t: "heralded", seat: t.seat, scored }, ...scored.map((a): Task => ({ t: "tally", a })).reverse());
        },
      },
      heralded: {
        says: ["Place scored ambition markers on here.", "You win immediately if you have the most Power and it is Chapter 4 or 5!"],
        auto(g, t) {
          const a = g.artifact("KA09")!;
          a.scored = t.scored;
          g.tallied(t.scored);
          for (const m of g.markers) if (m.box && t.scored.includes(m.box as Ambition)) [m.box, m.on] = [null, a.id];
          const best = Math.max(...g.players.map((p) => p.power));
          if (g.chapter < 4 || g.order().find((s) => g.players[s].power === best) !== t.seat) return;
          g.over = true;
          g.winner = t.seat;
          g.log?.(`winner ${t.seat} with ${best}`);
        },
      },
    },
  },
  // Ancient Prophecy
  KA10: {
    found: { says: "Write down an ambition secretly.", does: (g, seat) => g.stack.push({ t: "prophesy", seat }) },
    scoring: {
      says: "When scoring, you may reveal the secret ambition to add the Chapter number to your value for it.",
      adds: (g) => (g.artifact("KA10")!.adding ? g.chapter : 0),
      asks: (g, seat, a) => (g.artifact("KA10")!.secret === a ? { t: "prophecy", seat, a } : undefined),
    },
    tasks: {
      prophesy: {
        options: () => AMBITIONS.map((ambition) => ({ kind: "prophesy", ambition })),
        apply: {
          prophesy(g, t, c) {
            g.stack.pop();
            g.artifact("KA10")!.secret = c.ambition;
          },
        },
      },
      prophecy: {
        options: () => [{ kind: "stop" }, { kind: "use", card: "KA10" }],
        apply: {
          use(g, t) {
            g.stack.pop();
            const a = g.artifact("KA10")!;
            a.adding = a.shown = true;
            g.log?.(`${t.seat} reveals ${t.a}: +${g.chapter}`);
          },
        },
      },
    },
  },
  // Glass Diadem
  KA11: {
    humbles: humbles("When a Rival declares Warlord or Tyrant, they use the lowest Available marker.", "warlord", "tyrant"),
    powers: [
      {
        says: "When you declare an ambition, you may discard this to return Trophies or Captives equal to the Chapter number from one Rival.",
        on: "declare",
        offers(g, { seat }, id, out) {
          for (const q of g.players) if (q.seat !== seat && (g.trophied(q) || g.count("tyrant", q.seat))) out.push({ kind: "use", card: id, target: q.seat });
        },
        does(g, t, c) {
          g.shed(c.card);
          g.stack.push({ t: "repatriate", seat: t.seat, from: c.target!, n: g.chapter });
        },
      },
    ],
  },
  // Evergreen Vaults
  FL14: {
    everyone: { says: "Players may hold Material or Fuel in their Captives.", if: (g) => !!g.trove?.crates },
    powers: [
      {
        says: "When you declare an ambition, you may place any number of Material or Fuel from your resource slots into your Captives (but not the reverse).",
        on: "declare",
        offers(g, { seat }, id, out) {
          const { slots } = g.players[seat];
          const [material, most] = (["material", "fuel"] as const).map((r) => slots.filter((x) => x === r).length);
          for (let count = 0; count <= material; count++)
            for (let fuel = 0; fuel <= most; fuel++) {
              const ways = g.mixes(seat, "material", count).flatMap((x) => g.mixes(seat, "fuel", fuel).map((y) => [...x, ...y]));
              if (count + fuel) for (const way of ways) out.push({ kind: "use", card: id, count, fuel, ...(ways.length > 1 && { slots: way }) });
            }
        },
        does(g, { seat }, c) {
          const crates = g.trove!.crates![seat];
          if (c.slots) return void crates.push(...c.slots.map((slot) => g.vacate(seat, slot)));
          for (const [r, k] of [
            ["material", c.count!],
            ["fuel", c.fuel!],
          ] as const)
            for (let i = 0; i < k; i++) {
              g.part(seat, r);
              crates.push(r);
            }
        },
      },
    ],
  },
};
/** Emperor's Crown: `t`'s player declares with the free marker of highest Power, or of the next. */
function place(g: Game, t: Extract<Task, { t: "placing" }>, i: number) {
  g.stack.pop();
  const free = g.markers.filter((m) => g.canPlace(m, t.seat)).sort((a, b) => b.first - a.first);
  g.mark(t.seat, t.a, free[i]);
}
