import { useEffect, useState, useSyncExternalStore } from "react";

const CARD = 240;
const scaled = new Set<() => void>();
const cardScale = () => Number(localStorage.getItem("cardScale")) || 1;

/** Shows the `data-tip` of whatever the pointer is over at once, where `title` waits a second. A `data-card` shows that card's image, with the tip as its alt text and `data-caption` under it. Shift+scroll over it resizes cards, remembered in localStorage. With `data-nowrap`, the tip's lines don't wrap. */
export function Tip() {
  const [tip, setTip] = useState<{ text: string; card: string | null; caption: string | null; nowrap: boolean; x: number; y: number; below: boolean } | null>(null);
  const scale = useSyncExternalStore(
    (changed) => (scaled.add(changed), () => void scaled.delete(changed)),
    cardScale,
    () => 1,
  );
  const width = CARD * scale;
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      if (!e.shiftKey || !document.querySelector("[data-preview]")) return;
      e.preventDefault();
      e.stopPropagation();
      // macOS turns Shift+scroll into deltaX
      const d = e.deltaY || e.deltaX;
      localStorage.setItem("cardScale", String(Math.min(Math.max(cardScale() * Math.exp(-d / 1000), 0.6), 2.5)));
      for (const changed of scaled) changed();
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
      const below = r.top < (card ? CARD * cardScale() * 1.4 + 40 : 120);
      setTip({ text: el.getAttribute("data-tip")!, card, caption: el.getAttribute("data-caption"), nowrap: el.hasAttribute("data-nowrap"), x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below });
    };
    const hide = () => setTip(null);
    // a touch has no hover: a tap on a card's name inside a button shows the card, and only a tap elsewhere on the button picks it
    let touch = false;
    const down = (e: PointerEvent) => (touch = e.pointerType === "touch");
    const click = (e: MouseEvent) => {
      const card = (e.target as Element).closest?.("[data-card]");
      const button = card?.parentElement?.closest("button");
      if (!touch || !button) return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", down, true);
    addEventListener("click", click, true);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down, true);
      removeEventListener("click", click, true);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);
  if (!tip) return null;
  const half = tip.card ? width / 2 + 8 : 152;
  const style = { left: Math.min(Math.max(tip.x, half), window.innerWidth - half), top: tip.y, transform: `translate(-50%, ${tip.below ? "0" : "-100%"})` };
  if (tip.card)
    return (
      <div data-preview className="pointer-events-none fixed z-50 flex flex-col gap-1" style={{ ...style, width }}>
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
