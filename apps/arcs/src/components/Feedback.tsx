import { useMutation, useQuery } from "convex/react";
import { useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { browser } from "../browser.ts";

/** A comment, with the game and the pick on screen, or an answer to the reply on `id`. With `rate`, a 👍 or 👎 comes first, which saves on its click. */
export function Feedback({
  id,
  game,
  me,
  pick,
  rate,
  focus,
  prompt,
  onSent,
}: {
  id?: Id<"feedback">;
  game?: Id<"games">;
  me?: Id<"players">;
  pick?: number;
  rate?: boolean;
  focus?: boolean;
  prompt: string;
  onSent?: () => void;
}) {
  const send = useMutation(api.feedback.send);
  const [text, setText] = useState("");
  const [rating, setRating] = useState<"up" | "down">();
  const [sent, setSent] = useState(false);
  const saved = useRef(Promise.resolve(id));
  if (sent) return <p className="m-0 text-sm opacity-75">Thanks, it&apos;s sent. A reply will show here on the site.</p>;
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
        void save(text, rating).then(() => {
          setSent(true);
          onSent?.();
        });
      }}
    >
      <div className="flex items-center gap-2">
        {prompt}
        {rate && (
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
        )}
        {rating && <span className="opacity-75">Saved, thanks!</span>}
      </div>
      {(!rate || rating) && (
        <>
          <textarea
            aria-label={prompt}
            autoFocus={focus}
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

/** Feedback and its replies as chat bubbles, the reader's own on the right: the player's words, or the site's with `site`. */
export function Chat({ thread, site = false }: { thread: { text: string; reply?: string }[]; site?: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-left">
      {thread
        .flatMap(({ text, reply }) => [
          { words: text, own: !site },
          { words: reply, own: site },
        ])
        .map(
          ({ words, own }, i) =>
            words && (
              <p key={i} className={`m-0 w-fit max-w-[85%] rounded-2xl px-3 py-1.5 break-words whitespace-pre-wrap ${own ? "self-end rounded-br-sm bg-white/20" : "rounded-bl-sm bg-black/30"}`}>
                {words}
              </p>
            ),
        )}
    </div>
  );
}

/** Replies to this browser's feedback, and to older feedback from `game` or `tables`, one at a time until dismissed. An answer joins the same feedback. */
export function Replies({ game, tables }: { game?: Id<"games">; tables?: string[] }) {
  const [from] = useState(() => (typeof window === "undefined" ? undefined : browser()));
  const replies = useQuery(api.feedback.replies, { from, game, tables });
  const dismiss = useMutation(api.feedback.dismiss);
  const [answering, setAnswering] = useState(false);
  const r = replies?.[0];
  if (!r) return null;
  const close = () => {
    setAnswering(false);
    void dismiss({ id: r._id });
  };
  return (
    <div role="dialog" aria-label="A reply to your feedback" className="panel fixed top-1/2 left-1/2 z-40 w-[24rem] max-w-[calc(100vw-1rem)] -translate-1/2 p-4 text-left text-sm shadow-2xl">
      <h2 className="label mt-0 mb-2">A reply to your feedback</h2>
      <div className="mb-3 max-h-[50dvh] overflow-y-auto">
        <Chat thread={r.thread} />
      </div>
      {answering ? (
        <Feedback key={r._id} id={r._id} game={game} focus prompt="Your reply:" onSent={close} />
      ) : (
        <div className="flex items-center justify-between">
          <button className="bg-transparent p-0 text-inherit underline opacity-75 hover:opacity-100" onClick={() => setAnswering(true)}>
            Reply
          </button>
          <button className="primary px-4 py-1.5" onClick={close}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
