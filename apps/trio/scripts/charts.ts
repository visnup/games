import * as Plot from "@observablehq/plot";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
// @ts-expect-error jsdom ships no types, and fives' tsconfig skips scripts/ instead
import { JSDOM } from "jsdom";
import { num, tables } from "kit/markdown.ts";

/** Draws the charts in README.md into charts/, from the README's own tables, as in fives. */
const dir = new URL("../charts/", import.meta.url);
const table = tables(readFileSync(new URL("../README.md", import.meta.url), "utf8"));
const { document } = new JSDOM("").window;

const art = { pink: "#e3266f", turquoise: "#139e9c", paper: "#ffffff", ink: "#1a1a1a", gray: "#8c8c8c" };
const ns = "http://www.w3.org/2000/svg";

/** Dark mode flips lightness and keeps hue, so paper goes dark and ink light. */
function save(name: string, options: Plot.PlotOptions) {
  const svg = Plot.plot({ document, style: { background: art.paper, color: art.ink }, ...options }) as unknown as SVGSVGElement;
  svg.setAttribute("xmlns", ns);
  const dark = document.createElementNS(ns, "style");
  dark.textContent = "@media (prefers-color-scheme: dark) { :root { filter: invert(1) hue-rotate(180deg); background: none !important } }";
  svg.prepend(dark);
  writeFileSync(new URL(`${name}.svg`, dir), svg.outerHTML + "\n");
}

mkdirSync(dir, { recursive: true });

const counts = [3, 4, 5, 6];
const modes = ["Simple", "Spicy"];
const fair = (k: number) => 100 / k;
const dashed = { stroke: art.ink, strokeDasharray: "3,3" };
const halo = { fill: "currentColor", stroke: art.paper };
const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x)}`;
// Player counts are ordered, so they're one hue, light to dark.
const players = { domain: counts.map((k) => `${k} players`), range: ["#7fd3d1", "#3fb3b0", "#139e9c", "#0b5f5e"] };

/** `ds` with `y`, their `key` pushed apart to at least `gap`, top down, so labels don't overlap. */
function apart<T extends Record<K, number>, K extends string>(ds: T[], key: K, gap: number) {
  const out = [...ds].sort((a, b) => b[key] - a[key]).map((d) => ({ ...d, y: d[key] as number }));
  for (let i = 1; i < out.length; i++) out[i].y = Math.min(out[i].y, out[i - 1].y - gap);
  return out;
}

/** A legend of the player counts as text in the first facet's corner: a legend of Plot's own makes HTML, not SVG. */
const legend = (x: number, top: number, step: number) =>
  Plot.text(
    counts.map((k, i) => ({ mode: modes[0], label: `${k} players`, y: top - i * step })),
    { fx: "mode", x: () => x, y: "y", text: "label", fill: "label", textAnchor: "start", fontWeight: "bold" },
  );

// What each rule is worth: one player breaking it, in points from a fair share.
const rules = modes.flatMap((mode) => {
  const first = `rule broken, ${mode}`;
  return table(first).flatMap((r) => counts.map((k) => ({ mode, rule: r[first], players: k, over: num(r[`${k} players`]) - fair(k) })));
});
save("rules", {
  width: 760,
  height: 340,
  marginRight: 230,
  x: { label: "Players", type: "point", domain: counts, padding: 0.3 },
  y: { label: "Wins from a fair share (points)", grid: true, tickFormat: signed },
  fx: { label: null, domain: modes },
  color: { domain: [...new Set(rules.map((d) => d.rule))], range: [art.pink, art.turquoise, "#ee7a12", "#2f6fd0", art.gray] },
  marks: [
    Plot.ruleY([0], dashed),
    Plot.line(rules, { fx: "mode", x: "players", y: "over", stroke: "rule", strokeWidth: 2, marker: true }),
    Plot.text(
      apart(
        rules.filter((d) => d.mode === "Spicy" && d.players === 6),
        "over",
        0.35,
      ),
      { fx: "mode", x: "players", y: "y", text: "rule", fill: "rule", textAnchor: "start", dx: 8, stroke: art.paper },
    ),
  ],
});

// Memory: one player's wins against full recall, in fair shares, by how much they remember.
const memory = modes.flatMap((mode) => {
  const first = `remembers, ${mode}`;
  return [
    ...table(first).flatMap((r) => counts.map((k) => ({ mode, remembers: num(r[first]), players: `${k} players`, shares: num(r[`${k} players`]) / fair(k) }))),
    ...counts.map((k) => ({ mode, remembers: 100, players: `${k} players`, shares: 1 })),
  ];
});
save("memory", {
  width: 760,
  height: 340,
  x: { label: "Share of earlier reveals remembered (%)", domain: [0, 100] },
  y: { label: "Wins against full memory, in fair shares", grid: true, domain: [0, 1.05] },
  fx: { label: null, domain: modes },
  color: players,
  marks: [Plot.ruleY([1], dashed), Plot.line(memory, { fx: "mode", x: "remembers", y: "shares", stroke: "players", strokeWidth: 2, marker: true }), legend(4, 0.95, 0.08)],
});

// The 7s: the share of games they win, by player count.
const sevens = modes.map((mode) => {
  const first = `win, ${mode}`;
  const r = table(first).find((r) => r[first] === "the 7s")!;
  return counts.map((k) => ({ mode, players: k, share: num(r[`${k} players`]) }));
});
save("sevens", {
  width: 640,
  height: 300,
  marginRight: 80,
  x: { label: "Players", type: "point", domain: counts, padding: 0.3 },
  y: { label: "Games won by the trio of 7s (%)", grid: true, domain: [0, 100] },
  marks: [
    Plot.line(sevens.flat(), { x: "players", y: "share", stroke: "mode", strokeWidth: 2, marker: true }),
    Plot.text(sevens.flat(), Plot.selectLast({ x: "players", y: "share", z: "mode", text: "mode", textAnchor: "start", dx: 8, ...halo })),
  ],
  color: { domain: modes, range: [art.turquoise, art.pink] },
});

// Seats: each seat's wins, in fair shares, first player first.
const seats = modes.flatMap((mode) => {
  const first = `seat, ${mode}`;
  return table(first).flatMap((r, i) => counts.map((k) => ({ mode, seat: i + 1, players: `${k} players`, shares: num(r[`${k} players`]) / fair(k) })).filter((d) => !Number.isNaN(d.shares)));
});
save("seats", {
  width: 760,
  height: 320,
  x: { label: "Seat, first player first", type: "point", domain: [1, 2, 3, 4, 5, 6], padding: 0.3 },
  y: { label: "Wins, in fair shares", grid: true },
  fx: { label: null, domain: modes },
  color: players,
  marks: [Plot.ruleY([1], dashed), Plot.line(seats, { fx: "mode", x: "seat", y: "shares", stroke: "players", strokeWidth: 2, marker: true }), legend(5, 1.1, 0.03)],
});
