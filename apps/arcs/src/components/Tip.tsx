import { useEffect, useState } from "react";

/** Shows the `data-tip` of whatever the pointer is over at once, where `title` waits a second. A `data-card` shows that card's image, with the tip as its alt text and `data-caption` under it. With `data-nowrap`, the tip's lines don't wrap. */
export function Tip() {
  const [tip, setTip] = useState<{ text: string; card: string | null; caption: string | null; nowrap: boolean; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.("[data-tip]");
      if (!el) return setTip(null);
      const r = el.getBoundingClientRect();
      const card = el.getAttribute("data-card");
      const below = r.top < (card ? 400 : 120);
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
  const style = { left: Math.min(Math.max(tip.x, 152), window.innerWidth - 152), top: tip.y, transform: `translate(-50%, ${tip.below ? "0" : "-100%"})` };
  if (tip.card)
    return (
      <div className="pointer-events-none fixed z-50 flex w-72 flex-col gap-1" style={style}>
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
