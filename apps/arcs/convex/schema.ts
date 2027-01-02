import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { playersTable } from "kit/players.ts";
import { COLORS } from "../src/colors.ts";

/** A bot's kind: easy (`src/easy.ts`), medium (the default player) or hard (the learned one with search, `src/search.ts`). */
export const bot = v.union(v.literal("easy"), v.literal("default"), v.literal("hard"));

/** A color someone picked (`src/colors.ts`). */
export const color = v.union(...COLORS.map((c) => v.literal(c)));

/** What a game is played with, which a table picks. */
export const options = {
  leaders: v.optional(v.boolean()),
  /** How many lore cards each player drafts in a Leaders & Lore game, 1 when unset. */
  lores: v.optional(v.number()),
  campaign: v.optional(v.boolean()),
  /** Whether a campaign plays with Campaign Kit One. */
  kit: v.optional(v.boolean()),
  /** Whether a campaign with Campaign Kit One deals its new Fates (`src/halls.ts`). */
  halls: v.optional(v.boolean()),
  /** Whether a game not in a campaign plays with the new Court deck (`src/vaults.ts`). */
  vaults: v.optional(v.boolean()),
  /** Whether a Leaders & Lore game deals the new leaders and artifacts (`src/artifacts.ts`). */
  artifacts: v.optional(v.boolean()),
  /** A Politics card's id (`src/politics.ts`), "random", or empty for none. */
  politics: v.optional(v.string()),
  /** A Reach Feature's id (`src/features.ts`), "random", or empty for none. */
  feature: v.optional(v.string()),
  split: v.optional(v.boolean()),
  /** A setup card's name (`src/map.ts`), which only a game of its player count uses, or empty for a random one. */
  card: v.optional(v.string()),
  /** Whether the game has a Hint button. Until a table sets it, one person has it and more don't. */
  hints: v.optional(v.boolean()),
  /** How far back a player may take picks: none, their own back to the last that showed them something hidden, or any while they're the only person. "turn" when unset. */
  undo: v.optional(v.union(v.literal("off"), v.literal("turn"), v.literal("any"))),
};

/** What a table's next game will be, which anyone at the table can change. */
export const settings = {
  ...options,
  bots: v.array(bot),
  leaders: v.boolean(),
  campaign: v.boolean(),
  split: v.boolean(),
  /** How many people the table waits for. Once that many have a seat, the game can start itself (`games:fill`). 0 or unset doesn't wait. */
  people: v.optional(v.number()),
};

/** One thing said in a chat. With no `seat`, the site's owner said it. `pick` is the decision its sender had on screen. */
export const message = { at: v.number(), text: v.string(), seat: v.optional(v.number()), pick: v.optional(v.number()), rating: v.optional(v.union(v.literal("up"), v.literal("down"))) };

/** One thing said over a trade at a Summit (`src/haggle.ts`), before pick `n`. Its deals are the engine's. */
export const line = {
  seat: v.number(),
  n: v.number(),
  says: v.union(v.literal("offer"), v.literal("ask"), v.literal("deal"), v.literal("no")),
  trade: v.object({ give: v.array(v.any()), get: v.array(v.any()) }),
  change: v.optional(v.any()),
  last: v.optional(v.boolean()),
};

/** How fast others' plays show (`kit/speed.ts`). */
export const speed = v.union(v.literal("off"), v.literal("fast"), v.literal("slow"));

