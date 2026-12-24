import { type CSSProperties, type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { DICE, type Face } from "../game.ts";
import { KeyIcon } from "./Resource";
import { clatter } from "./sound.ts";
import { APART, BOUNCES, diceTable, type Laid, THROW } from "./throw.ts";

/** The dice's symbols, traced from arcs-ttpg's: each one's viewBox and path. */
const ART: Record<Exclude<keyof Face, "key">, [string, string]> = {
  hit: [
    "0 0 274 278",
    "M150,277C147,275 145,271 145,265C143,249 129,224 122,224C120,224 109,239 100,252C91,266 80,267 74,256C72,253 72,253 74,247C79,235 80,217 77,215C73,213 65,214 52,220C40,224 37,225 32,225L26,224L27,220C27,214 30,208 40,198C54,183 51,176 27,174C4,172 -4,167 1,156C3,153 10,146 12,146C14,146 33,135 35,132C40,126 34,118 13,102C6,96 3,91 3,86C3,78 13,78 30,83C40,87 41,87 45,86C51,85 51,84 46,76C40,65 34,49 35,46C38,35 50,35 64,47C76,57 92,65 98,64C106,62 108,57 109,35C110,7 117,-6 127,2C129,4 129,6 130,13C132,28 134,37 140,50C142,54 144,57 144,57C149,55 163,32 165,23C168,8 176,-1 183,5C186,7 188,24 187,38C186,50 187,55 190,59L192,61L209,55C230,48 232,48 236,52C240,56 239,62 231,75C226,82 225,86 226,86C234,88 244,90 250,90C259,90 264,91 267,95C270,99 270,99 262,105C239,120 237,125 245,136C250,142 252,144 262,149C266,151 270,154 271,156L274,159L272,161C270,163 262,166 250,169C230,176 220,180 219,182C219,185 225,199 231,208C242,226 244,232 239,236C233,240 230,240 208,231C181,219 178,219 176,228C175,230 173,236 171,241C169,246 168,251 168,253C168,259 164,269 161,274C158,278 154,279 150,277Z",
  ],
  building: [
    "0 0 274 278",
    "M150,277C147,276 145,271 145,267C145,255 133,232 124,225L121,223L113,234C109,240 103,247 101,251C92,264 84,267 77,260C72,256 72,253 74,247C79,237 80,218 77,215C74,212 66,214 53,219C38,225 26,227 26,223C26,215 30,208 41,196C55,182 49,175 23,173C-5,171 -9,157 15,145C35,134 37,132 37,126C37,123 28,113 15,103C-7,86 2,74 30,84C44,88 53,87 49,80C40,66 33,49 35,44C39,35 51,36 65,47C72,54 92,64 96,64C105,64 109,55 109,34C109,16 115,1 121,0C127,-0 129,3 130,14C132,29 138,49 143,55C146,59 159,41 164,24C169,8 172,3 178,3C185,3 188,14 187,37C186,49 187,57 190,60C192,61 196,60 210,55C230,48 232,48 236,52C240,55 239,61 232,71C229,76 224,86 225,86C228,88 245,90 253,90C263,91 264,91 266,94C270,98 270,99 263,103C252,111 241,121 240,125C240,132 249,143 260,149C264,151 268,154 271,155L274,159L272,161C271,162 262,166 248,170C228,177 219,181 219,183C219,187 226,202 234,214C244,229 244,234 235,238C230,240 229,239 205,229C182,219 178,219 176,226C176,228 174,234 172,238C170,243 168,250 168,254C166,272 158,282 150,277ZM97,190C102,189 122,189 150,189L196,189L197,186C200,178 198,171 189,160C176,143 164,121 157,102C151,86 146,81 135,82C129,83 132,78 113,113C104,129 91,152 85,164C72,187 72,186 75,190C76,193 80,192 97,190Z",
  ],
  self: [
    "-31 0 274 274",
    "M36,273C11,264 -6,222 2,187C10,151 17,137 38,118C52,106 54,105 58,110C62,114 62,115 58,119C54,124 51,131 50,140C49,145 48,152 47,157C44,175 53,189 71,194C79,197 80,196 90,193C94,191 99,189 102,188C105,188 107,187 111,183C131,166 132,159 118,131C94,82 91,70 98,43C101,28 113,3 117,0C118,-0 124,4 125,7C127,11 127,13 126,30L125,44L127,52C132,68 142,81 154,90C179,107 205,142 211,166C216,188 212,236 203,252C195,266 186,272 176,271C168,270 63,272 54,273C47,274 40,274 36,273Z",
  ],
  intercept: [
    "0 0 274 274",
    "M110,272C57,261 25,233 8,184C-6,146 -3,118 19,72C67,-26 209,-23 259,77C285,128 274,195 235,234C206,263 151,280 110,272ZM137,255C148,242 150,241 154,249C159,257 158,257 174,251C219,234 242,208 252,161C255,148 254,147 248,146C232,145 231,140 244,132C258,123 258,121 246,97C230,65 216,46 199,34C176,19 145,12 145,24C145,38 131,39 129,24C129,16 127,15 115,16C70,20 26,66 20,116C18,130 18,129 23,129C31,129 36,137 31,141C19,150 18,152 22,168C30,206 67,243 105,251C112,253 119,255 122,256C129,259 134,259 137,255Z",
  ],
};

/** Each symbol in the order a battle resolves them, with its names for one and for more. */
export const SYMBOLS: [keyof Face, string, string][] = [
  ["key", "key", "keys"],
  ["building", "building hit", "building hits"],
  ["hit", "hit", "hits"],
  ["intercept", "intercept", "intercept"],
  ["self", "self-hit", "self-hits"],
];

export function DieSymbol({ symbol, className }: { symbol: keyof Face; className?: string }) {
  if (symbol === "key") return <KeyIcon className={className} fill="currentColor" />;
  const [viewBox, d] = ART[symbol];
  return (
    <svg viewBox={viewBox} className={className} fill="currentColor">
      <path d={d} fillRule="evenodd" />
    </svg>
  );
}

/** Where each face is in its die's texture, as `cell` has them in `throw.ts`: a column and a row of three. */
const CELLS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, 2],
  [0, 2],
  [2, 1],
];
/** One face of a die, flat. */
export const DieFace = ({ kind, face }: { kind: keyof typeof DICE; face: number }) => (
  <span
    aria-hidden
    className="inline-block size-6 rounded-[0.3rem] bg-size-[300%] align-middle"
    style={{ backgroundImage: `url(/dice/${kind}.webp)`, backgroundPosition: CELLS[face].map((k) => `${k * 50}%`).join(" ") }}
  />
);

