import { mulberry32 } from "kit/rng.ts";
import { useId } from "react";

const KINDS = ["bands", "craters", "cracks", "plates"] as const;

/** A planet drawn in ink like the printed map's, `r` around (`cx`, `cy`) in `color`: a sketchy outline, a surface by `seed`, stippled shade and 0 to 2 moons. */
export function Planet({ seed, cx, cy, r, color }: { seed: number; cx: number; cy: number; r: number; color: string }) {
  const id = useId();
  const rng = mulberry32(seed * 7919 + 1);
  const between = (a: number, b: number) => a + (b - a) * rng();
  const kind = KINDS[seed % KINDS.length];
  // a closed wobbly loop of radius `R` around (x, y)
  const loop = (x: number, y: number, R: number, wobble: number) => {
    const phase = [rng(), rng(), rng()].map((p) => p * 2 * Math.PI);
    const n = Math.max(12, Math.round(R));
    return `M${Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * 2 * Math.PI;
      const k = R * (1 + wobble * (Math.sin(3 * t + phase[0]) + 0.6 * Math.sin(5 * t + phase[1]) + 0.3 * Math.sin(11 * t + phase[2])));
      return `${(x + k * Math.cos(t)).toFixed(1)},${(y + k * Math.sin(t)).toFixed(1)}`;
    }).join("L")}Z`;
  };
  const lines: string[] = [];
  if (kind === "bands") {
    const tilt = between(-0.4, 0.4);
    for (let y = -r; y < r; y += between(r / 14, r / 6)) {
      const [a, f, p] = [between(1, r / 12), between(2, 5), rng() * 6];
      lines.push(
        `M${Array.from({ length: 25 }, (_, i) => {
          const x = -r + (i / 24) * 2 * r;
          return `${x.toFixed(1)},${(y + x * tilt + a * Math.sin((f * x) / r + p)).toFixed(1)}`;
        }).join("L")}`,
      );
    }
  } else if (kind === "craters") {
    for (let i = 0; i < between(6, 12); i++) {
      const [d, t, R] = [Math.sqrt(rng()) * r * 0.8, rng() * 2 * Math.PI, between(r / 14, r / 4)];
      lines.push(loop(d * Math.cos(t), d * Math.sin(t), R, 0.06), loop(d * Math.cos(t) + R * 0.15, d * Math.sin(t) + R * 0.15, R * 0.7, 0.1));
    }
  } else if (kind === "cracks") {
    for (let i = 0; i < between(4, 8); i++) {
      let [x, y, a] = [between(-r, r) * 0.7, between(-r, r) * 0.7, rng() * 2 * Math.PI];
      const pts = [`${x.toFixed(1)},${y.toFixed(1)}`];
      for (let j = 0; j < 10; j++) {
        a += between(-0.8, 0.8);
        x += Math.cos(a) * r * 0.12;
        y += Math.sin(a) * r * 0.12;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        if (rng() < 0.25) {
          const b = a + between(0.6, 1.4) * (rng() < 0.5 ? -1 : 1);
          lines.push(`M${x.toFixed(1)},${y.toFixed(1)}L${(x + Math.cos(b) * r * 0.2).toFixed(1)},${(y + Math.sin(b) * r * 0.2).toFixed(1)}`);
        }
      }
      lines.push(`M${pts.join("L")}`);
    }
  } else {
    for (let i = 0; i < between(3, 6); i++) {
      const [d, t] = [Math.sqrt(rng()) * r * 0.7, rng() * 2 * Math.PI];
      lines.push(loop(d * Math.cos(t), d * Math.sin(t), between(r / 6, r / 2.5), 0.18));
    }
  }
  // stipple, thicker toward the shaded side
  const shade = rng() * 2 * Math.PI;
  const dots = Array.from({ length: Math.round(r * 14) }, () => {
    const [d, t] = [Math.sqrt(rng()) * r, rng() * 2 * Math.PI];
    return [d * Math.cos(t), d * Math.sin(t), Math.cos(t - shade) * (d / r)] as const;
  }).filter(([, , lit]) => rng() < 0.05 + 0.95 * Math.max(0, lit) ** 1.5);
  // hatching across the shaded side, each stroke shorter toward the lit side
  const hatch = Array.from({ length: Math.round(r / 2.2) }, (_, i) => {
    const o = -r + ((i + 0.5) / Math.round(r / 2.2)) * 2 * r;
    const half = Math.sqrt(Math.max(0, r * r - o * o));
    const [ux, uy] = [Math.cos(shade), Math.sin(shade)];
    const from = half * between(0.1, 0.5);
    return `M${(ux * from - uy * o).toFixed(1)},${(uy * from + ux * o).toFixed(1)}L${(ux * half - uy * o).toFixed(1)},${(uy * half + ux * o).toFixed(1)}`;
  });
  const start = rng() * 2 * Math.PI;
  const moons = Array.from({ length: Math.floor(rng() * 3) }, (_, i) => ({ t: start + (i * 2 * Math.PI) / 3 + between(-0.4, 0.4), R: between(r / 12, r / 6), d: between(1.3, 2.2) }));
  return (
    <g transform={`translate(${cx} ${cy})`} stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none">
      <clipPath id={id}>
        <circle r={r} />
      </clipPath>
      <circle r={r} fill={color} stroke="none" opacity={0.1} />
      <g clipPath={`url(#${id})`} strokeWidth={0.8} opacity={0.75}>
        {hatch.map((d, i) => (
          <path key={`h${i}`} d={d} strokeWidth={0.5} opacity={0.6} />
        ))}
        {lines.map((d, i) => (
          <path key={i} d={d} />
        ))}
        {dots.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.8} fill={color} stroke="none" />
        ))}
      </g>
      <path d={loop(0, 0, r, 0.012)} strokeWidth={1.4} />
      <path d={loop(0.6, -0.4, r * 1.005, 0.015)} strokeWidth={0.6} opacity={0.6} />
      {moons.map(({ t, R, d }, i) => (
        <path key={`m${i}`} d={loop((r + R * d) * Math.cos(t), (r + R * d) * Math.sin(t), R, 0.03)} strokeWidth={1} />
      ))}
    </g>
  );
}
