import { kitCard } from "../describe.ts";
import { kitImage } from "./Resource";
import { useStored } from "./stored.ts";
import { useEffect, useState, useSyncExternalStore } from "react";

const CARD = 240;
const scaled = new Set<() => void>();
const cardScale = () => Number(localStorage.getItem("cardScale")) || 1;
/** The cards repo's errata and FAQ by card id, loaded with the first card preview. */
type Notes = Record<string, { errata?: string[]; faq?: [string, string][] }>;
let NOTES: Notes | undefined;
const NOTE = 288;
/** Shows the `data-tip` of whatever the pointer is over at once, where `title` waits a second. A `data-card` shows that card's image, with the tip as its alt text, `data-caption` under it and the card's errata and FAQ beside it. Shift+scroll over it resizes cards, remembered in localStorage. With `data-nowrap`, the tip's lines don't wrap. In a game with Campaign Kit One, `kit`, a card the kit changes shows the kit's image. The map's options can have a mouse over a card's name show the card only while Alt is down, and keep every card in the center of the screen. */
export function Tip({ kit }: { kit?: boolean }) {
  const [tip, setTip] = useState<{ text: string; card: string | null; caption: string | null; nowrap: boolean; x: number; y: number; below: boolean } | null>(null);
  const scale = useSyncExternalStore(
    (changed) => (scaled.add(changed), () => void scaled.delete(changed)),
    cardScale,
    () => 1,
  );
  const width = CARD * scale;
  const [centered] = useStored("centerCards");
  const [alt] = useStored("altCards");
  const [, loaded] = useState(false);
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
    // the card's name in a button that the last tap showed, while its card is up
    let shown: Element | null = null;
    // the card's name under the mouse, which shows its card while Alt is down
    let named: Element | null = null;
    const over = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.("[data-tip]");
      if (el !== shown) shown = null;
      named = alt && e.pointerType === "mouse" && el?.matches("[data-card]:not(img, svg *)") ? el : null;
      if (!el || (named && !e.altKey)) return setTip(null);
      show(el);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Alt" || !named?.isConnected) return;
      // else Windows moves the focus to the browser's menu
      e.preventDefault();
      if (e.type === "keyup") setTip(null);
      else if (!e.repeat) show(named);
    };
    const away = () => named && setTip(null);
    const show = (el: Element) => {
      const r = el.getBoundingClientRect();
      const card = el.getAttribute("data-card");
      if (card && !NOTES) void import("../notes.json").then((m) => ((NOTES = m.default as unknown as Notes), loaded(true)));
      const below = r.top < (card ? CARD * cardScale() * 1.4 + 40 : 120);
      setTip({ text: el.getAttribute("data-tip")!, card, caption: el.getAttribute("data-caption"), nowrap: el.hasAttribute("data-nowrap"), x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below });
    };
    const hide = () => {
      shown = null;
      setTip(null);
    };
    // a touch has no hover: the first tap on a card's name inside a button shows the card, and a second goes through to the button
    let touch = false;
    const down = (e: PointerEvent) => (touch = e.pointerType === "touch");
    const click = (e: MouseEvent) => {
      const card = (e.target as Element).closest?.("[data-card]");
      const button = card?.parentElement?.closest("button");
      // a Flagship's lit slot is a button inside its card's hover: its options open where the card would be
      if (touch && (e.target as Element).closest?.("[data-card] [role=button]")) hide();
      if (!touch || !card || !button) return;
      if (card === shown) return hide();
      shown = card;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("pointerover", over);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    addEventListener("blur", away);
    document.addEventListener("pointerdown", down, true);
    addEventListener("click", click, true);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", over);
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
      removeEventListener("blur", away);
      document.removeEventListener("pointerdown", down, true);
      removeEventListener("click", click, true);
      document.removeEventListener("scroll", hide, true);
    };
  }, [alt]);
  if (!tip) return null;
  const id = tip.card
    ?.split("/")
    .pop()!
    .replace(/\.webp$/, "");
  const changed = kit && id ? kitCard(id) : undefined;
  // the notes are on today's words
  const notes = id && !changed ? NOTES?.[id] : undefined;
  // beside the card where there's room, on the side toward the middle of the screen, and under it on a phone
  const beside = !!notes && window.innerWidth >= width + (centered ? 2 : 1) * NOTE + 24;
  const half = tip.card ? (width + (beside ? NOTE + 4 : 0)) / 2 + 8 : 152;
  const style = { left: Math.min(Math.max(tip.x, half), window.innerWidth - half), top: tip.y, transform: `translate(-50%, ${tip.below ? "0" : "-100%"})` };
  if (tip.card)
    return (
      <div
        data-preview
        className={`pointer-events-none fixed z-50 flex gap-1 ${centered ? "inset-0 m-auto h-fit flex-col" : beside ? (tip.x > window.innerWidth / 2 ? "flex-row-reverse items-start" : "flex-row items-start") : "flex-col"}`}
        style={centered ? { width } : { ...style, width: beside ? width + NOTE + 4 : width }}
      >
        <div className="flex flex-col gap-1" style={{ width }}>
          <img src={changed ? kitImage(id!) : tip.card} alt={changed ? `${changed.name}. ${changed.text.replace(/\*/g, "")}` : tip.text} className="w-full rounded-xl shadow-lg" />
          {tip.caption && <div className={`self-center rounded-md bg-neutral-950 px-2 py-1 text-center text-xs text-white shadow-lg ${tip.nowrap ? "whitespace-pre" : ""}`}>{tip.caption}</div>}
        </div>
        {notes && (
          <div
            className={`flex flex-col gap-1.5 rounded-xl bg-neutral-950 p-2.5 text-2xs leading-snug text-white shadow-lg ${centered && beside ? "absolute left-full ml-1" : ""}`}
            style={{ width: beside ? NOTE : width }}
          >
            {notes.errata?.map((e, i) => (
              <p key={`e${i}`} className="m-0">
                <b>Errata.</b> {e}
              </p>
            ))}
            {notes.faq?.map(([q, a], i) => (
              <p key={`f${i}`} className="m-0">
                <b>Q.</b> {q} <span className="opacity-75">A. {a}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    );
  return (
    <div className={`pointer-events-none fixed z-50 rounded-md bg-neutral-950 px-2 py-1 text-xs leading-snug text-white shadow-lg ${tip.nowrap ? "whitespace-pre" : "max-w-72 whitespace-pre-line"}`} style={style}>
      {tip.text}
    </div>
  );
}
