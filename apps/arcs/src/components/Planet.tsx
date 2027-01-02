import { rad } from "./arrange.ts";
import { mulberry32 } from "kit/rng.ts";
import { memo, useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const KINDS = ["bands", "craters", "cracks", "plates", "storms"] as const;

/** A planet drawn in ink like the printed map's, `r` around (`cx`, `cy`) in `color`: a sketchy outline, a surface by `seed` in `accent`, stippled shade, and maybe rings, a bite broken off, a belt of rocks or up to 2 moons. */
export const Planet = memo(function Planet({ seed, cx, cy, r, color, accent = color }: { seed: number; cx: number; cy: number; r: number; color: string; accent?: string }) {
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
  } else if (kind === "storms") {
    // swirls, each a squashed spiral, among a few bands
    const tilt = between(-0.3, 0.3);
    for (let i = 0; i < between(2, 4); i++) {
      const [x, y, R, turns, squash, way] = [between(-0.5, 0.5) * r, between(-0.6, 0.6) * r, between(r / 6, r / 3), between(1.5, 3), between(0.45, 0.7), rng() < 0.5 ? 1 : -1];
      lines.push(
        `M${Array.from({ length: 60 }, (_, j) => {
          const t = (j / 59) * turns * 2 * Math.PI;
          const k = (R * j) / 59;
          const [px, py] = [k * Math.cos(way * t), k * Math.sin(way * t) * squash];
          return `${(x + px - py * tilt).toFixed(1)},${(y + py + px * tilt).toFixed(1)}`;
        }).join("L")}`,
      );
    }
    for (let y = -r; y < r; y += between(r / 5, r / 3)) lines.push(`M${-r},${(y - r * tilt).toFixed(1)}Q0,${(y + between(-r, r) * 0.15).toFixed(1)} ${r},${(y + r * tilt).toFixed(1)}`);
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
  // at most one of rings, a bite or a belt, and moons unless there's a belt
  const extra = rng();
  const ring = extra < 0.25 ? { tilt: between(-25, 25), rx: r * between(1.5, 1.9), ry: r * between(0.22, 0.4), n: 1 + Math.floor(rng() * 3) } : null;
  const bite = extra >= 0.25 && extra < 0.45 ? { t: rng() * 2 * Math.PI, R: r * between(0.35, 0.55) } : null;
  const belt = extra >= 0.45 && extra < 0.65 ? { tilt: between(-25, 25), rx: r * between(1.4, 1.8), ry: r * between(0.25, 0.45) } : null;
  const rocks = belt
    ? Array.from({ length: Math.round(r * 1.2) }, () => {
        const [t, k] = [rng() * 2 * Math.PI, between(0.85, 1.15)];
        return { x: belt.rx * k * Math.cos(t), y: belt.ry * k * Math.sin(t), R: between(0.6, 2.6) };
      })
    : [];
  const chips = bite
    ? Array.from({ length: 6 + Math.floor(rng() * 5) }, () => {
        const [t, d] = [bite.t + between(-0.5, 0.5), r + bite.R * between(0.1, 1.4)];
        return { x: d * Math.cos(t), y: d * Math.sin(t), R: between(r / 30, r / 10) };
      })
    : [];
  const start = rng() * 2 * Math.PI;
  const moons = Array.from({ length: belt ? 0 : Math.floor(rng() * 3) }, (_, i) => ({ t: start + (i * 2 * Math.PI) / 3 + between(-0.4, 0.4), R: between(r / 12, r / 6), d: between(1.3, 2.2) }));
  const biteAt = bite && [(r + bite.R * 0.35) * Math.cos(bite.t), (r + bite.R * 0.35) * Math.sin(bite.t)];
  const bitePath = bite && loop(biteAt![0], biteAt![1], bite.R, 0.12);
  // a ring's far half, but for where the planet hides it. A mask did this until someone's browser ignored it
  const back = (tilt: number, rx: number, ry: number) => {
    const c = Math.sqrt((r * r - ry * ry) / (rx * rx - ry * ry));
    const [x, y] = [rx * c, -ry * Math.sqrt(1 - c * c)];
    return <path d={`M${-rx},0A${rx} ${ry} 0 0 1 ${-x},${y}M${x},${y}A${rx} ${ry} 0 0 1 ${rx},0`} transform={`rotate(${tilt})`} />;
  };
  const front = (tilt: number, rx: number, ry: number) => <path d={`M${-rx},0A${rx} ${ry} 0 0 0 ${rx},0`} transform={`rotate(${tilt})`} />;
  return (
    <g transform={`translate(${cx} ${cy})`} stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none">
      <clipPath id={id}>
        <circle r={r} />
      </clipPath>
      <mask id={`${id}-bite`} maskUnits="userSpaceOnUse" x={-3 * r} y={-3 * r} width={6 * r} height={6 * r}>
        <rect x={-3 * r} y={-3 * r} width={6 * r} height={6 * r} fill="white" />
        {bitePath && <path d={bitePath} fill="black" />}
      </mask>
      <mask id={`${id}-moons`} maskUnits="userSpaceOnUse" x={-3 * r} y={-3 * r} width={6 * r} height={6 * r}>
        <rect x={-3 * r} y={-3 * r} width={6 * r} height={6 * r} fill="white" />
        {moons.map(({ t, R, d }, i) => (
          <circle key={i} cx={(r + R * d) * Math.cos(t)} cy={(r + R * d) * Math.sin(t)} r={R} fill="black" />
        ))}
      </mask>
      {ring &&
        Array.from({ length: ring.n }, (_, i) => (
          <g key={`rb${i}`} strokeWidth={1} mask={`url(#${id}-moons)`}>
            {back(ring.tilt, ring.rx * (1 + i * 0.08), ring.ry * (1 + i * 0.08))}
          </g>
        ))}
      {rocks
        .filter((k) => k.y * Math.cos(rad(belt?.tilt ?? 0)) < 0)
        .map((k) => ({ ...k, d: loop(k.x, k.y, k.R, 0.2) }))
        .filter((k) => Math.hypot(k.x, k.y) > r + k.R)
        .map((k, i) => (
          <path key={`kb${i}`} d={k.d} transform={`rotate(${belt!.tilt})`} strokeWidth={0.7} />
        ))}
      <g mask={`url(#${id}-bite)`}>
        <circle r={r} fill={accent} stroke="none" opacity={0.16} />
        <g clipPath={`url(#${id})`} strokeWidth={0.8} opacity={0.75}>
          <path d={hatch.join("")} strokeWidth={0.5} opacity={0.6} />
          <path d={lines.join("")} stroke={accent} />
          <path d={dots.map(([x, y]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`).join("")} strokeWidth={1.6} />
        </g>
        <path d={loop(0, 0, r, 0.012)} strokeWidth={1.4} />
        <path d={loop(0.6, -0.4, r * 1.005, 0.015)} strokeWidth={0.6} opacity={0.6} />
      </g>
      {bitePath && (
        <g clipPath={`url(#${id})`}>
          <path d={bitePath} strokeWidth={1.2} />
        </g>
      )}
      {chips.map((k, i) => (
        <path key={`c${i}`} d={loop(k.x, k.y, k.R, 0.25)} strokeWidth={0.9} />
      ))}
      {ring &&
        Array.from({ length: ring.n }, (_, i) => (
          <g key={`rf${i}`} strokeWidth={1} mask={`url(#${id}-moons)`}>
            {front(ring.tilt, ring.rx * (1 + i * 0.08), ring.ry * (1 + i * 0.08))}
          </g>
        ))}
      {rocks
        .filter((k) => k.y * Math.cos(rad(belt?.tilt ?? 0)) >= 0)
        .map((k, i) => (
          <path key={`kf${i}`} d={loop(k.x, k.y, k.R, 0.2)} transform={`rotate(${belt!.tilt})`} strokeWidth={0.7} />
        ))}
      {moons.map(({ t, R, d }, i) => (
        <path key={`m${i}`} d={loop((r + R * d) * Math.cos(t), (r + R * d) * Math.sin(t), R, 0.03)} strokeWidth={1} />
      ))}
    </g>
  );
});

const images = new Map<string, string>();

/** A planet as one cached image: the browser paints it once instead of its paths, clips and masks on every pan. */
export function PlanetImage({ seed, cx, cy, r, color, accent = color }: { seed: number; cx: number; cy: number; r: number; color: string; accent?: string }) {
  const half = 2.4 * r;
  const key = `${seed} ${r} ${color} ${accent}`;
  let href = images.get(key);
  if (!href) {
    const svg = renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`} width={4 * half} height={4 * half}>
        <Planet seed={seed} cx={0} cy={0} r={r} color={color} accent={accent} />
      </svg>,
    );
    href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    images.set(key, href);
  }
  return <image href={href} x={cx - half} y={cy - half} width={2 * half} height={2 * half} className="pointer-events-none" />;
}
