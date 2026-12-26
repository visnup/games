/**
 * On a Plot chart with pointer marks: clicking the point under the pointer pins it and calls
 * `click` with its datum.
 */
export function pinnable<T>(plot: HTMLElement | SVGSVGElement, click: (d: T) => void) {
  plot.addEventListener("click", () => {
    const d = (plot as unknown as { value?: T }).value;
    if (d) click(d);
  });
  // Plot unpins on a click away from the pinned point, with no option to re-pin instead
  // (pointerdown in 0.6.19's pointer.js). After its own listener has unpinned, point and press
  // again where the click was. On the pinned marks Plot stays pinned, for these too.
  let pinned = false;
  plot.addEventListener("pointerdown", (event) => {
    const e = event as PointerEvent;
    if (e.pointerType !== "mouse" || !e.isTrusted) return;
    if (!(pinned = !pinned)) {
      const init = { clientX: e.clientX, clientY: e.clientY, pointerType: "mouse", bubbles: true };
      e.target!.dispatchEvent(new PointerEvent("pointermove", init));
      e.target!.dispatchEvent(new PointerEvent("pointerdown", init));
      pinned = true;
    }
  });
  plot.style.cursor = "pointer";
}
