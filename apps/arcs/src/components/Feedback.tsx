import { useMutation, useQuery } from "convex/react";
import { Fragment, type ReactNode, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { HUE_NAMES, HUES } from "./seats";

type Message = Doc<"chats">["messages"][number];
/** Your seat in a game, for its chat, and everyone's names and colors by seat. `shared` when other people sit there too. */
export type Place = { game: Id<"games">; player: Id<"players">; seat: number; names: (string | undefined)[]; colors?: number[]; shared: boolean };

/** A 👍 or 👎 for a finished game, saved on its click, then any words. */
export function Rate({ place: { game, player, shared }, pick }: { place: Place; pick: number }) {
  const send = useMutation(api.chats.send);
  const [rating, setRating] = useState<"up" | "down">();
  const [sent, setSent] = useState(false);
  if (sent) return <p className="m-0 text-sm opacity-75">Thanks, it&apos;s sent. A reply will show under &ldquo;Send feedback&rdquo;.</p>;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-2">
        How was it?
        <span className="flex gap-1">
          {(["up", "down"] as const).map((r) => (
            <button
              key={r}
              className={`bg-transparent px-1 text-lg ${rating === r ? "opacity-100" : "opacity-50 hover:opacity-100"}`}
              aria-pressed={rating === r}
              title={r === "up" ? "Liked it" : "Didn't like it"}
              onClick={() => {
                if (rating === r) return;
                setRating(r);
                void send({ game, player, pick, text: "", rating: r });
              }}
            >
              {THUMBS[r]}
            </button>
          ))}
        </span>
        {rating && <span className="opacity-75">Saved, thanks!</span>}
      </div>
      {rating && <Composer label="Your feedback" note={shared && SHARED} placeholder="What would you change?" onSend={(text) => send({ game, player, pick, text }).then(() => setSent(true))} />}
    </div>
  );
}

const SHARED = "The other players can see this chat too.";
export const THUMBS = { up: "👍", down: "👎" };

/** `text` with its web addresses as links, without the punctuation after them. */
const Linked = ({ text }: { text: string }) =>
  text.split(/(https?:\/\/[^\s<>"]*[^\s<>"'.,:;!?)\]}])/).map((s, i) =>
    i % 2 ? (
      <a key={i} href={s} target="_blank" rel="noreferrer" className="break-all underline">
        {s}
      </a>
    ) : (
      s
    ),
  );

/** A chat's messages as bubbles, those from seat `you`, or the site's without one, on the right. `names` are the people's by seat, to label the others'. `above` goes over a message, given the one before it. With `time`, each one's time sits past the right edge, for a scroller to reveal. */
export function Bubbles({
  messages,
  you,
  names,
  colors = [],
  above,
  time,
}: {
  messages: Message[];
  you?: number;
  names?: Place["names"];
  colors?: Place["colors"];
  above?: (m: Message, before?: Message) => ReactNode;
  time?: (t: number) => string;
}) {
  return (
    <div className="flex flex-col gap-1 text-left">
      {messages.map((m, i) => {
        const own = m.seat === you;
        const before = messages[i - 1];
        return (
          <Fragment key={i}>
            {above?.(m, before)}
            {names && !own && before?.seat !== m.seat && (
              <p className={`m-0 mt-1 px-3 text-xs ${m.seat === undefined ? "opacity-60" : ""}`} style={{ color: m.seat === undefined ? undefined : HUES[colors[m.seat] ?? m.seat] }}>
                {m.seat === undefined ? "visnup" : (names[m.seat] ?? HUE_NAMES[colors[m.seat] ?? m.seat])}
              </p>
            )}
            <div className="relative">
              {m.rating && <p className={`m-0 w-fit text-3xl ${own ? "ml-auto" : ""}`}>{THUMBS[m.rating]}</p>}
              {m.text && (
                <p className={`m-0 w-fit max-w-[85%] rounded-2xl px-3 py-1.5 break-words whitespace-pre-wrap ${own ? "ml-auto rounded-br-sm bg-white/20" : "rounded-bl-sm bg-black/30"}`}>
                  <Linked text={m.text} />
                </p>
              )}
              {time && <span className="absolute top-1/2 left-full -translate-y-1/2 px-4 text-xs whitespace-nowrap tabular-nums opacity-60">{time(m.at)}</span>}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

/** The chats at `places` that anyone has started, each with your place and whether it has messages you haven't read, and a function that marks a place's read. */
export function useChats(places: Place[]) {
  const games = places.map((p) => p.game).filter((g) => g !== ("test" as string));
  const chats = useQuery(api.chats.get, games.length ? { games } : "skip") ?? [];
  const see = useMutation(api.chats.see);
  return [
    chats.map(({ game, messages, seen }) => {
      const place = places.find((p) => p.game === game)!;
      return { place, messages, unread: messages.some((m) => m.seat !== place.seat && m.at > seen[place.seat]) };
    }),
    ({ game, player }: Place) => void see({ game, player }),
  ] as const;
}

/** `children`, with a gold dot at the top right while there are unread messages. */
export const Unread = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <span className="relative">
    {children}
    {on && <span role="img" aria-label="New messages" className="absolute -top-0.5 -right-2 size-2 rounded-full bg-gold" />}
  </span>
);

/** A chat's input. Enter sends, and Shift+Enter starts a new line. A message that fails to send comes back with the reason. */
export function Composer({
  label,
  note,
  placeholder,
  initial = "",
  focus,
  onSend,
}: {
  label: string;
  note?: ReactNode;
  placeholder: string;
  initial?: string;
  focus?: boolean;
  onSend: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState("");
  const submit = () => {
    if (!text.trim()) return;
    setText("");
    setError("");
    onSend(text).catch((e: Error) => (setText(text), setError(e.message)));
  };
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => (e.preventDefault(), submit())}>
      {note && <p className="m-0 w-full px-3 text-xs opacity-60">{note}</p>}
      {error && <p className="m-0 w-full text-xs break-words text-accent">Not sent: {error}</p>}
      <textarea
        aria-label={label}
        autoFocus={focus}
        rows={1}
        className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none rounded-2xl bg-black/30 px-3 py-1.5 text-base pointer-fine:text-sm"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), submit())}
        placeholder={placeholder}
      />
      <button type="submit" className="px-3 py-1.5 text-sm" disabled={!text.trim()}>
        Send
      </button>
    </form>
  );
}

/** A game's chat, with a box to say more. What you say is saved with `pick`. */
export function Chat({ messages, place: { game, player, seat, names, colors, shared }, pick, focus }: { messages: Message[]; place: Place; pick?: number; focus?: boolean }) {
  const send = useMutation(api.chats.send);
  return (
    <>
      {messages.length > 0 && (
        <div className="mb-3 flex max-h-[50dvh] flex-col-reverse overflow-y-auto">
          <Bubbles messages={messages} you={seat} names={names} colors={colors} />
        </div>
      )}
      <Composer label="Your feedback" note={shared && SHARED} placeholder={messages.length ? "Reply" : "What happened?"} focus={focus} onSend={(text) => send({ game, player, pick, text })} />
    </>
  );
}
