import { Campaign, GOLEMS } from "../campaign.ts";
import { type Game, RAID } from "../game.ts";
import { resourceAt } from "./changes.ts";
import { Building, KeyIcon, Resource } from "./Resource";
import { SEATS } from "./seats";

/** Where each city on the player board sits, in columns of slots: the third straddles slots 5 and 6. */
const CITIES = [2, 3, 4.5, 6, 7];

const Key = ({ x, y }: { x: number; y: number }) => <KeyIcon x={x - 1.75} y={y - 3.5} width={3.5} height={7} />;

/**
 * A player board like the game's: the 6 resource slots with the keys a raid on each costs, and the
 * cities not yet built over the slots they close. The last two cities add +2 and +3 Power to each
 * ambition won. A `small` one leaves those two out, and nothing crosses the page to it.
 */
export function Slots({ game, seat, spend = [], choose, small }: { game: Game; seat: number; spend?: { slot: number; i: number }[]; choose?: (i: number) => void; small?: boolean }) {
  const p = game.players[seat];
  const open = game.open(p);
  const col = (c: number) => c * 28;
  return (
    <svg viewBox={small ? "0 0 164 40" : "0 0 221 40"} className={`font-numbers ${small ? "block w-full" : "mx-auto mt-1 w-60 max-w-full"}`}>
      {RAID.slice(0, 6).map((k, i) => (
        <g key={i} className="fill-white opacity-50">
          <title>{`A raid takes this slot for ${k} ${k === 1 ? "key" : "keys"}`}</title>
          {Array.from({ length: k }, (_, j) => (
            <Key key={j} x={col(i) + 12 + (j - (k - 1) / 2) * 4.5} y={5} />
          ))}
        </g>
      ))}
      {(small ? [] : ["+2", "+3"]).map((b, i) => (
        <text key={b} x={col(6 + i) + 12} y={9} textAnchor="middle" className="fill-white text-[9px] opacity-50">
          <title>{`Building this city adds ${b} Power to each ambition won`}</title>
          {b}
        </text>
      ))}
      {p.slots.slice(0, 6).map((r, i) =>
        r ? (
          <g key={i} data-end={small ? undefined : resourceAt(seat, i)}>
            {/* the slot's size, for a narrow resource crossing the page */}
            <rect x={col(i) + 2} y={16} width={20} height={20} fill="none" />
            <Resource r={r} x={col(i) + 2} y={16} width={20} height={20} />
            {spend
              .filter((o) => o.slot === i)
              .map((o) => (
                <circle
                  key={o.i}
                  role="button"
                  cx={col(i) + 12}
                  cy={26}
                  r={11.5}
                  className="animate-pulse cursor-pointer fill-accent/15 stroke-accent stroke-2 drop-shadow-[0_0_4px_var(--accent)]"
                  onClick={() => choose?.(o.i)}
                >
                  <title>{`Spend this ${r}`}</title>
                </circle>
              ))}
          </g>
        ) : (
          <circle key={i} cx={col(i) + 12} cy={26} r={9.5} className={`fill-none ${i < open ? "stroke-white/50" : "stroke-white/10"}`} />
        ),
      )}
      {game instanceof Campaign &&
        game.golems.map(
          (g, k) =>
            g.seat === seat &&
            g.slot !== null &&
            g.slot < 6 && (
              // the token sheet's Golems are cells 3 to 6, their backs on the back sheet
              <svg key={`golem${k}`} x={col(g.slot) + 1} y={15} width={22} height={22} viewBox={`${((g.awake ? 3 + g.kind : 3) % 6) * 137} ${Math.floor((g.awake ? 3 + g.kind : 3) / 6) * 137} 137 137`}>
                <title>{g.awake ? `The ${GOLEMS[g.kind]} Golem, filling this slot` : "A sleeping Golem, filling this slot"}</title>
                <clipPath id={`golem-${seat}-${k}`}>
                  <circle cx={((g.awake ? 3 + g.kind : 3) % 6) * 137 + 68.5} cy={Math.floor((g.awake ? 3 + g.kind : 3) / 6) * 137 + 68.5} r={67.5} />
                </clipPath>
                <image href={`/tokens/${g.awake ? "set" : "set-back"}.webp`} width={822} height={822} clipPath={`url(#golem-${seat}-${k})`} />
              </svg>
            ),
        )}
      {CITIES.map((c, i) => {
        const here = i >= game.uncovered(p);
        return (here || i >= 3) && !(small && i >= 3) && <Building key={i} kind={p.leader === "LEAD17" ? "starport" : "city"} color={here ? SEATS[seat] : undefined} x={col(c) - 1} y={14} width={26} height={24} />;
      })}
    </svg>
  );
}
