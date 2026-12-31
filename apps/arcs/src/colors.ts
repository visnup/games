export const COLORS = ["red", "teal", "gold", "white", "pink"] as const;
export type Color = (typeof COLORS)[number];

/** The colors a game can use. A campaign's Conspiracy tokens have no pink. */
export const palette = (campaign?: boolean) => (campaign ? COLORS.slice(0, 4) : COLORS);

/** Each person's color: the one they want, unless someone before them has it or the game can't use it. */
export const allot = (wanted: (Color | undefined)[], campaign?: boolean) => wanted.map((c, i) => (c && wanted.indexOf(c) === i && palette(campaign).includes(c) ? c : undefined));

/** Each seat's place in `COLORS`. A seat without a color gets its own place's, or the first one free. */
export function colorsOf(seats: { color?: Color }[]) {
  const out = seats.map(({ color }) => (color ? COLORS.indexOf(color) : -1));
  out.forEach((c, seat) => {
    if (c < 0 && !out.includes(seat)) out[seat] = seat;
  });
  return out.map((c, seat) => {
    if (c < 0) out[seat] = COLORS.findIndex((_, i) => !out.includes(i));
    return out[seat];
  });
}
