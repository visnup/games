import { useEffect, useRef, useState } from "react";
import type { Game } from "../game.ts";
import { cluster, isGate, name, RESOURCES, SLOTS, SYSTEMS, TYPE } from "../map.ts";
import { Building, Icon, Resource } from "./Resource";

export const SEATS = ["#ef6f4f", "#3fb8af", "#f2b134", "#e8e6e3"];
export const SEAT_NAMES = ["Red", "Teal", "Gold", "White"];

/**
 * Where each system sits: the clusters in play spread evenly around a ring, each gate inside and its
 * planets along the rim, clockwise. Fewer clusters make a smaller ring with wider clusters, so
 * neighboring gates stay as close as with all 6.
 */
function layout(clusters: number[], aspect: number) {
  const step = 360 / clusters.length;
  const gate = 70 / Math.sin(Math.PI / clusters.length);
  const [sx, sy] = [Math.min(Math.max(aspect, 1), 1.6), Math.min(Math.max(1 / aspect, 1), 1.6)];
  return (s: number): [number, number] => {
    const k = s % 4;
    const angle = ((-90 + clusters.indexOf(cluster(s)) * step + (k ? (k - 2) * 0.28 * step : 0)) * Math.PI) / 180;
    const r = k ? gate + 105 : gate;
    return [sx * r * Math.cos(angle), sy * r * Math.sin(angle)];
  };
}

/** The map: systems, the links between them, buildings and ships by seat. The ring stretches toward the shape of its area. `lit` systems glow, and clicking one picks it. */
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
  const at = layout(clusters, size[0] / size[1]);
  const links: [number, number][] = [];
  game.adj.forEach((ns, a) => ns.forEach((b) => a < b && links.push([a, b])));
  const shown = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !game.blocked[s]);
  const xs = shown.map((s) => at(s)[0]);
  const ys = shown.map((s) => at(s)[1]);
  const [x0, y0] = [Math.min(...xs) - 44, Math.min(...ys) - 44];
  const [w, h] = [Math.max(...xs) + 44 - x0, Math.max(...ys) + 52 - y0];
  return (
    <svg ref={ref} viewBox={`${x0} ${y0} ${w} ${h}`} className="map size-full" role="img" aria-label="The map">
      {clusters.map((c) => (
        <polyline key={c} points={[1, 2, 3].map((k) => at(c * 4 + k).join(",")).join(" ")} fill="none" className="stroke-white/[0.035]" strokeWidth={86} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {links.map(([a, b]) => {
        const [[x1, y1], [x2, y2]] = [at(a), at(b)];
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-white/10" strokeWidth={3} />;
      })}
      <Supply game={game} scale={Math.min(Math.max(22 / (24 * Math.min(size[0] / w, size[1] / h)), 1), 1.4)} />
      {Array.from({ length: SYSTEMS }, (_, s) => {
        if (game.blocked[s]) return null;
        const [x, y] = at(s);
        const control = game.controller(s);
        const gate = isGate(s);
        const r = gate ? 22 : 34;
        const tag = TYPE[s] ? 40 : 26;
        return (
          <g key={s} transform={`translate(${x} ${y})`} className="cursor-pointer" data-system={name(s)} onClick={() => onPick(s)}>
            {(lit.has(s) || picked.includes(s)) && <circle r={r + 7} className={picked.includes(s) ? "fill-white/40" : "fill-white/20 animate-pulse"} />}
            <circle
              r={r}
              fill={gate ? "#16132d" : "#1f1a3d"}
              {...(control === null ? { className: "stroke-white/15", strokeWidth: 1.5, strokeDasharray: gate ? "3 3" : undefined } : { stroke: SEATS[control], strokeWidth: 3 })}
            >
              {control !== null && <title>{`${SEAT_NAMES[control]} controls ${name(s)}`}</title>}
            </circle>
            <rect x={-tag / 2} y={-r - 8} width={tag} height={16} rx={8} fill="#14112a" className="stroke-white/15" />
            <text x={TYPE[s] ? -6 : 0} y={-r + 3.5} textAnchor="middle" className="fill-white/60 text-[9.5px]">
              {name(s)}
            </text>
            {TYPE[s] && <Resource r={TYPE[s]!} x={4} y={-r - 6.5} width={13} height={13} />}
            {Array.from({ length: SLOTS[s] }, (_, i) => {
              const b = game.buildings[s][i];
              const bx = (i - (SLOTS[s] - 1) / 2) * 22 - 10;
              if (!b) return <Building key={i} kind="city" x={bx} y={-19} width={20} height={18} opacity={0.6} />;
              return <Building key={i} kind={b.kind} color={SEATS[b.owner]} x={bx} y={-19} width={20} height={18} opacity={b.damaged ? 0.45 : 1} />;
            })}
            <Ships game={game} s={s} y={SLOTS[s] ? 10 : 0} />
          </g>
        );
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

/** Each seat's ships in `s`, a count beside each icon: filled for fresh, a broken link for damaged. Two to a row. */
function Ships({ game, s, y }: { game: Game; s: number; y: number }) {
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
          </g>
        );
      })}
    </>
  );
}
