import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { browser } from "../browser.ts";

/** A 👍 or 👎 for a finished game, saved on its click, then any words. */
export function Feedback({ game, me, pick, prompt }: { game: Id<"games">; me?: Id<"players">; pick: number; prompt: string }) {
  const send = useMutation(api.feedback.send);
  const [text, setText] = useState("");
  const [rating, setRating] = useState<"up" | "down">();
  const [sent, setSent] = useState(false);
  const saved = useRef(Promise.resolve<Id<"feedback"> | undefined>(undefined));
  if (sent) return <p className="m-0 text-sm opacity-75">Thanks, it&apos;s sent. A reply will show under &ldquo;Send feedback&rdquo;.</p>;
  // each save waits for the last, whose feedback it changes
  const save = (text: string, rating?: "up" | "down") => {
    const before = saved.current.catch(() => undefined);
    return (saved.current = before.then(async (id) => (await send({ id, text, rating, game, player: me, pick, url: location.href, from: browser() })) ?? undefined));
  };
  return (
    <form
      className="flex flex-col gap-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void save(text, rating).then(() => setSent(true));
      }}
    >
      <div className="flex items-center gap-2">
        {prompt}
        <span className="flex gap-1">
          {(["up", "down"] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={`bg-transparent px-1 text-lg ${rating === r ? "opacity-100" : "opacity-50 hover:opacity-100"}`}
              aria-pressed={rating === r}
              title={r === "up" ? "Liked it" : "Didn't like it"}
              onClick={() => {
                if (rating === r) return;
                setRating(r);
                void save("", r);
              }}
            >
              {r === "up" ? "👍" : "👎"}
            </button>
          ))}
        </span>
        {rating && <span className="opacity-75">Saved, thanks!</span>}
      </div>
      {rating && (
        <>
          <textarea
            aria-label={prompt}
            className="min-h-20 w-full rounded-lg bg-black/30 p-2 text-base pointer-fine:text-sm"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What happened, what confused you, what you'd change"
          />
          <button type="submit" className="primary py-1.5" disabled={!text.trim()}>
            Send
          </button>
        </>
      )}
    </form>
  );
}

/** Feedback and its replies as chat bubbles, the reader's own on the right: the player's words, or the site's with `site`. With `time`, each one's time sits past the right edge, for a scroller to reveal. */
export function Bubbles({ thread, site = false, time }: { thread: { text: string; sent?: number; reply?: string; replied?: number }[]; site?: boolean; time?: (t: number) => string }) {
  return (
    <div className="flex flex-col gap-1 text-left">
      {thread
        .flatMap(({ text, sent, reply, replied }) => [
          { words: text, at: sent, own: !site },
          { words: reply, at: replied, own: site },
        ])
        .map(
          ({ words, at, own }, i) =>
            words && (
              <div key={i} className="relative">
                <p className={`m-0 w-fit max-w-[85%] rounded-2xl px-3 py-1.5 break-words whitespace-pre-wrap ${own ? "ml-auto rounded-br-sm bg-white/20" : "rounded-bl-sm bg-black/30"}`}>{words}</p>
                {time && at && <span className="absolute top-1/2 left-full -translate-y-1/2 px-4 text-xs whitespace-nowrap tabular-nums opacity-60">{time(at)}</span>}
              </div>
            ),
        )}
    </div>
  );
}

type Sent = FunctionReturnType<typeof api.feedback.mine>[number];

/** This browser's feedback, and a function that marks its unread replies, or those among `some`, as seen. */
export function useFeedback() {
  const [from] = useState(() => (typeof window === "undefined" ? undefined : browser()));
  const sent = useQuery(api.feedback.mine, from ? { from } : "skip") ?? [];
  const dismiss = useMutation(api.feedback.dismiss);
  return [sent, (some = sent) => some.forEach((f) => f.unread && void dismiss({ id: f._id }))] as const;
}

/** How many replies are unread. */
export const Unread = ({ sent }: { sent: Sent[] }) => {
  const n = sent.filter((f) => f.unread).length;
  return n > 0 && <span className="font-numbers ml-1 rounded-full bg-accent px-1.5 text-black">{n}</span>;
};

/** A chat's input. Enter sends, and Shift+Enter starts a new line. A message that fails to send comes back with the reason. */
export function Composer({ label, placeholder, initial = "", focus, onSend }: { label: string; placeholder: string; initial?: string; focus?: boolean; onSend: (text: string) => Promise<unknown> }) {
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

/** `sent` as one chat, with a box to say more, saved with `game` and `pick`. It answers the newest reply when that's unread or from the same game. */
export function Chat({ sent, game, me, pick, focus }: { sent: Sent[]; game?: Id<"games">; me?: Id<"players">; pick?: number; focus?: boolean }) {
  const send = useMutation(api.feedback.send);
  const last = sent.at(-1);
  const answers = !!last?.thread.at(-1)!.reply && (last.unread || last.game === game);
  return (
    <>
      {sent.length > 0 && (
        <div className="mb-3 flex max-h-[50dvh] flex-col-reverse overflow-y-auto">
          <Bubbles thread={sent.flatMap((f) => f.thread)} />
        </div>
      )}
      <Composer
        label="Your feedback"
        placeholder={answers ? "Reply" : sent.length ? "Say more" : "What happened?"}
        focus={focus}
        onSend={(text) => send({ id: answers ? last._id : undefined, text, game, player: me, pick, url: location.href, from: browser() })}
      />
    </>
  );
}
