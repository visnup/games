import type { Infer } from "convex/values";
import type { bot } from "../../convex/schema";
import { createContext } from "react";
import type { Game } from "../game.ts";

/** Each color, in the order of `COLORS`, and its name. */
export const HUES = ["#ef6f4f", "#3fb8af", "#f2b134", "#e8e6e3", "#f08cc4"];
export const HUE_NAMES = ["Red", "Teal", "Gold", "White", "Pink"];
/** Each seat's color on the page: `Board` sets the variable where a game's people picked others. */
export const SEATS = HUES.map((hue, seat) => `var(--seat${seat}, ${hue})`);
/** Each seat's place in `HUES`, for what a color alone can't draw: names, a ship's print and a Conspiracy token. */
export const Colors = createContext(HUES.map((_, seat) => seat));
export const SUIT_COLORS: Record<string, string> = {
  administration: "#888886",
  aggression: "#a72024",
  construction: "#de9043",
  mobilization: "#31869b",
  zeal: "#c22530",
  wisdom: "#3d4483",
  introspection: "#8f8587",
  event: "#5b4a7a",
};
/** The campaign's Imperial ships, Blight and Free buildings, seated past the players. */
const CAMPAIGN_SEATS = ["#a58cf0", "#8ea65c", "#8fa3b8"];
export const CAMPAIGN_NAMES = ["the Empire", "the Blight", "the Free States"];

/** Lost Vaults' cities, seated past the players. */
const VAULTS = "#9a9a98";
export const VAULTS_NAME = "the Vaults";

/** A seat's color, a campaign's Imperial, Blight and Free seats included, or `~s`'s. */
export const tint = (game: Game, s: number) => (s < 0 ? SEATS[~s] : s < game.n ? SEATS[s] : game.ownerless(s) ? VAULTS : CAMPAIGN_SEATS[s - game.n]);
/** How `s`'s piece of a `kind` draws: the Empire's ships have their own shape, and the Blight's are Blight. */
export function shape(game: Game, s: number, kind: string) {
  if (s === game.n && kind === "ship") return "imperial";
  if (s === game.n + 1) return { ship: "blight", broken: "damaged blight" }[kind] ?? kind;
  return kind;
}
/** A seat's color name, or the campaign seat's. `~s` is a color nobody plays. */
export const seatName = (game: Game) => (s: number) => (s < 0 ? HUE_NAMES[~s] : s < game.n ? HUE_NAMES[s] : game.ownerless(s) ? VAULTS_NAME : CAMPAIGN_NAMES[s - game.n]);

export type Level = Infer<typeof bot>;
export const LEVELS: Record<Level, { name: string; title: string }> = {
  easy: { name: "Easy", title: "For a first game: it keeps its turns simple and battles only when the odds are plain" },
  default: { name: "Medium", title: "The default player's rules" },
  hard: { name: "Hard", title: "Learned models for cards and actions, checking its best actions by playing them out" },
};
