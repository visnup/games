import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { taken } from "./keys.ts";

/** The way each key moves the view, by where it sits: WASD is ZQSD on a French keyboard. */
const WAYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyX: [0, 1],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowRight: [1, 0],
};
/** How fast they move it, in px a ms. */
const SPEED = 0.9;

type View = { x: number; y: number; s: number };

/** A `width` × `height` surface to pan by scrolling, dragging, WASD, or the arrow keys, and to zoom by pinching, Shift-scrolling or the buttons. `controls` go under the buttons. It starts fit to its box. With a `frame`, it fits that element's box instead, and its buttons sit at the frame's corner. The middle of what it fits stays within the surface's circle, so nobody can pan the map out of sight. */
export function Canvas({
  width,
  height,
  children,
  controls,
  frame,
  className = "",
  invert = false,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
  controls?: React.ReactNode;
  frame?: React.RefObject<HTMLElement | null>;
  className?: string;
  /** Flips which way Shift-scrolling zooms. */
  invert?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 0 });
  const [corner, setCorner] = useState({ top: 0, right: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  // a will-change layer keeps the raster scale it started at, so zoomed tokens blur: hold it only while the view moves
  const [settled, setSettled] = useState(view);
  useEffect(() => {
    const t = setTimeout(() => setSettled(view), 300);
    return () => clearTimeout(t);
  }, [view]);
  const moving = settled !== view;

  /** The box to fit, and its middle from the canvas's corner. */
  const area = (r: DOMRect) => {
    const box = frame?.current?.getBoundingClientRect();
    const f = box?.width ? box : r;
    return { f, cx: f.left - r.left + f.width / 2, cy: f.top - r.top + f.height / 2 };
  };

  const fit = () => {
    // null while hot reload remounts the canvas
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const { f, cx, cy } = area(r);
    const s = Math.min(f.width / width, f.height / height, 1.5);
    setView({ s, x: cx - (width * s) / 2, y: cy - (height * s) / 2 });
    setCorner({ top: f.top - r.top, right: r.right - f.right });
  };
  const refit = useEffectEvent(fit);
  useLayoutEffect(() => refit(), [width, height]);
  useEffect(() => {
    // only the width: iOS resizes the height as its toolbar shows and hides while you scroll
    const box = frame?.current ?? ref.current!;
    let w = box.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (box.offsetWidth === w) return;
      w = box.offsetWidth;
      refit();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [frame]);

  const change = (to: (v: View) => View) => {
    const { cx, cy } = area(ref.current!.getBoundingClientRect());
    setView((v) => {
      const { s, x, y } = to(v);
      const [w, h] = [(width * s) / 2, (height * s) / 2];
      const [dx, dy] = [x + w - cx, y + h - cy];
      const k = Math.min(1, Math.min(w, h) / Math.hypot(dx, dy));
      return { s, x: cx + dx * k - w, y: cy + dy * k - h };
    });
  };
  const pan = (dx: number, dy: number) => change((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  const zoom = (f: number, cx?: number, cy?: number) => {
    const r = ref.current!.getBoundingClientRect();
    cx ??= r.width / 2;
    cy ??= r.height / 2;
    change((v) => {
      const s = Math.min(Math.max(v.s * f, 0.15), 3);
      const k = s / v.s;
      return { s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });
  };
  const panBy = useEffectEvent(pan);
  const zoomBy = useEffectEvent(zoom);

  // React's wheel listener is passive, and these need preventDefault
  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      // a trackpad pinch is a wheel with ctrlKey; macOS turns Shift+scroll into deltaX
      if (e.ctrlKey) zoomBy(Math.exp(-e.deltaY / 100), e.clientX - r.left, e.clientY - r.top);
      // a mouse wheel steps by lines (Firefox) or by whole notches of 100 or 120 and never sideways; a trackpad scrolls by uneven bits both ways
      else if (e.shiftKey || e.deltaMode === 1 || (e.deltaX === 0 && e.deltaY !== 0 && (Math.abs(e.deltaY) % 100 === 0 || Math.abs(e.deltaY) % 120 === 0)))
        zoomBy(Math.exp(((invert ? 1 : -1) * (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : 1)) / 300), e.clientX - r.left, e.clientY - r.top);
      else panBy(-e.deltaX, -e.deltaY);
    };
    // Safari's trackpad pinch; on iOS the pointers pinch instead
    let scale = 1;
    const gesture = (e: Event) => {
      e.preventDefault();
      if (pointers.current.size) return;
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      const r = el.getBoundingClientRect();
      if (e.type === "gesturestart") scale = 1;
      else zoomBy(g.scale / scale, g.clientX - r.left, g.clientY - r.top);
      scale = g.scale;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    for (const t of ["gesturestart", "gesturechange"]) el.addEventListener(t, gesture);
    return () => {
      el.removeEventListener("wheel", wheel);
      for (const t of ["gesturestart", "gesturechange"]) el.removeEventListener(t, gesture);
    };
  }, [invert]);

  useEffect(() => {
    const held = new Set<string>();
    let frame = 0;
    const slide = (last: number) => {
      frame = requestAnimationFrame((now) => {
        const ways = [...held].map((k) => WAYS[k]);
        const by = (axis: 0 | 1) => -Math.sign(ways.reduce((sum, way) => sum + way[axis], 0)) * SPEED * (now - last);
        panBy(by(0), by(1));
        slide(now);
      });
    };
    const stop = () => (held.clear(), cancelAnimationFrame(frame));
    const up = (e: KeyboardEvent) => held.delete(e.code) && !held.size && stop();
    const key = (e: KeyboardEvent) => {
      // leave the browser's own shortcuts alone, and macOS sends no keyup for a key held with Cmd
      if (e.ctrlKey || e.metaKey || e.altKey) return stop();
      if (taken(e)) return;
      // an arrow in the focused log scrolls it
      if (e.code in WAYS && (!e.code.startsWith("Arrow") || (e.target as Element).matches("body, button, a"))) {
        e.preventDefault();
        if (!held.size) slide(performance.now());
        held.add(e.code);
        return;
      }
      if (e.key === "-") zoomBy(0.8);
      else if (e.key === "+" || e.key === "=") zoomBy(1.25);
      else if (e.key === "0") refit();
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", key);
    addEventListener("keyup", up);
    addEventListener("blur", stop);
    return () => {
      stop();
      removeEventListener("keydown", key);
      removeEventListener("keyup", up);
      removeEventListener("blur", stop);
    };
  }, []);

  const down = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) dragged.current = false;
  };
  const move = (e: React.PointerEvent) => {
    const ps = pointers.current;
    const last = ps.get(e.pointerId);
    if (!last) return;
    const now = { x: e.clientX, y: e.clientY };
    if (ps.size === 1) {
      if (!dragged.current && Math.hypot(now.x - last.x, now.y - last.y) < 5) return;
      if (!dragged.current) ref.current!.setPointerCapture(e.pointerId);
      dragged.current = true;
      pan(now.x - last.x, now.y - last.y);
    } else if (ps.size === 2) {
      const [other] = [...ps].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
      const r = ref.current!.getBoundingClientRect();
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      dragged.current = true;
      pan((now.x - last.x) / 2, (now.y - last.y) / 2);
      zoom(after / before, (now.x + other.x) / 2 - r.left, (now.y + other.y) / 2 - r.top);
    }
    ps.set(e.pointerId, now);
  };
  // no onPointerLeave: iOS Safari fires one when the drag takes pointer capture from the touched element
  const up = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  return (
    <div
      ref={ref}
      className={`relative touch-none overflow-hidden select-none ${className}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        e.stopPropagation();
        dragged.current = false;
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ willChange: moving ? "transform" : undefined, width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, visibility: view.s ? undefined : "hidden" }}
      >
        {children}
      </div>
      <div className="absolute flex flex-col gap-1" style={corner}>
        <div className="flex flex-col">
          <button className="zoom rounded-b-none" onClick={() => zoom(1.25)} title="Zoom in (+)">
            +
          </button>
          <button className="zoom -mt-px rounded-t-none" onClick={() => zoom(0.8)} title="Zoom out (−)">
            −
          </button>
        </div>
        <button className="zoom flex items-center justify-center" onClick={fit} title="Fit to the window (0)">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
          </svg>
        </button>
        {controls}
      </div>
    </div>
  );
}
