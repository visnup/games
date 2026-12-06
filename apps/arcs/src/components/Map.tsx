import type { Game } from "../game.ts";
import { isGate, name, SLOTS, SYSTEMS, TYPE } from "../map.ts";
import { Building, Icon, Resource, RESOURCE_COLORS } from "./Resource";

export const SEATS = ["#ef6f4f", "#3fb8af", "#f2b134", "#9b8cf2"];
export const SEAT_NAMES = ["Red", "Teal", "Gold", "Violet"];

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
    const angle = ((-90 + clusters.indexOf(Math.floor(s / 4)) * step + (k ? (k - 2) * 0.28 * step : 0)) * Math.PI) / 180;
    const r = k ? gate + 105 : gate;
    return [r * Math.cos(angle), r * Math.sin(angle)];
  };
}

/** The map: systems, the links between them, buildings and ships by seat. `lit` systems glow, and clicking one picks it. */
export function Map({ game, lit, picked, onPick }: { game: Game; lit: Set<number>; picked: (number | null)[]; onPick: (s: number) => void }) {
  const out = (s: number) => game.setup.blocked.includes(Math.floor(s / 4));
  const at = layout([0, 1, 2, 3, 4, 5].filter((c) => !game.setup.blocked.includes(c)));
  const links: [number, number][] = [];
  game.adj.forEach((ns, a) => ns.forEach((b) => a < b && !out(a) && !out(b) && links.push([a, b])));
  const shown = Array.from({ length: SYSTEMS }, (_, s) => s).filter((s) => !out(s));
  const xs = shown.map((s) => at(s)[0]);
  const ys = shown.map((s) => at(s)[1]);
  const [x0, y0] = [Math.min(...xs) - 44, Math.min(...ys) - 44];
  const [w, h] = [Math.max(...xs) + 44 - x0, Math.max(...ys) + 52 - y0];
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} className="map max-h-[calc(100dvh-1.5rem)] w-full" role="img" aria-label="The map">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={3.5} />
        </filter>
      </defs>
      {links.map(([a, b]) => {
        const [[x1, y1], [x2, y2]] = [at(a), at(b)];
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-white/10" strokeWidth={10} />;
      })}
      {Array.from({ length: SYSTEMS }, (_, s) => {
        if (out(s)) return null;
        const [x, y] = at(s);
        const control = game.controller(s);
        const r = isGate(s) ? 26 : 34;
        return (
          <g key={s} transform={`translate(${x} ${y})`} className="cursor-pointer" data-system={name(s)} onClick={() => onPick(s)}>
            {(lit.has(s) || picked.includes(s)) && <circle r={r + 7} className={picked.includes(s) ? "fill-white/40" : "fill-white/20 animate-pulse"} />}
            {control !== null && <circle r={r + 2} fill={SEATS[control]} opacity={0.7} filter="url(#glow)" />}
            <circle r={r} fill="#1d1838" />
            <circle r={r} fill={TYPE[s] ? RESOURCE_COLORS[TYPE[s]!] : "#2b2440"} fillOpacity={TYPE[s] ? 0.22 : 1} className="stroke-white/10" strokeWidth={3} />
            <text x={TYPE[s] ? -9 : 0} y={-r + 13} textAnchor="middle" className="fill-white/70 text-[10px]">
              {name(s)}
            </text>
            {TYPE[s] && <Resource r={TYPE[s]!} x={3} y={-r + 1} width={17} height={17} />}
            {Array.from({ length: SLOTS[s] }, (_, i) => {
              const b = game.buildings[s][i];
              const bx = (i - (SLOTS[s] - 1) / 2) * 16;
              if (!b) return <Building key={i} kind="city" x={bx - 8} y={-8} width={16} height={15} />;
              return <Building key={i} kind={b.kind} color={SEATS[b.owner]} x={bx - 8} y={-8} width={16} height={15} opacity={b.damaged ? 0.45 : 1} />;
            })}
            <Ships game={game} s={s} y={SLOTS[s] ? 18 : 0} />
          </g>
        );
      })}
    </svg>
  );
}

/** Each seat's ships in `s`: a dot per seat with a count, damaged after a plus. */
function Ships({ game, s, y }: { game: Game; s: number; y: number }) {
  const here = game.players.map((p) => p.seat).filter((seat) => game.fresh[s][seat] || game.damaged[s][seat]);
  return (
    <>
      {here.map((seat, i) => {
        const x = (i - (here.length - 1) / 2) * 26;
        const kinds = [
          ["ship", game.fresh[s][seat]],
          ["damaged", game.damaged[s][seat]],
        ].filter(([, k]) => k) as [string, number][];
        return (
          <g key={seat} transform={`translate(${x} ${y})`}>
            {kinds.map(([kind, k], j) => {
              const kx = (j - (kinds.length - 1) / 2) * 13;
              return (
                <g key={kind}>
                  <Icon name="ship" color={SEATS[seat]} field={kind === "ship" ? SEATS[seat] : "none"} x={kx - 7} y={-8} width={14} height={14} />
                  <text x={kx} y={16} textAnchor="middle" className="fill-white text-[10px] font-bold">
                    {k}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}
