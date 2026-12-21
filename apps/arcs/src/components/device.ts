import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { browser } from "../browser.ts";

/** Reports the device `me` plays `game` on: once on arrival, then after a resize settles or the pointer changes. */
export function useDevice(game: Id<"games">, me?: Id<"players">) {
  const save = useMutation(api.games.device);
  useEffect(() => {
    if (!me || game === "test") return;
    let input: string | undefined;
    let sent = "";
    const send = () => {
      const device = {
        width: innerWidth,
        height: innerHeight,
        screen: [screen.width, screen.height],
        ratio: devicePixelRatio,
        coarse: matchMedia("(pointer: coarse)").matches,
        hover: matchMedia("(hover: hover)").matches,
        input,
        browser: browser(),
      };
      if (JSON.stringify(device) === sent) return;
      sent = JSON.stringify(device);
      save({ game, player: me, device }).catch(() => {});
    };
    let timer: ReturnType<typeof setTimeout>;
    const resized = () => {
      clearTimeout(timer);
      timer = setTimeout(send, 1000);
    };
    const pointed = (e: PointerEvent) => {
      if (e.pointerType === input) return;
      input = e.pointerType;
      send();
    };
    send();
    addEventListener("resize", resized);
    addEventListener("pointerdown", pointed);
    return () => {
      clearTimeout(timer);
      removeEventListener("resize", resized);
      removeEventListener("pointerdown", pointed);
    };
  }, [game, me, save]);
}