/** What a face shows: "2 keys, intercept". */
export const faceName = (kind: keyof typeof DICE, face: number) => {
  const shows = DICE[kind][face];
  const words = SYMBOLS.filter(([k]) => shows[k]).map(([k, one, many]) => (shows[k] > 1 ? `${shows[k]} ${many}` : one));
  return (words.join(", ") || "blank").replace(/^./, (x) => x.toUpperCase());
};

/** A roll's symbols, each with its count. Intercepts don't stack: their symbol holds the hits they land. */
export const Tally = ({ roll, intercept, only, className = "size-4", delay }: { roll: Face; intercept: number; only?: (keyof Face)[]; className?: string; delay?: (i: number) => number }) =>
  SYMBOLS.filter(([k]) => roll[k] && (!only || only.includes(k))).map(([k, one, many], i) => {
    const label = k === "intercept" ? `intercept: ${intercept} hit${intercept === 1 ? "" : "s"}` : `${roll[k]} ${roll[k] > 1 ? many : one}`;
    return (
      <span
        key={k}
        className={`relative inline-flex items-center justify-center gap-1 ${delay ? "animate-[pop_0.35s_both]" : ""}`}
        style={delay && { animationDelay: `${delay(i)}s` }}
        role="img"
        aria-label={label}
        data-tip={label}
      >
        {k === "intercept" ? (
          <span className="absolute flex items-center gap-[0.1em] text-[0.65em] leading-none font-bold">
            {intercept}
            <DieSymbol symbol="hit" className="size-[1em]" />
          </span>
        ) : (
          roll[k]
        )}
        <DieSymbol symbol={k} className={k === "intercept" ? "size-[2.1em]" : className} />
      </span>
    );
  });

/** That many dice of each kind, not rolled yet. */
export const spread = (counts: Record<Laid["kind"], number>): Laid[] => (["assault", "skirmish", "raid"] as const).flatMap((kind) => Array.from({ length: counts[kind] }, () => ({ kind })));

/** In seconds: how long dice nobody laid out first lie on the table, the gap between symbols, and how long the result stays. */
const LIE = 0.5;
const BEAT = 0.22;
const HOLD = 0.7;

