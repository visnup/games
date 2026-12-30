import { useEffect, useSyncExternalStore } from "react";
import { mix, noise, PIGMENTS, Wash } from "./Map";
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
  // Safari repaints a whole SVG for each frame of anything that moves in it, so what moves gets an SVG of its own
  const part = (x: number, y: number, r: number) => ({
    viewBox: [x - r, y - r, 2 * r, 2 * r].join(" "),
    style: { left: `${((x - r) / w) * 100}%`, top: `${((y - r) / h) * 100}%`, width: `${((2 * r) / w) * 100}%` },
  });
  const star = ([x, y, size]: number[], i: number) => {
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
      />
    );
  };
  // the planets are see-through
  const clear = stars.map((s, i) => [s, i] as const).filter(([[x, y, size]]) => !planets.some(([, px, py, r]) => Math.hypot(x - px, y - py) < r + size));
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 animate-[fade_1.5s] overflow-hidden [container-type:size]" aria-hidden>
      <div className="absolute top-1/2 left-1/2 -translate-1/2" style={{ width: `max(100cqw, ${(100 * w) / h}cqh)`, aspectRatio: `${w} / ${h}` }}>
        <svg viewBox={`0 0 ${w} ${h}`} className="absolute size-full">
          <Wash id={`sky ${key}`} clip={`M0,0H${w}V${h}H0Z`} blots={clouds} k={1} />
          {clear.filter(([, i]) => i % 7).map(([s, i]) => star(s, i))}
        </svg>
        {clear
          .filter(([, i]) => i % 7 === 0)
          .map(([s, i]) => {
            const { viewBox, style } = part(s[0], s[1], s[2]);
            return (
              <svg key={i} viewBox={viewBox} className="absolute motion-safe:animate-pulse" style={{ ...style, animationDelay: `${-hash(i, 6) * 2}s` }}>
                {star(s, i)}
              </svg>
            );
          })}
        {planets.map(([r, x, y, size, seed], i) => {
          const { viewBox, style } = part(x, y, size * 3.2);
          return (
            <svg key={r} viewBox={viewBox} className="absolute motion-safe:animate-[drift_24s_ease-in-out_infinite]" style={{ ...style, animationDelay: `${-i * 5}s` }}>
              <radialGradient id={`sky-${r}`}>
                <stop offset={0} stopColor={mix(FIELDS[r], RESOURCE_COLORS[r], 0.5)} stopOpacity={0.45} />
                <stop offset={0.4} stopColor={RESOURCE_COLORS[r]} stopOpacity={0.15} />
                <stop offset={1} stopColor={RESOURCE_COLORS[r]} stopOpacity={0} />
              </radialGradient>
              <circle cx={x} cy={y} r={size * 3.2} fill={`url(#sky-${r})`} />
              <PlanetImage seed={seed} cx={x} cy={y} r={size} color={RESOURCE_COLORS[r]} accent={FIELDS[r]} />
            </svg>
          );
        })}
      </div>
    </div>
  );
}