export default defineSchema({
  players: defineTable({ ...playersTable.validator.fields, color: v.optional(color) }).index("byLastSeen", ["table", "lastSeen"]),
  /** A person: what they set and where they've sat. A browser gets one once it has something to keep. A passkey signs other browsers in to it. */
  accounts: defineTable({
    /** The browser's id (`src/browser.ts`), which only it and the site's owner know. */
    browser: v.string(),
    name: v.optional(v.string()),
    /** Unset until they pick one. */
    speed: v.optional(speed),
    color: v.optional(color),
    tables: v.array(
      v.object({
        table: v.string(),
        player: v.id("players"),
        /** When they last opened it. */
        at: v.number(),
        /** They sat in its lobby, and no game has dealt them in since, as far as their own visits say. */
        lobby: v.optional(v.boolean()),
        /** Once they've archived it, with the chats they're in there, so a reply still reaches them. */
        archived: v.optional(v.object({ chats: v.array(v.object({ game: v.id("games"), seat: v.number() })) })),
      }),
    ),
    passkeys: v.optional(v.array(v.object({ id: v.string(), publicKey: v.bytes(), counter: v.number(), transports: v.optional(v.array(v.string())) }))),
    /** The hash of each signed-in browser's secret. */
    sessions: v.optional(v.array(v.string())),
  }).index("byBrowser", ["browser"]),
  /** What a passkey is being asked to sign. Its answer deletes it, or 5 minutes do. */
  challenges: defineTable({ value: v.string() }),
  /** `starts` is when its game starts itself. */
  lobbies: defineTable({ table: v.string(), starts: v.optional(v.number()), ...settings }).index("byTable", ["table"]),
  games: defineTable({
    table: v.string(),
    seed: v.number(),
    /** A person's seat keeps their name, so a page needn't read `players`: a ping rewrites a player every 5 seconds. A seat keeps the color its first person picked. */
    seats: v.array(v.union(v.object({ player: v.id("players"), name: v.optional(v.string()), color: v.optional(color) }), v.object({ bot: bot, color: v.optional(color) }))),
    ...options,
    /** Whether starting resources stay where setup puts them. Leaders & Lore games started before 2026-12-24 let players arrange them. */
    fixed: v.optional(v.boolean()),
    winner: v.optional(v.union(v.number(), v.null())),
    /** A person's seat whose turn ran out of actions. The game waits for them to confirm, so they can still undo. */
    held: v.optional(v.number()),
    /** The seat the game waits on. */
    turn: v.optional(v.number()),
    /** What the game waits on: the engine's task ("follow", "hits"), "prelude" or "pips" in a turn, or "confirm" when `held`. */
    step: v.optional(v.string()),
    /** Until a person makes a pick. */
    idle: v.optional(v.boolean()),
    /** Its table went back to the lobby before anyone picked. */
    dropped: v.optional(v.boolean()),
    /** When the last pick came in. */
    last: v.optional(v.number()),
    /** How far the game got: its act in a campaign, its chapter, and the chapter's round. */
    progress: v.optional(v.object({ act: v.optional(v.number()), chapter: v.number(), round: v.number() })),
    /** The versions the starting page was built with: its git commit, and its engine and bot hashes (`src/version.ts`). */
    versions: v.optional(v.record(v.string(), v.string())),
    /** Each seat's Power. */
    power: v.optional(v.array(v.number())),
  })
    .index("byTable", ["table"])
    .index("byLast", ["last"]),
  /** A game's picks in order, and whether each was a bot's. One document a game, so reading the log is one read. */
  logs: defineTable({
    game: v.id("games"),
    picks: v.array(v.number()),
    bots: v.array(v.boolean()),
    /** Which engine (`engines/`) made the picks from each `from` on. Games from before 2026-12-26 have none: `FIRST` made them all. */
    engines: v.optional(v.array(v.object({ engine: v.string(), from: v.number() }))),
  }).index("byGame", ["game"]),
  /** The device each person plays a game on, as of their last visit or resize. Kept off `games`, so an update doesn't rerun `games:get` for everyone watching. */
  devices: defineTable({
    game: v.id("games"),
    seat: v.number(),
    width: v.number(),
    height: v.number(),
    screen: v.array(v.number()),
    ratio: v.number(),
    coarse: v.boolean(),
    hover: v.boolean(),
    /** The last pointer used on the board: touch, mouse or pen. */
    input: v.optional(v.string()),
    /** The browser's id (`src/browser.ts`), to count a person's games across tables. */
    browser: v.optional(v.string()),
    /** The seconds each of their picks took since the last pick by anyone, by the game's `step`. Off `logs`, which every viewer rereads on every pick. */
    paces: v.optional(v.record(v.string(), v.array(v.number()))),
    /** Once they've opened a moment from the game's review. */
    reviewed: v.optional(v.boolean()),
  }).index("byGame", ["game", "seat"]),
  /** A finished game's review, worked out by someone's browser: everyone's lines, or a seat's marks. About 20 to 40 KB each, so kept off `games`. */
  reviews: defineTable({
    game: v.id("games"),
    seat: v.optional(v.number()),
    /** The rows' shape, then the engine and bots that worked them out (`src/components/results.ts`). */
    version: v.string(),
    /** `Point`s or `Reviewed`s (`src/plays.ts`), as JSON. */
    rows: v.string(),
  }).index("byGame", ["game", "seat"]),
  /** What the seat whose turn it is at a Summit (`from`) and a Rival have said over trades. The game's log gets only the trade they agree on. */
  haggles: defineTable({ game: v.id("games"), summit: v.string(), from: v.number(), to: v.number(), lines: v.array(v.object(line)) }).index("bySummit", ["game", "summit", "from", "to"]),
  /** Each distinct error, from a browser, Next's server or a bot, with how often it came up. */
  errors: defineTable({
    where: v.union(v.literal("client"), v.literal("server"), v.literal("bot")),
    message: v.string(),
    stack: v.optional(v.string()),
    url: v.optional(v.string()),
    game: v.optional(v.id("games")),
    /** The user agent of the browser that last reported it. */
    agent: v.optional(v.string()),
    count: v.number(),
    last: v.number(),
    /** When it was marked fixed. A report from a build made after then reopens it. */
    resolved: v.optional(v.number()),
    /** When a report reopened it. */
    reopened: v.optional(v.number()),
  }).index("byMessage", ["where", "message", "game"]),
  /** A game's chat between the people at its table and the site's owner. */
  chats: defineTable({
    game: v.id("games"),
    /** Oldest first. */
    messages: v.array(v.object(message)),
    /** When each seat last read it, or 0. */
    seen: v.array(v.number()),
    /** When the owner marked it as needing no reply. A later message needs one again. */
    resolved: v.optional(v.number()),
  }).index("byGame", ["game"]),
});
