import { useEffect, useRef, useState } from "react";

const CARD = 240;

/** Shows the `data-tip` of whatever the pointer is over at once, where `title` waits a second. A `data-card` shows that card's image, with the tip as its alt text and `data-caption` under it. Shift+scroll over it resizes cards, remembered in localStorage. With `data-nowrap`, the tip's lines don't wrap. */
export function Tip() {
  const [tip, setTip] = useState<{ text: string; card: string | null; caption: string | null; nowrap: boolean; x: number; y: number; below: boolean } | null>(null);
  const [scale, setScale] = useState(1);
  const width = CARD * scale;
  const shown = useRef(false);
  shown.current = !!tip?.card;
  useEffect(() => setScale(Number(localStorage.getItem("cardScale")) || 1), []);
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      if (!e.shiftKey || !shown.current) return;
      e.preventDefault();
      e.stopPropagation();
      // macOS turns Shift+scroll into deltaX
      const d = e.deltaY || e.deltaX;
      setScale((s) => {
        const next = Math.min(Math.max(s * Math.exp(-d / 1000), 0.6), 2.5);
        localStorage.setItem("cardScale", String(next));
        return next;
      });
    };
    addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => removeEventListener("wheel", wheel, { capture: true });
  }, []);
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.("[data-tip]");
      if (!el) return setTip(null);
      const r = el.getBoundingClientRect();
      const card = el.getAttribute("data-card");
      const below = r.top < (card ? CARD * Number(localStorage.getItem("cardScale") || 1) * 1.4 + 40 : 120);
      setTip({ text: el.getAttribute("data-tip")!, card, caption: el.getAttribute("data-caption"), nowrap: el.hasAttribute("data-nowrap"), x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below });
    };
    const hide = () => setTip(null);
    document.addEventListener("pointerover", over);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);
  if (!tip) return null;
  const half = tip.card ? width / 2 + 8 : 152;
  const style = { left: Math.min(Math.max(tip.x, half), window.innerWidth - half), top: tip.y, transform: `translate(-50%, ${tip.below ? "0" : "-100%"})` };
  if (tip.card)
    return (
      <div className="pointer-events-none fixed z-50 flex flex-col gap-1" style={{ ...style, width }}>
        <img src={tip.card} alt={tip.text} className="w-full rounded-xl shadow-lg" />
        {tip.caption && <div className="self-center rounded-md bg-neutral-950 px-2 py-1 text-center text-xs text-white shadow-lg">{tip.caption}</div>}
      </div>
    );
  return (
    <div className={`pointer-events-none fixed z-50 rounded-md bg-neutral-950 px-2 py-1 text-xs leading-snug text-white shadow-lg ${tip.nowrap ? "whitespace-pre" : "max-w-72 whitespace-pre-line"}`} style={style}>
      {tip.text}
    </div>
  );
}
