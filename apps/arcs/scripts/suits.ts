/** Draws the action cards' faces, `public/suits/<suit>.svg`: a watercolor stripe and a woodcut panel, with the white between them left for the number. */
import { mkdirSync, writeFileSync } from "node:fs";
import { mulberry32 } from "kit/rng.ts";
import { SUIT_COLORS } from "../src/components/seats.ts";

const W = 31;
const H = 118;
const n = (x: number) => String(+x.toFixed(1));

/** Up to `count` points on the panel, at least `gap` apart. */
function scatter(random: () => number, count: number, gap: number, w = W, h = H) {
  const out: [number, number][] = [];
  for (let i = 0; i < 6000 && out.length < count; i++) {
    const [x, y] = [random() * w, random() * h];
    if (out.every((p) => Math.hypot(p[0] - x, p[1] - y) > gap)) out.push([x, y]);
  }
  return out;
}
const circle = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;
const star = (x: number, y: number, r: number) =>
  `M${n(x)} ${n(y - r)}L${n(x + r / 4)} ${n(y - r / 4)} ${n(x + r)} ${n(y)} ${n(x + r / 4)} ${n(y + r / 4)} ${n(x)} ${n(y + r)} ${n(x - r / 4)} ${n(y + r / 4)} ${n(x - r)} ${n(y)} ${n(x - r / 4)} ${n(y - r / 4)}Z`;
const burst = (random: () => number, x: number, y: number, inner: number, outer: number, points: number) =>
  `M${Array.from({ length: points * 2 }, (_, i) => {
    const r = (i % 2 ? inner : outer) * (0.8 + random() * 0.4);
    return `${n(x + Math.cos((i / points) * Math.PI) * r)} ${n(y + Math.sin((i / points) * Math.PI) * r)}`;
  }).join("L")}Z`;

/** Each suit's second color, and its panel: thin lines, then shapes over them, then lines inside those. */
const PANELS: Record<string, { wash: string; draw?: (random: () => number) => { thin?: string; dots?: string; shapes: string; inner?: string } }> = {
  administration: {
    wash: "#a08a68",
    draw: (random) => ({
      thin: scatter(random, 160, 4.4)
        .map(([x, y]) => circle(x, y, 1.5))
        .join(""),
      shapes: "M12 24q-3-4-4-8q7 3 14 0q-1 4-4 8q9 5 9 15t-12 10t-12-10t9-15ZM12 76q-3-4-4-8q7 3 14 0q-1 4-4 8q9 5 9 15t-12 10t-12-10t9-15Z",
      inner: "M10 24.5h10M10 76.5h10M8 38q3-3 7 0t8 0M8 90q3-3 7 0t8 0",
    }),
  },
  aggression: {
    wash: "#e0682f",
    draw: (random) => ({
      thin: burst(random, 21, 32, 22, 38, 12) + burst(random, 9, 90, 20, 34, 12),
      shapes: burst(random, 21, 32, 11, 21, 11) + burst(random, 9, 90, 10, 19, 11),
      inner: `${circle(21, 32, 6)}${circle(9, 90, 5)}M16 30l5 2l-1 5M21 32l4-3M5 88l4 2l3-3M9 90v4`,
    }),
  },
  construction: {
    wash: "#d2502a",
    draw: (random) => ({
      thin: Array.from({ length: 12 }, (_, i) => `M${n(1.5 + i * 2.6)} ${n(random() * 6)}V${n(50 + random() * 26)}`).join(""),
      shapes: "M17 118L19 30H25L27 118ZM2 27L30 20V26L2 33ZM19 12H25V22H19ZM2 60H13V72H2Z",
      inner: "M19 34L25 46L18.5 58L26 72L18 86L26.5 100L17 114M25 34L19 46L25.5 58L18 72L26 86L17.5 100L27 114M7.5 32V60M2 66H13M7.5 60V72M7 26L11 30.500L16 24L21 28L26 21.5",
    }),
  },
  mobilization: {
    wash: "#1d5a70",
    draw: (random) => ({
      dots: scatter(random, 26, 8)
        .map(([x, y]) => star(x, y, 0.9 + random() * 1.3))
        .join(""),
      shapes: "M19 45Q19 58 31 63V53Q26 51 24 44ZM10 95Q10 108 0 113V103Q5 101 5 95ZM21 8L29 28L21 47L13 28ZM9 60L17 79L9 97L1 79Z",
      inner: "M21 17L25 28L21 38L17 28ZM9 69L13 79L9 88L5 79ZM20 52L25 49M24 58L28 53M9 102L5 99M5 109L2 103",
    }),
  },
  zeal: {
    wash: "#e8772e",
    draw: () => ({
      thin: Array.from({ length: 8 }, (_, i) => `M${n(i * 4.6)} 118q-4-15 0-30t0-30t0-30t0-30`).join(""),
      shapes: "M17 22Q31 48 28 72Q25 90 15 91Q3 89 3 70Q4 58 10 50Q11 58 14 60Q19 42 17 22Z",
      inner: "M16 58Q23 68 20 79Q17 84 14 83Q9 79 10 71Q13 72 14 74Q17 66 16 58Z",
    }),
  },
  wisdom: {
    wash: "#6f58a8",
    draw: () => ({
      thin: Array.from({ length: 12 }, (_, i) => circle(W / 2, H / 2, 16 + i * 4.5)).join(""),
      shapes: "M1 59Q15.5 37 30 59Q15.5 81 1 59Z",
      inner: circle(W / 2, H / 2, 6.5) + circle(W / 2, H / 2, 2.2),
    }),
  },
  mandate: {
    wash: "#8a4fb0",
    draw: () => ({
      thin: Array.from({ length: 28 }, (_, i) => {
        const [x, y] = [Math.cos((i / 14) * Math.PI), Math.sin((i / 14) * Math.PI)];
        return `M${n(W / 2 + 15 * x)} ${n(H / 2 + 15 * y)}L${n(W / 2 + 75 * x)} ${n(H / 2 + 75 * y)}`;
      }).join(""),
      shapes: circle(W / 2, H / 2, 12),
      inner: circle(W / 2, H / 2, 8.5) + star(W / 2, H / 2, 6),
    }),
  },
  event: { wash: "#3d4483" },
};

