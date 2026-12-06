import type { Game } from "../game.ts";
import { isGate, name, SLOTS, SYSTEMS, TYPE } from "../map.ts";
import { Resource, RESOURCE_COLORS } from "./Resource";

export const SEATS = ["#ef6f4f", "#3fb8af", "#f2b134", "#9b8cf2"];
export const SEAT_NAMES = ["Red", "Teal", "Gold", "Violet"];

/** Where system `s` sits: clusters around a ring, the gate inside and its planets along the rim, clockwise. */
function at(s: number): [number, number] {
  const c = Math.floor(s / 4);
  const k = s % 4;
  const angle = ((-90 + c * 60 + (k ? (k - 2) * 17 : 0)) * Math.PI) / 180;
  const r = k ? 245 : 140;
  return [300 + r * Math.cos(angle), 300 + r * Math.sin(angle)];
}

/** The map: systems, the links between them, buildings and ships by seat. `lit` systems glow, and clicking one picks it. */
export function Map({ game, lit, picked, onPick }: { game: Game; lit: Set<number>; picked: (number | null)[]; onPick: (s: number) => void }) {
  const out = (s: number) => game.setup.blocked.includes(Math.floor(s / 4));
  const links: [number, number][] = [];
  game.adj.forEach((ns, a) => ns.forEach((b) => a < b && links.push([a, b])));
  return (
    <svg viewBox="0 0 600 600" className="map w-full" role="img" aria-label="The map">
      <circle cx={300} cy={300} r={290} className="fill-white/[0.03]" />
      {links.map(([a, b]) => {
        const [[x1, y1], [x2, y2]] = [at(a), at(b)];
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-white/20" strokeWidth={isGate(a) && isGate(b) ? 3 : 1.5} />;
      })}
      {Array.from({ length: SYSTEMS }, (_, s) => {
        const [x, y] = at(s);
        const control = out(s) ? null : game.controller(s);
        const r = isGate(s) ? 26 : 34;
        return (
          <g key={s} transform={`translate(${x} ${y})`} className={out(s) ? "opacity-20" : "cursor-pointer"} data-system={name(s)} onClick={() => !out(s) && onPick(s)}>
            {(lit.has(s) || picked.includes(s)) && <circle r={r + 7} className={picked.includes(s) ? "fill-white/40" : "fill-accent/30 animate-pulse"} />}
            <circle
              r={r}
              fill={TYPE[s] ? RESOURCE_COLORS[TYPE[s]!] : "#2b2440"}
              fillOpacity={TYPE[s] ? 0.22 : 1}
              stroke={control === null ? "#ffffff55" : SEATS[control]}
              strokeWidth={control === null ? 1.5 : 4}
              strokeDasharray={isGate(s) ? "4 3" : undefined}
            />
            <text x={TYPE[s] ? -9 : 0} y={-r + 13} textAnchor="middle" className="fill-white/70 text-[10px]">
              {name(s)}
            </text>
            {TYPE[s] && <Resource r={TYPE[s]!} x={3} y={-r + 1} width={17} height={17} />}
            {Array.from({ length: SLOTS[s] }, (_, i) => {
              const b = game.buildings[s][i];
              const bx = (i - (SLOTS[s] - 1) / 2) * 16;
              if (!b) return <rect key={i} x={bx - 6} y={-6} width={12} height={12} rx={2} className="fill-none stroke-white/40" strokeDasharray="2 2" />;
              return b.kind === "city" ? (
                <rect key={i} x={bx - 7} y={-7} width={14} height={14} rx={2} fill={SEATS[b.owner]} opacity={b.damaged ? 0.45 : 1} stroke="#000" />
              ) : (
                <rect key={i} x={bx - 6} y={-6} width={12} height={12} transform={`rotate(45 ${bx} 0)`} fill={SEATS[b.owner]} opacity={b.damaged ? 0.45 : 1} stroke="#000" />
              );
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
        const x = (i - (here.length - 1) / 2) * 24;
        const f = game.fresh[s][seat];
        const d = game.damaged[s][seat];
        return (
          <g key={seat} transform={`translate(${x} ${y})`}>
            <path d="M0,-8 L7,6 L0,3 L-7,6 Z" fill={SEATS[seat]} stroke="#000" strokeWidth={0.8} />
            <text x={0} y={17} textAnchor="middle" className="fill-white text-[10px] font-bold">
              {f}
              {d ? `+${d}` : ""}
            </text>
          </g>
        );
      })}
    </>
  );
}
