import { Component, type ReactNode } from "react";
import type { ConvexReactClient } from "convex/react";
import { ConvexError } from "convex/values";
import { randomTable } from "kit/words.ts";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

const sent = new Set<string>();
let onScreen: Id<"games"> | undefined;
/** Names the game on screen, so a report links to it. */
export const showing = (game?: Id<"games">) => void (onScreen = game);

/** Saves an error to Convex, once per message a page load. */
function report(convex: ConvexReactClient, e: unknown) {
  // production's ConvexErrors read "[Request ID: …] Server Error", with what was thrown in `data`
  const message =
    e instanceof ConvexError ? `${e.message.split("\n")[0].replace(/ \[Request ID: \w+\]/, "")}: ${typeof e.data === "string" ? e.data : JSON.stringify(e.data)}` : e instanceof Error ? e.message : String(e);
  // a script from another origin, whose details the browser hides
  if (message === "Script error." || sent.has(message)) return;
  const stack = e instanceof Error ? e.stack : undefined;
  // a script that an app's built-in browser adds, like Instagram's
  if (stack?.includes("iabjs://") && !stack.includes(location.origin)) return;
  sent.add(message);
  convex.mutation(api.errors.report, { where: "client", message, stack, url: location.href, game: onScreen, agent: navigator.userAgent, built: Number(process.env.BUILT) }).catch(() => {});
}

/** Reports every uncaught error and rejection. A render that throws shows a way out in place of a blank page. */
export class Errors extends Component<{ convex: ConvexReactClient; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    report(this.props.convex, e);
  }
  error = (e: ErrorEvent) => report(this.props.convex, e.error ?? e.message);
  rejection = ({ reason }: PromiseRejectionEvent) => {
    // Safari fails a page's download when you reload or leave during it. That page is gone before this reports
    setTimeout(() => report(this.props.convex, reason), reason?.name === "ChunkLoadError" ? 5000 : 0);
  };
  componentDidMount() {
    addEventListener("error", this.error);
    addEventListener("unhandledrejection", this.rejection);
  }
  componentWillUnmount() {
    removeEventListener("error", this.error);
    removeEventListener("unhandledrejection", this.rejection);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-4 text-center">
        <p className="m-0 text-xl font-semibold tracking-wide opacity-75">This game broke, probably in an update. We&apos;ve logged it.</p>
        <div className="flex justify-center gap-2">
          <button className="primary px-4 py-2" onClick={() => location.reload()}>
            Reload
          </button>
          <button className="quiet px-4 py-2" onClick={() => location.assign(new URL(randomTable(), location.origin))}>
            Start a new table
          </button>
        </div>
      </main>
    );
  }
}
