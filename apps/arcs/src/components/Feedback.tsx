import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

/** A comment, and with `rate` a 👍 or 👎, saved with the game and the pick on screen. */
export function Feedback({ game, me, pick, rate, focus, prompt, onSent }: { game: Id<"games">; me?: Id<"players">; pick?: number; rate?: boolean; focus?: boolean; prompt: string; onSent?: () => void }) {
  const send = useMutation(api.feedback.send);
  const [text, setText] = useState("");
  const [rating, setRating] = useState<"up" | "down">();
  const [sent, setSent] = useState(false);
  if (sent) return <p className="m-0 text-sm opacity-80">Thanks, it&apos;s sent.</p>;
  const submit = () =>
    send({ text, rating, game, player: me, pick, url: location.href }).then(() => {
      setSent(true);
      onSent?.();
    });
  return (
    <form
      className="flex flex-col gap-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="flex items-center gap-2">
        {prompt}
        {rate &&
          (["up", "down"] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={`bg-transparent px-1 text-lg ${rating === r ? "opacity-100" : "opacity-50 hover:opacity-100"}`}
              aria-pressed={rating === r}
              title={r === "up" ? "Liked it" : "Didn't like it"}
              onClick={() => setRating(rating === r ? undefined : r)}
            >
              {r === "up" ? "👍" : "👎"}
            </button>
          ))}
      </label>
      <textarea autoFocus={focus} className="min-h-20 w-full rounded bg-black/30 p-2 text-base" value={text} onChange={(e) => setText(e.target.value)} placeholder="What happened, what confused you, what you'd change" />
      <button type="submit" className="primary py-1.5" disabled={!text.trim() && !rating}>
        Send
      </button>
    </form>
  );
}
