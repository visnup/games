import { useEffect, useRef, useState } from "react";
import type { Game } from "../game.ts";
import { cluster, isGate, name, RESOURCES, SLOTS, SYSTEMS, TYPE } from "../map.ts";
import { place } from "../describe.ts";
import { Building, Icon, Resource } from "./Resource";

export const SEATS = ["#ef6f4f", "#3fb8af", "#f2b134", "#e8e6e3"];
export const SEAT_NAMES = ["Red", "Teal", "Gold", "White"];

/** The radii of the supply's hole, the gates' ring and the planets' ring. */
const [HOLE, GATES, RIM] = [92, 168, 312];
/** The space between systems, and a crack between touching systems that aren't adjacent. */
const [GAP, CRACK] = [3, 9];
/** Each planet's fill by its resource, sampled from the wedges of arcs-ttpg's map.jpg. */
const FILLS: Record<string, string> = { weapon: "#42240c", fuel: "#3c330a", material: "#301921", relic: "#354542", psionic: "#3e3044" };
/** A building's size in pixels, as on a player board: 26 by 24 in its 224-wide view, 240px across. */
const CITY = [26, 24].map((v) => (v * 240) / 224);

/**
 * Where each system sits: each cluster in play is a slice of the ring, clockwise from the top. Its
 * gate is the slice's inner part, around the supply, and its planets split the outer part in three.
 * The ring stretches into an ellipse toward the shape of its area.
 */
function layout(clusters: number[], aspect: number) {
  const step = 360 / clusters.length;
  const [sx, sy] = [Math.min(Math.max(aspect, 1), 1.6), Math.min(Math.max(1 / aspect, 1), 1.6)];
  const point = (r: number, a: number) => [sx * r * Math.cos((a * Math.PI) / 180), sy * r * Math.sin((a * Math.PI) / 180)].map((v) => +v.toFixed(2));
  /** The system's angles and radii: from a0 to a1 degrees, from r0 to r1. */
  const span = (s: number) => {
    const k = s % 4;
    const a = -90 - step / 2 + clusters.indexOf(cluster(s)) * step;
    return k ? { a0: a + ((k - 1) * step) / 3, a1: a + (k * step) / 3, r0: GATES, r1: RIM } : { a0: a, a1: a + step, r0: HOLE, r1: GATES };
  };
  /** The system's outline, a gap's width inside its span. */
  const wedge = (s: number) => {
    const { a0, a1, r0, r1 } = span(s);
    const [i0, i1] = [r0 + GAP / 2, r1 - GAP / 2];
    const da = (r: number) => (GAP / 2 / r) * (180 / Math.PI);
    const large = a1 - a0 > 180 ? 1 : 0;
    const [o0, o1, n0, n1] = [point(i1, a0 + da(i1)), point(i1, a1 - da(i1)), point(i0, a1 - da(i0)), point(i0, a0 + da(i0))];
    return `M${o0}A${sx * i1} ${sy * i1} 0 ${large} 1 ${o1}L${n0}A${sx * i0} ${sy * i0} 0 ${large} 0 ${n1}Z`;
  };
  /** A point along the middle of the system, `f` of the way out from its inner edge. */
  const at = (s: number, f: number) => {
    const { a0, a1, r0, r1 } = span(s);
    return point(r0 + f * (r1 - r0), (a0 + a1) / 2);
  };
  /** Where a `w` by `h` box sits in the middle of the system, against its outer edge. */
  const edge = (s: number, w: number, h: number) => {
    const { a0, a1, r1 } = span(s);
    const [x, y] = point(r1 - GAP, (a0 + a1) / 2);
    const [ux, uy] = [x / Math.hypot(x, y), y / Math.hypot(x, y)];
    const e = (Math.abs(ux) * w + Math.abs(uy) * h) / 2 + 3;
    return [x - ux * e, y - uy * e];
  };
  return { span, wedge, at, edge, point, sx, sy };
}

