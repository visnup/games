import { readFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import type { Game } from "../game.ts";
import { Map } from "./Map";
import { Colors, HUES } from "./seats";

// what the map takes from `globals.css`
const VARS = { "var(--table)": "#14112a", "var(--void)": "#0c0a1c", "var(--accent)": "#f2b134" };

/** Björn Ottosson's Oklab (bottosson.github.io/posts/oklab), as `color-mix` uses it. */
const oklab = (color: string) => {
  const hex = { black: "#000000", white: "#ffffff" }[color] ?? (color.length === 4 ? color.replace(/\w/g, "$&$&") : color);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const hex = ([L, a, b]: number[]) => {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((x) => x ** 3);
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const byte = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c)));
  return `#${rgb.map((c) => byte(c).toString(16).padStart(2, "0")).join("")}`;
};
const mix = (_: string, a: string, p: string, b: string) => hex(oklab(a).map((x, i) => (x * +p + oklab(b)[i] * (100 - +p)) / 100));

/** An image the map shows, small: the server decodes it again each time it's drawn. */
async function small(href: string) {
  if (!href.startsWith("data:")) return sharp(await readFile(`public${href}`)).resize({ width: 480, withoutEnlargement: true });
  // a planet's blurry wash, whose filters are slow at full size
  const svg = decodeURIComponent(href.slice(href.indexOf(",") + 1));
  return sharp(Buffer.from(svg.replace(/ width="(\d+)" height="(\d+)"/, (_, w, h) => ` width="${Math.ceil(w / 4)}" height="${Math.ceil(h / 4)}"`)));
}

/** `game`'s map in its seats' `colors` as an SVG of `width` by `height`, centered at `x`, `y`, for the server to draw. It has no words, since the server has no fonts. */
export async function art(game: Game, seed: number, colors: number[], { width, height, x, y, scale }: Record<"width" | "height" | "x" | "y" | "scale", number>) {
  let svg = renderToStaticMarkup(
    <Colors value={colors}>
      <Map game={game} seed={seed} lit={new Set()} picked={[null, null]} onPick={() => {}} all={false} />
    </Colors>,
  )
    .replace(/var\(--seat(\d), #\w+\)/g, (_, seat) => HUES[colors[seat]])
    .replace(/<(text|foreignObject|title)\b[\s\S]*?<\/\1>/g, "")
    // the pills behind the clusters' numbers
    .replace(/<rect[^>]*class="fill-\(--table\)[^>]*><\/rect>/g, "")
    .replace(/<svg [^>]*>/, "<g>")
    .replace(/<\/svg>$/, "</g>")
    .replace(/var\(--(table|void|accent)\)/g, (v) => VARS[v as keyof typeof VARS]);
  for (let was = ""; was !== svg;) {
    was = svg;
    svg = svg.replace(/color-mix\(in oklab, ([#\w]+) ([\d.]+)%, ([#\w]+)\)/g, mix);
  }
  const hrefs = [...new Set([...svg.matchAll(/<image href="([^"]+)"/g)].map((m) => m[1]))];
  const images = await Promise.all(hrefs.map(async (h) => [h, await (await small(h)).png().toBuffer({ resolveWithObject: true })] as const));
  const symbols = images.map(([href, { data, info }], i) => {
    svg = svg.replaceAll(`<image href="${href}"`, `<use href="#image${i}"`);
    return `<symbol id="image${i}" viewBox="0 0 ${info.width} ${info.height}" preserveAspectRatio="none"><image href="data:image/png;base64,${data.toString("base64")}" width="${info.width}" height="${info.height}"/></symbol>`;
  });
  svg = svg.replaceAll("</image>", "</use>");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs>${symbols.join("")}</defs><rect width="100%" height="100%" fill="${VARS["var(--void)"]}"/><g transform="translate(${x} ${y}) scale(${scale})">${svg}</g></svg>`,
  );
}
