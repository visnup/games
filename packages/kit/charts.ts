import { mkdirSync, writeFileSync } from "node:fs";

/** Dark mode flips lightness and keeps hue, so paper goes dark and ink light. */
const INVERT = "@media (prefers-color-scheme: dark) { :root { filter: invert(1) hue-rotate(180deg); background: none !important } }";

/** Writes `svg` to `dir`/`name`.svg, with `css` for dark mode. */
export function write(dir: URL, name: string, svg: Element, css = INVERT) {
  const ns = "http://www.w3.org/2000/svg";
  svg.setAttribute("xmlns", ns);
  const dark = svg.ownerDocument.createElementNS(ns, "style");
  dark.textContent = css;
  svg.prepend(dark);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${name}.svg`, dir), svg.outerHTML + "\n");
}

/** A tick's value with its sign: "+2", "−0.3" or "0". */
export const signedTick = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x)}`;