/** The map: systems as slices of a ring, buildings and ships by seat. `lit` systems glow, and clicking one picks it. */
export function Map({ game, lit, picked, onPick }: { game: Game; lit: Set<number>; picked: (number | null)[]; onPick: (s: number) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState([1, 1]);
  useEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => el.clientHeight && setSize([el.clientWidth, el.clientHeight]));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const clusters = [0, 1, 2, 3, 4, 5].filter((c) => !game.setup.blocked.includes(c));
  const { span, wedge, at, edge, point, sx, sy } = layout(clusters, size[0] / size[1]);
  const [w, h] = [2 * (sx * RIM + 4), 2 * (sy * RIM + 4)];
  const px = Math.min(size[0] / w, size[1] / h);
  // ships about 14px across at most
  const pieces = Math.min(Math.max(1 / px, 0.8), 1.5);
  const shown = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !game.blocked[s]);
  // touching systems that aren't adjacent: a planet and the next cluster's first planet, and neighboring gates
  const cracks = clusters.flatMap((c, j) => {
    const next = clusters[(j + 1) % clusters.length];
    if (next === c) return [];
    return [
      [c * 4 + 3, next * 4 + 1],
      [c * 4, next * 4],
    ].filter(([a, b]) => !game.adj[a].includes(b));
  });
  return (
    <svg ref={ref} viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} className="map size-full" role="img" aria-label="The map">
      <Supply game={game} scale={Math.min(Math.max(22 / (24 * px), 1), 1.3)} />
      {shown.map((s) => {
        const control = game.controller(s);
        const gate = isGate(s);
        const [x, y] = at(s, gate ? 0.3 : 0.45);
        const [tx, ty] = gate ? edge(s, 24, 19) : edge(s, 22, 22);
        return (
          <g key={s} className="cursor-pointer" data-system={name(s)} onClick={() => onPick(s)}>
            <path d={wedge(s)} fill={TYPE[s] ? FILLS[TYPE[s]!] : "#17142f"}>
              {control !== null && <title>{`${SEAT_NAMES[control]} controls ${place(s)}`}</title>}
            </path>
            {(lit.has(s) || picked.includes(s)) && <path d={wedge(s)} className={`pointer-events-none ${picked.includes(s) ? "fill-white/25" : "animate-pulse fill-white/15"}`} />}
            {gate ? (
              <g transform={`translate(${tx} ${ty}) scale(1.2)`}>
                <rect x={-10} y={-8} width={20} height={16} rx={8} fill="#14112a" className="stroke-white/15" />
                <text y={3.5} textAnchor="middle" className="fill-white/60 text-[9.5px]">
                  {cluster(s) + 1}
                </text>
              </g>
            ) : (
              <Resource r={TYPE[s]!} x={tx - 11} y={ty - 11} width={22} height={22} />
            )}
            <g transform={`translate(${x} ${y}) scale(${1 / px})`}>
              {Array.from({ length: SLOTS[s] }, (_, i) => {
                const b = game.buildings[s][i];
                const bx = (i - (SLOTS[s] - 1) / 2) * (CITY[0] + 2) - CITY[0] / 2;
                if (!b) return <Building key={i} kind="city" x={bx} y={-CITY[1]} width={CITY[0]} height={CITY[1]} opacity={0.6} />;
                return <Building key={i} kind={b.kind} color={SEATS[b.owner]} x={bx} y={-CITY[1]} width={CITY[0]} height={CITY[1]} opacity={b.damaged ? 0.45 : 1} />;
              })}
            </g>
            <g transform={`translate(${x} ${y}) scale(${pieces})`}>
              <Ships game={game} s={s} y={SLOTS[s] ? 10 : 0} control={control} />
            </g>
          </g>
        );
      })}
      {cracks.map(([a, b]) => {
        const { a1, r0, r1 } = span(a);
        const [[x1, y1], [x2, y2]] = [point(r0, a1), point(r1, a1)];
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0c0a1c" strokeWidth={CRACK} strokeLinecap="round" className="pointer-events-none" />;
      })}
    </svg>
  );
}

/** The supply's resources in a ring at the map's center, a count under each, scaled up by `scale` so a small map keeps them legible. */
function Supply({ game, scale }: { game: Game; scale: number }) {
  return (
    <g aria-label="Supply" transform={`scale(${scale})`}>
      <text y={4} textAnchor="middle" className="label fill-white/35 text-[9px]">
        Supply
      </text>
      {RESOURCES.map((r, i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        const [x, y] = [50 * Math.cos(a), 50 * Math.sin(a)];
        const k = game.supply[r];
        return (
          <g key={r} transform={`translate(${x} ${y})`} opacity={k ? 1 : 0.35} data-tip={`${k} ${r} in the supply`}>
            <Resource r={r} x={-12} y={-17} width={24} height={24} />
            <text y={18} textAnchor="middle" className="fill-white text-[12px] font-bold">
              {k}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Each seat's ships in `s`, a count beside each icon: filled for fresh, a broken link for damaged. Two to a row. The controller's fresh ships are underlined. */
function Ships({ game, s, y, control }: { game: Game; s: number; y: number; control: number | null }) {
  const items = game.players.flatMap((p) =>
    [
      ["ship", game.fresh[s][p.seat]],
      ["broken", game.damaged[s][p.seat]],
    ].flatMap(([kind, k]) => (k ? [{ seat: p.seat, kind: kind as string, k: k as number }] : [])),
  );
  return (
    <>
      {items.map(({ seat, kind, k }, i) => {
        const row = Math.floor(i / 2);
        const inRow = Math.min(2, items.length - row * 2);
        const x = ((i % 2) - (inRow - 1) / 2) * 26;
        return (
          <g key={`${seat}${kind}`} transform={`translate(${x} ${y + row * 14 - (items.length > 2 ? 4 : 0)})`}>
            <Icon name={kind} color={SEATS[seat]} field={kind === "ship" ? SEATS[seat] : "none"} x={-12} y={-7} width={14} height={14} />
            <text x={3} y={4} className="fill-white text-[11px] font-bold">
              {k}
            </text>
            {kind === "ship" && seat === control && <rect x={-12} y={8} width={24} height={3} rx={1.5} fill={SEATS[seat]} />}
          </g>
        );
      })}
    </>
  );
}