const blotch = (id: string, seed: number) =>
  `<filter id="${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="${seed}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4.5 0 0 0 -1.8"/><feComposite in="SourceGraphic" operator="in"/></filter>`;

mkdirSync("public/suits", { recursive: true });
for (const [suit, { wash, draw }] of Object.entries(PANELS)) {
  const random = mulberry32(suit.length);
  const color = SUIT_COLORS[suit];
  const spatter = (w: number, h: number, count: number) =>
    `<path fill="#fff" opacity=".5" d="${scatter(random, count, 4, w, h)
      .map(([x, y]) => circle(x, y, 0.3 + random() * 0.6))
      .join("")}"/>`;
  const { thin = "", dots = "", shapes = "", inner = "" } = draw?.(random) ?? {};
  const panel = `<g filter="url(#rough)"><svg x="59" y="4" width="28" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path fill="${color}" d="M0 0H${W}V${H}H0Z"/><path fill="${wash}" filter="url(#b)" opacity=".85" d="M0 0H${W}V${H}H0Z"/>
<g fill="none" stroke="#fff" stroke-linejoin="round" stroke-linecap="round"><path stroke-width=".8" d="${thin}"/><path fill="#fff" stroke="none" d="${dots}"/><path fill="${color}" stroke-width="1.6" d="${shapes}"/><path stroke-width="1.2" d="${inner}"/></g>${spatter(W, H, 12)}</svg></g>`;
  writeFileSync(
    `public/suits/${suit}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 126" preserveAspectRatio="none"><defs>${blotch("a", 4)}${blotch("b", 11)}<filter id="rough" x="-.1" y="-.1" width="1.2" height="1.2"><feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.5"/></filter></defs>
<path fill="#fff" d="M26 0H90V126H26Z"/><path fill="${color}" d="M0 0H26.400V126H0Z"/><path fill="${wash}" filter="url(#a)" opacity=".6" d="M0 0H26.400V126H0Z"/>${spatter(26, 126, 10)}
${draw ? panel : ""}</svg>\n`,
  );
}
