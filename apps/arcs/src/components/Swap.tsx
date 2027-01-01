import { type PointerEvent, useRef, useState } from "react";
import { type Campaign, GOLEMS } from "../campaign.ts";
import { type Decision, type Game, RAID } from "../game.ts";
import { Building, CourtName, KeyIcon, Resource, Token } from "./Resource";
import { SEATS } from "./seats";
import { type Chip, matching, shift, swap, usable } from "./slots.ts";

/** Where the first three cities sit on a player board, by slot. The third covers two. */
const COVERS = [2, 3, 4.5];

/** Where a slot is, in slots from the left. Ancient Holdings' stands apart from the board's 6. */
const across = (slot: number) => (slot === 6 ? 6.2 : slot);

const nearest = (slots: number[], x: number) => slots.reduce((a, b) => (Math.abs(across(b) - x) < Math.abs(across(a) - x) ? b : a));

/** A player's resource slots, to drag what's in one to another as the rest shift out of the way, or tap two to swap them. Cities cover the closed ones. */
export function Swap({ game, decision, chips, setChips, choose }: { game: Game; decision: Decision; chips: Chip[]; setChips: (chips: Chip[]) => void; choose: (i: number) => void }) {
  const { seat, options } = decision;
  const p = game.players[seat];
  const slots = usable(game, seat);
  const seventh = game.seventh(p);
  const all = Array.from({ length: seventh ? 7 : 6 }, (_, i) => i);
  const wide = across(all.length - 1) + 1;
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; dx: number; dy: number; width: number; moved: boolean } | null>(null);
  /** A drop also clicks what was dropped. */
  const dropped = useRef(false);
  const home = drag && chips.find((c) => c.id === drag.id)!;
  const over = drag?.moved ? nearest(slots, across(home!.slot) + drag.dx / drag.width) : null;
  const shown = drag && over !== null && over !== home!.slot ? shift(chips, slots, drag.id, over) : chips;
  const put = (id: number, slot: number) => (setChips(swap(chips, id, slot)), setPicked(null));
  const tap = (c: Chip) => (picked === null ? setPicked(c.id) : picked === c.id ? setPicked(null) : put(picked, c.slot));
  const name = (c: Chip) => (typeof c.what === "string" ? c.what : `${GOLEMS[(game as Campaign).golems[c.what].kind]} Golem`);
  const down = (e: PointerEvent<HTMLButtonElement>, id: number) => {
    if (e.button) return;
    dropped.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, width: e.currentTarget.offsetWidth, moved: false });
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    // stays by the slots, or the box would scroll
    const dx = Math.max(-across(home!.slot) * drag.width, Math.min((wide - 1 - across(home!.slot)) * drag.width, e.clientX - drag.x));
    const dy = Math.max(-8, Math.min(8, e.clientY - drag.y));
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.hypot(dx, dy) > 5 });
  };
  const up = () => {
    dropped.current = !!drag?.moved;
    if (drag?.moved) setPicked(null);
    if (shown !== chips) setChips(shown);
    setDrag(null);
  };
  const width = `${100 / wide}%`;
  return (
    <div className="flex flex-col gap-3">
      <div className={`relative mx-auto h-16 w-full select-none ${seventh ? "mb-7" : ""}`} style={{ maxWidth: `${wide * 3.5}rem` }}>
        {all.map((slot) => {
          const c = chips.find((c) => c.slot === slot);
          const open = slots.includes(slot);
          return (
            <button
              key={slot}
              className="absolute inset-y-0 flex flex-col items-center justify-between bg-transparent p-0"
              style={{ left: `${(100 * across(slot)) / wide}%`, width }}
              aria-label={`Empty slot, ${RAID[slot]} ${RAID[slot] === 1 ? "key" : "keys"} to raid`}
              disabled={!!c || !open || picked === null}
              aria-hidden={!!c || !open || undefined}
              onClick={() => put(picked!, slot)}
            >
              <span className="flex h-4 items-center gap-px fill-white">
                {Array.from({ length: RAID[slot] }, (_, k) => (
                  <KeyIcon key={k} className="h-3" />
                ))}
              </span>
              <span className={`size-11 rounded-full border ${!open ? "border-white/10" : picked !== null && !c ? "border-accent" : "border-white/50"}`} />
            </button>
          );
        })}
        {seventh && (
          <span className="absolute top-full right-0 mt-1 flex justify-center text-center text-xs leading-tight *:w-min *:shrink-0 *:whitespace-normal" style={{ width }}>
            <CourtName name="Ancient Holdings" />
          </span>
        )}
        {COVERS.map(
          (at) =>
            !slots.includes(Math.floor(at)) && (
              <span key={at} className="absolute bottom-0 left-0 flex h-11 items-center justify-center" style={{ width, transform: `translateX(${100 * at}%)` }}>
                <Building kind={p.leader === "LEAD17" ? "starport" : "city"} color={SEATS[seat]} className="size-11" />
              </span>
            ),
        )}
        {shown.map((c) => {
          const held = drag?.id === c.id && drag.moved;
          const golem = typeof c.what === "number" ? (game as Campaign).golems[c.what] : null;
          const cell = golem?.awake ? 3 + golem.kind : 3;
          return (
            <button
              key={c.id}
              className={`absolute bottom-0 left-0 flex h-11 touch-none items-center justify-center bg-transparent p-0 ${held ? "z-10 cursor-grabbing" : "cursor-grab transition-transform duration-200 ease-out motion-reduce:transition-none"}`}
              style={{
                width,
                transform: held ? `translate(calc(${100 * across(home!.slot)}% + ${drag.dx}px), ${drag.dy}px)` : `translateX(${100 * across(c.slot)}%)`,
              }}
              aria-label={`${name(c)}, ${RAID[c.slot]} ${RAID[c.slot] === 1 ? "key" : "keys"} to raid`}
              aria-pressed={picked === c.id}
              onPointerDown={(e) => down(e, c.id)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={() => setDrag(null)}
              onClick={() => (dropped.current ? (dropped.current = false) : tap(c))}
            >
              <span className={`flex size-11 items-center justify-center rounded-full transition-[scale,box-shadow] ${held ? "scale-115 drop-shadow-lg" : ""} ${picked === c.id ? "ring-2 ring-accent" : ""}`}>
                {golem ? (
                  <span className="flex scale-250">
                    <Token cell={cell} back={!golem.awake} />
                  </span>
                ) : (
                  <Resource r={c.what as string} className="size-10" />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <button className="primary py-1.5" onClick={() => choose(matching(options, chips))}>
        Keep this arrangement
      </button>
    </div>
  );
}
