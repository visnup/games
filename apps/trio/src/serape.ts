import { mulberry32, shuffle } from "kit/rng.ts";

const COLORS = ["#e3266f", "#ffc93c", "#19b3b1", "#f28c28", "#7cc242", "#8e44ad", "#2f6fd0", "#ff5fa2"];

/** A serape's stripes for a CSS background, the same every time for the same `key`. */
export function serape(key: string) {
  let hash = 0;
  for (const c of key) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  const rng = mulberry32(hash);
  const stops: string[] = [];
  let x = 0;
  const stripe = (color: string, width: number) => {
    stops.push(`${color} ${x}px ${x + width}px`);
    x += width;
  };
  for (const color of shuffle(COLORS, rng).slice(0, 5)) {
    stripe(color, 3 + Math.floor(rng() * 8));
    stripe(rng() < 0.6 ? "#2b1035" : "#fff3d6", 2);
  }
  return `repeating-linear-gradient(90deg, ${stops.join(", ")})`;
}