/** `dice` on the map. While `rolled` is undefined they lie there. Each new `rolled` throws the fresh ones, then shows what they come to: `roll`, or their faces' sum. Calls `onDone` once that's shown, or on a click. Without one it stays. With `stays`, the dice don't fade out first. While `landed`, the dice and what they came to stay, still. `center` is where to lie, in the window. A roll takes `pace` times as long. */
export function Roll({
  dice,
  rolled,
  roll: final,
  intercept = 0,
  title,
  sound,
  center,
  stays,
  landed,
  pace = 1,
  onDone,
}: {
  dice: Laid[];
  rolled?: number;
  roll?: Face;
  intercept?: number;
  title?: ReactNode;
  sound: boolean;
  center?: () => [number, number];
  stays?: boolean;
  landed?: boolean;
  pace?: number;
  onDone?: () => void;
}) {
  const added = { self: 0, intercept: 0, hit: 0, building: 0, key: 0 };
  for (const { kind, face } of dice) if (face !== undefined) for (const k in added) added[k as keyof Face] += DICE[kind][face][k as keyof Face];
  const roll = final ?? added;
  const symbols = SYMBOLS.filter(([k]) => roll[k]);
  const [first] = useState(rolled);
  const wait = rolled === first ? LIE * pace : 0;
  const fresh = dice.filter((d) => d.fresh);
  const at = (i: number) => wait + pace * (THROW + (fresh.length - 1) * APART + 0.1 + i * BEAT);
  const total = at(symbols.length) + HOLD * pace;
  const host = useRef<HTMLButtonElement>(null);
  const table = useRef<ReturnType<typeof diceTable>>(null);
  const put = useEffectEvent(() => {
    if (center && host.current) [host.current.style.left, host.current.style.top] = center().map((n) => `${n}px`);
  });
  useLayoutEffect(() => {
    put();
    // once the board has laid itself out for the new size
    const resized = () => requestAnimationFrame(put);
    addEventListener("resize", resized);
    addEventListener("scroll", put, { passive: true });
    return () => {
      removeEventListener("resize", resized);
      removeEventListener("scroll", put);
    };
  }, []);
  // the box below grows for the hits, so the dice slide to the new middle
  useLayoutEffect(() => {
    if (!landed) return;
    const from = host.current!.offsetTop;
    put();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    host.current!.animate({ translate: [`-50% calc(-50% + ${from - host.current!.offsetTop}px)`, "-50% -50%"] }, { duration: 300, easing: "ease-out" });
  }, [landed]);
  useEffect(() => {
    table.current = diceTable(host.current!, matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => table.current!.clear();
  }, []);
  const done = useEffectEvent(() => onDone?.());
  const start = useEffectEvent(() => {
    table.current!.lay(landed ? dice.map((d) => ({ ...d, fresh: false })) : dice, [...host.current!.querySelectorAll<HTMLElement>("[data-die]")], wait, pace);
    if (rolled === undefined || landed) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hush = sound
      ? clatter(
          still ? [] : fresh.map((_, i) => BOUNCES.map((b) => wait + pace * (b * THROW + i * APART))),
          symbols.map(([symbol], i) => ({ symbol, at: at(i) })),
        )
      : undefined;
    const timeout = setTimeout(done, total * 1000);
    const fade = onDone && !stays ? host.current!.animate({ opacity: [1, 0] }, { delay: (total - 0.2) * 1000, duration: 200, fill: "forwards" }) : undefined;
    return () => {
      hush?.();
      clearTimeout(timeout);
      fade?.cancel();
    };
  });
  const kinds = dice.map((d) => d.kind).join();
  useEffect(() => start(), [rolled, kinds, landed]);
  return (
    <button
      ref={host}
      className="roll"
      data-rolled={(rolled !== undefined && !landed) || undefined}
      inert={rolled === undefined || landed || !onDone}
      onClick={onDone}
      aria-label="Skip the roll"
      style={{ "--die": `min(${dice.length > 8 ? 3 : 4}rem, 10vw)` } as CSSProperties}
    >
      <span className="min-h-5 text-sm font-semibold text-balance">{title}</span>
      <span className="flex flex-wrap items-center justify-center gap-4">
        {dice.map((_, i) => (
          <span key={i} data-die className="size-(--die)" />
        ))}
      </span>
      <span key={rolled} className="flex min-h-[3.2rem] items-center justify-center gap-5 text-2xl font-bold">
        {rolled === undefined ? null : symbols.length ? (
          <Tally roll={roll} intercept={intercept} className="size-8" delay={landed ? undefined : at} />
        ) : (
          <span className="animate-[pop_0.35s_both] text-base opacity-75" style={{ animationDelay: `${at(0)}s` }}>
            Nothing
          </span>
        )}
      </span>
    </button>
  );
}
