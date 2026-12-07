import type { Game } from "../game.ts";
import { cluster, isGate, name, SLOTS, SYSTEMS, TYPE } from "../map.ts";
import { Building, Icon, Resource, RESOURCE_COLORS } from "./Resource";

export const SEATS = ["#ef6f4f", "#3fb8af", "#f2b134", "#e8e6e3"];
export const SEAT_NAMES = ["Red", "Teal", "Gold", "White"];

/**
 * Where each system sits: the clusters in play spread evenly around a ring, each gate inside and its
 * planets along the rim, clockwise. Fewer clusters make a smaller ring with wider clusters, so
 * neighboring gates stay as close as with all 6.
 */
function layout(clusters: number[]) {
  const step = 360 / clusters.length;
  const gate = 70 / Math.sin(Math.PI / clusters.length);
  return (s: number): [number, number] => {
    const k = s % 4;
    const angle = ((-90 + clusters.indexOf(cluster(s)) * step + (k ? (k - 2) * 0.28 * step : 0)) * Math.PI) / 180;
    const r = k ? gate + 105 : gate;
    return [r * Math.cos(angle), r * Math.sin(angle)];
  };
}

/** The map: systems, the links between them, buildings and ships by seat. `lit` systems glow, and clicking one picks it. */
export function Map({ game, lit, picked, onPick }: { game: Game; lit: Set<number>; picked: (number | null)[]; onPick: (s: number) => void }) {
  const at = layout([0, 1, 2, 3, 4, 5].filter((c) => !game.setup.blocked.includes(c)));
  const links: [number, number][] = [];
  game.adj.forEach((ns, a) => ns.forEach((b) => a < b && links.push([a, b])));
  const shown = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !game.blocked[s]);
  const xs = shown.map((s) => at(s)[0]);
  const ys = shown.map((s) => at(s)[1]);
  const [x0, y0] = [Math.min(...xs) - 44, Math.min(...ys) - 44];
  const [w, h] = [Math.max(...xs) + 44 - x0, Math.max(...ys) + 52 - y0];
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} className="map size-full" role="img" aria-label="The map">
      {links.map(([a, b]) => {
        const [[x1, y1], [x2, y2]] = [at(a), at(b)];
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-white/8" strokeWidth={6} />;
      })}
      {Array.from({ length: SYSTEMS }, (_, s) => {
        if (game.blocked[s]) return null;
        const [x, y] = at(s);
        const control = game.controller(s);
        const r = isGate(s) ? 22 : 34;
        return (
          <g key={s} transform={`translate(${x} ${y})`} className="cursor-pointer" data-system={name(s)} onClick={() => onPick(s)}>
            {(lit.has(s) || picked.includes(s)) && <circle r={r + 7} className={picked.includes(s) ? "fill-white/40" : "fill-white/20 animate-pulse"} />}
            <circle r={r} fill="#1d1838" />
            <circle r={r} fill={TYPE[s] ? RESOURCE_COLORS[TYPE[s]!] : "#2b2440"} fillOpacity={TYPE[s] ? 0.16 : 1} />
            <circle r={r} fill="none" {...(control === null ? { className: "stroke-white/10", strokeWidth: 1.5 } : { stroke: SEATS[control], strokeWidth: 3 })}>
              {control !== null && <title>{`${SEAT_NAMES[control]} controls ${name(s)}`}</title>}
            </circle>
            <text x={TYPE[s] ? -9 : 0} y={-r + 13} textAnchor="middle" className="fill-white/70 text-[10px]">
              {name(s)}
            </text>
            {TYPE[s] && <Resource r={TYPE[s]!} x={3} y={-r + 1} width={17} height={17} />}
            {Array.from({ length: SLOTS[s] }, (_, i) => {
              const b = game.buildings[s][i];
              const bx = (i - (SLOTS[s] - 1) / 2) * 20;
              if (!b) return <Building key={i} kind="city" x={bx - 10} y={-11} width={20} height={18} />;
              return <Building key={i} kind={b.kind} color={SEATS[b.owner]} x={bx - 10} y={-11} width={20} height={18} opacity={b.damaged ? 0.45 : 1} />;
            })}
            <Ships game={game} s={s} y={SLOTS[s] ? 17 : 0} />
          </g>
        );
      })}
    </svg>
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
