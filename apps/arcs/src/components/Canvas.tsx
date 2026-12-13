import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

type View = { x: number; y: number; s: number };

/** A `width` × `height` surface to pan by scrolling or dragging, and to zoom by pinching, Shift-scrolling or the buttons. `controls` go under the buttons. It starts fit to its box, at the top. */
export function Canvas({ width, height, children, controls, className = "" }: { width: number; height: number; children: React.ReactNode; controls?: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);

  const fit = useCallback(() => {
    const r = ref.current!.getBoundingClientRect();
    const s = Math.min(r.width / width, r.height / height, 1.5);
    setView({ s, x: (r.width - width * s) / 2, y: 0 });
  }, [width, height]);
  useLayoutEffect(fit, [fit]);

  const zoom = useCallback((f: number, cx?: number, cy?: number) => {
    const r = ref.current!.getBoundingClientRect();
    cx ??= r.width / 2;
    cy ??= r.height / 2;
    setView((v) => {
      const s = Math.min(Math.max(v.s * f, 0.15), 3);
      const k = s / v.s;
      return { s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });
  }, []);

  // React's wheel listener is passive, and these need preventDefault
  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      // a trackpad pinch is a wheel with ctrlKey; macOS turns Shift+scroll into deltaX
      if (e.ctrlKey) zoom(Math.exp(-e.deltaY / 100), e.clientX - r.left, e.clientY - r.top);
      else if (e.shiftKey) zoom(Math.exp(-(e.deltaY || e.deltaX) / 300), e.clientX - r.left, e.clientY - r.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    // Safari's trackpad pinch; on iOS the pointers pinch instead
    let scale = 1;
    const gesture = (e: Event) => {
      e.preventDefault();
      if (pointers.current.size) return;
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      const r = el.getBoundingClientRect();
      if (e.type === "gesturestart") scale = 1;
      else zoom(g.scale / scale, g.clientX - r.left, g.clientY - r.top);
      scale = g.scale;
    };
    // iOS Safari scrolls a scrollable page under a drag despite touch-action: none, and cancels the drag's pointer
    const touch = (e: TouchEvent) => e.preventDefault();
    el.addEventListener("touchmove", touch, { passive: false });
    el.addEventListener("wheel", wheel, { passive: false });
    for (const t of ["gesturestart", "gesturechange"]) el.addEventListener(t, gesture);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchmove", touch);
      for (const t of ["gesturestart", "gesturechange"]) el.removeEventListener(t, gesture);
    };
  }, [zoom]);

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
      setView((v) => ({ ...v, x: v.x + now.x - last.x, y: v.y + now.y - last.y }));
    } else if (ps.size === 2) {
      const [other] = [...ps].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
      const r = ref.current!.getBoundingClientRect();
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      dragged.current = true;
      setView((v) => ({ ...v, x: v.x + (now.x - last.x) / 2, y: v.y + (now.y - last.y) / 2 }));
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
      <div className="absolute top-0 left-0 origin-top-left" style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, visibility: view.s ? undefined : "hidden" }}>
        {children}
      </div>
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        <button className="zoom" onClick={() => zoom(1.25)} title="Zoom in">
          +
        </button>
        <button className="zoom" onClick={() => zoom(0.8)} title="Zoom out">
          −
        </button>
        <button className="zoom text-xs" onClick={fit} title="Fit to the window">
          ⤢
        </button>
        {controls}
      </div>
    </div>
  );
}
