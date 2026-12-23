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
  // a tongue of flame
  zeal: { wash: "#e8772e", lines: () => "M84 8Q90 34 77 50Q71 58 72 67Q65 61 67 49Q57 74 62 96Q68 116 92 122M91 50Q74 74 74 90Q75 106 92 110M92 78Q83 88 84 95Q86 100 92 101" },
  // ripples out from an eye
  wisdom: { wash: "#6f58a8", lines: () => [5, 11, 18, 26, 35, 46, 59].map((r) => `M90 ${n(63 - r)}A${n(Math.min(r, 14 + r / 4))} ${r} 0 0 0 90 ${n(63 + r)}`).join("") },
  // rays from a seal
  mandate: {
    wash: "#8a4fb0",
    lines: () =>
      circle(90, 63, 11) +
      Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI / 2 + ((i + 0.5) / 11) * Math.PI;
        const r = Math.min(62, 28 / Math.abs(Math.cos(a)));
        return `M${n(90 + 15 * Math.cos(a))} ${n(63 + 15 * Math.sin(a))}L${n(90 + r * Math.cos(a))} ${n(63 + r * Math.sin(a))}`;
      }).join(""),
  },
  // its text fills the white side
  event: { wash: "#3d4483" },
};

mkdirSync("public/suits", { recursive: true });
for (const [suit, { wash, lines }] of Object.entries(SUITS)) {
  const random = mulberry32(suit.length);
  const color = SUIT_COLORS[suit];
  const spatter = Array.from({ length: 10 }, () => circle(random() * 26, random() * H, 0.3 + random() * 0.6)).join("");
  writeFileSync(
    `public/suits/${suit}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><filter id="wash" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4.5 0 0 0 -1.8"/><feComposite in="SourceGraphic" operator="in"/></filter>
<path fill="#fff" d="M26 0H${W}V${H}H26Z"/><path fill="${color}" d="M0 0H26.4V${H}H0Z"/><path fill="${wash}" filter="url(#wash)" opacity=".6" d="M0 0H26.4V${H}H0Z"/><path fill="#fff" opacity=".5" d="${spatter}"/>
${lines ? `<path fill="none" stroke="${color}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" opacity=".4" d="${lines(random)}"/>` : ""}</svg>\n`,
  );
}
