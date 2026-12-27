import { useEffect, useSyncExternalStore } from "react";
import { mix, noise, Wash } from "./Map";
import { PlanetImage } from "./Planet";
import { FIELDS, RESOURCE_COLORS, STAR } from "./Resource";

/** A number in [0, 1) by `i` and `k`, as the map scatters its stars and clouds. */
const hash = (i: number, k: number) => noise(i * 59.9 + k * 17.3);

/** One planet of each resource, each `[resource, x, y, r, seed]`: `x` and `y` as fractions of the window, toward its corners, and `r` of its shorter side. */
const PLANETS: [string, number, number, number, number][] = [
  ["material", 0.23, 0.34, 0.11, 3],
  ["relic", 0.86, 0.16, 0.075, 11],
  ["weapon", 0.86, 0.82, 0.13, 7],
  ["fuel", 0.13, 0.84, 0.07, 14],
  ["psionic", 0.72, 0.45, 0.04, 21],
];

/** The nebula's paints. */
const PIGMENTS = ["#a99fd0", "#5f78d0", "#c070b0", "#0c0a1c", "#62b0c0"];

/** The nebula's filter, as wet paint dries: ragged washes, pigment pooled at each one's edge, some of it rinsed away, and the rest settled into the paper's grain. */
const WATERCOLOR = `
  <feTurbulence type="fractalNoise" baseFrequency="0.007" numOctaves="6" seed="3" result="warp"/>
  <feDisplacementMap in="SourceGraphic" in2="warp" scale="260" xChannelSelector="R" yChannelSelector="G"/>
  <feGaussianBlur stdDeviation="1.2" result="torn"/>
  <feGaussianBlur in="torn" stdDeviation="22" result="soft"/>
  <feComposite in="torn" in2="soft" operator="arithmetic" k2="1.5" k3="-0.8" result="pooled"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="8"/>
  <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.5 0 0 0 -1.3" result="rinse"/>
  <feComposite in="pooled" in2="rinse" operator="in" result="rinsed"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="7"/>
  <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.2 0 0 0 0.25" result="grain"/>
  <feComposite in="rinsed" in2="grain" operator="in"/>`;

/** The window's size, to the nearest 200 pixels, so a resize redraws the sky only now and then. */
const size = () => [innerWidth, innerHeight].map((v) => Math.max(400, Math.round(v / 200) * 200)).join(" ");
const resized = (f: () => void) => {
  addEventListener("resize", f);
  return () => removeEventListener("resize", f);
};

/** A sky `w` by `h`: its planets, scattered stars, and a nebula as along the map's gates, blots of paint on a sweeping band. */
const sky = (w: number, h: number) => ({
  planets: PLANETS.map(([r, x, y, s, seed]) => [r, x * w, y * h, s * Math.min(w, h), seed] as const),
  stars: Array.from({ length: Math.round((w * h) / 23000) }, (_, i) => [hash(i, 1) * w, hash(i, 2) * h, 5 + 7 * hash(i, 3)]),
  clouds: Array.from({ length: 40 }, (_, i): [number, number, number, string, number] => {
    const t = i / 39;
    const [x, y] = [-100 + t * (w + 200), h * (0.85 - 0.6 * t) + 120 * Math.sin(t * 5) + (hash(i, 4) - 0.5) * 220];
    return [x, y, 50 + 110 * hash(i, 5), PIGMENTS[i % PIGMENTS.length], 0.13];
  }),
});

/** How many mounted pages ask for the sky. `_app` draws it, so it stays put from one page to the next. */
let wanted = 0;
const listeners = new Set<() => void>();
const want = (f: () => void) => (listeners.add(f), () => listeners.delete(f));

/** Shows the sky behind the page while `on`. */
export function useSky(on = true) {
  useEffect(() => {
    if (!on) return;
    wanted++;
    listeners.forEach((f) => f());
    return () => {
      wanted--;
      listeners.forEach((f) => f());
    };
  }, [on]);
}

/** A sky behind a page's panel, drawn from the map's pieces: its planets in their colors, its nebula and its stars. */
export function Sky() {
  // its images are data URIs whose floats differ between the server and the browser
  const key = useSyncExternalStore(resized, size, () => null);
  const on = useSyncExternalStore(
    want,
    () => wanted > 0,
    () => false,
  );
  if (key === null || !on) return null;
  const [w, h] = key.split(" ").map(Number);
  const { planets, stars, clouds } = sky(w, h);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className={`pointer-events-none fixed inset-0 -z-10 size-full animate-[fade_1.5s]`} aria-hidden>
      <defs>
        {planets.map(([r]) => (
          <radialGradient key={r} id={`sky-${r}`}>
            <stop offset={0} stopColor={mix(FIELDS[r], RESOURCE_COLORS[r], 0.5)} stopOpacity={0.45} />
            <stop offset={0.4} stopColor={RESOURCE_COLORS[r]} stopOpacity={0.15} />
            <stop offset={1} stopColor={RESOURCE_COLORS[r]} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      <Wash id={`sky ${key}`} clip={`M0,0H${w}V${h}H0Z`} blots={clouds} filter={WATERCOLOR} />
      {stars.map(([x, y, size], i) => {
        const hollow = i % 3 === 0;
        return (
          <path
            key={i}
            d={STAR}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size / 176).toFixed(3)}) translate(-112 -144)`}
            fill={hollow ? "none" : "white"}
            stroke={hollow ? "white" : undefined}
            strokeWidth={0.8}
            vectorEffect="non-scaling-stroke"
            opacity={0.5}
            className={i % 7 === 0 ? "motion-safe:animate-pulse" : undefined}
            style={i % 7 === 0 ? { animationDelay: `${-hash(i, 6) * 2}s` } : undefined}
          />
        );
      })}
      {planets.map(([r, x, y, size, seed], i) => (
        <g key={r} className="motion-safe:animate-[drift_24s_ease-in-out_infinite]" style={{ animationDelay: `${-i * 5}s` }}>
          <circle cx={x} cy={y} r={size * 3.2} fill={`url(#sky-${r})`} />
          <PlanetImage seed={seed} cx={x} cy={y} r={size} color={RESOURCE_COLORS[r]} accent={FIELDS[r]} />
        </g>
      ))}
    </svg>
  );
}
