/** Draws the action cards' faces, `public/suits/<suit>.svg`: a watercolor stripe on the left, and faint lines that run off the right edge. */
import { mkdirSync, writeFileSync } from "node:fs";
import { mulberry32 } from "kit/rng.ts";
import { SUIT_COLORS } from "../src/components/seats.ts";

const W = 90;
const H = 126;
const n = (x: number) => String(+x.toFixed(1));
const circle = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;
const star = (x: number, y: number, r: number) =>
  `M${n(x)} ${n(y - r)}L${n(x + r / 4)} ${n(y - r / 4)} ${n(x + r)} ${n(y)} ${n(x + r / 4)} ${n(y + r / 4)} ${n(x)} ${n(y + r)} ${n(x - r / 4)} ${n(y + r / 4)} ${n(x - r)} ${n(y)} ${n(x - r / 4)} ${n(y - r / 4)}Z`;
/** A jagged ring, narrow enough to clear the card's number. */
const burst = (random: () => number, x: number, y: number, inner: number, outer: number, points: number) =>
  `M${Array.from({ length: points * 2 }, (_, i) => {
    const r = (i % 2 ? inner : outer) * (0.85 + random() * 0.3);
    return `${n(x + Math.cos((i / points) * Math.PI) * r * 0.48)} ${n(y + Math.sin((i / points) * Math.PI) * r)}`;
  }).join("L")}Z`;

type Point = [number, number];
/** An eye of radius `r` on a ribbed stalk, which follows a Bezier curve from the card's edge. */
function eyestalk(from: Point, a: Point, b: Point, to: Point, r: number) {
  const steps = 14;
  const sides = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const at = (k: 0 | 1) => u ** 3 * from[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t ** 3 * to[k];
    const slope = (k: 0 | 1) => u * u * (a[k] - from[k]) + 2 * u * t * (b[k] - a[k]) + t * t * (to[k] - b[k]);
    const length = Math.hypot(slope(0), slope(1));
    const [dx, dy] = [(-slope(1) / length) * 2, (slope(0) / length) * 2];
    return [`${n(at(0) + dx)} ${n(at(1) + dy)}`, `${n(at(0) - dx)} ${n(at(1) - dy)}`];
  });
  const angle = Math.atan2(to[1] - b[1], to[0] - b[0]);
  const eye: Point = [to[0] + r * Math.cos(angle), to[1] + r * Math.sin(angle)];
  return `M${sides.map((s) => s[0]).join("L")}M${sides.map((s) => s[1]).join("L")}${sides
    .slice(1, -1)
    .map(([p, q]) => `M${p}L${q}`)
    .join("")}${circle(...eye, r)}${circle(eye[0] - r * 0.3, eye[1], r * 0.35)}`;
}
/** Each suit's second color, and its lines. */
const SUITS: Record<string, { wash: string; lines?: (random: () => number) => string }> = {
  // coins, falling
  administration: {
    wash: "#a08a68",
    lines: () =>
      [
        [82, 12, 5],
        [72, 34, 4],
        [86, 47, 6],
        [74, 68, 5],
        [87, 82, 4],
        [71, 98, 4],
        [83, 112, 7],
      ]
        .map(([x, y, r]) => circle(x, y, r) + circle(x, y, r * 0.55))
        .join(""),
  },
  // one blast, off the edge
  aggression: { wash: "#e0682f", lines: (random) => burst(random, 94, 63, 9, 18, 14) + burst(random, 94, 63, 19, 31, 14) + burst(random, 94, 63, 34, 58, 14) },
  // a crate on a crane's cable
  construction: { wash: "#d2502a", lines: () => "M62 9L90 3M62 9L90 14M69 7.5L74 11L80 5L86 13M77 11V62M77 62L67 74M77 62L87 74M67 74H87V96H67ZM67 74L87 96M87 74L67 96" },
  // a ship and the trail behind it
  mobilization: { wash: "#1d5a70", lines: () => `M77 14L84 32L77 48L70 32ZM77 23L80 32L77 39L74 32ZM74 51Q72 80 90 104M80 51Q80 72 90 86${star(69, 70, 2)}${star(86, 62, 1.5)}${star(74, 104, 2.5)}${star(87, 11, 1.5)}` },
  // the printed card runs from Zeal's red to Wisdom's blue, so each is washed with the other's end
  zeal: { wash: "#5b3c79", lines: () => eyestalk([98, 104], [46, 124], [95, 66], [78, 38], 7.5) },
  // Zeal's, upside down, as on the printed card
  wisdom: { wash: "#952849", lines: () => eyestalk([98, 22], [46, 2], [95, 60], [78, 88], 7.5) },
  // Construction's crate, in the Machine's gray
  introspection: { wash: "#6e6464", lines: () => "M62 9L90 3M62 9L90 14M69 7.5L74 11L80 5L86 13M77 11V62M77 62L67 74M77 62L87 74M67 74H87V96H67ZM67 74L87 96M87 74L67 96" },
  // its owner's color shows through
  mandate: { wash: "#000" },
  // its text fills the white side
  event: { wash: "#3d4483" },
};

mkdirSync("public/suits", { recursive: true });
for (const [suit, { wash, lines }] of Object.entries(SUITS)) {
  const random = mulberry32(suit.length);
  const color = SUIT_COLORS[suit] as string | undefined;
  const spatter = Array.from({ length: 10 }, () => circle(random() * 26, random() * H, 0.3 + random() * 0.6)).join("");
  writeFileSync(
    `public/suits/${suit}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><filter id="wash" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4.5 0 0 0 -1.8"/><feComposite in="SourceGraphic" operator="in"/></filter>
<path fill="#fff" d="M26 0H${W}V${H}H26Z"/>${color ? `<path fill="${color}" d="M0 0H26.4V${H}H0Z"/>` : ""}<path fill="${wash}" filter="url(#wash)" opacity="${color ? 0.6 : 0.18}" d="M0 0H26.4V${H}H0Z"/><path fill="#fff" opacity=".5" d="${spatter}"/>
${lines ? `<path fill="none" stroke="${color}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" opacity=".4" d="${lines(random)}"/>` : ""}</svg>\n`,
  );
}
