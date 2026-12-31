import { ConvexHttpClient } from "convex/browser";
import type { FunctionReturnType } from "convex/server";
import type { NextApiRequest, NextApiResponse } from "next";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { api } from "../../../convex/_generated/api";
import { art } from "../../components/art";
import { allot, colorsOf } from "../../colors.ts";
import { HUE_NAMES, HUES, LEVELS } from "../../components/seats";
import { actName } from "../../describe.ts";
import { type Game, randomPolicy } from "../../game.ts";
import { pastOf } from "../../past.ts";
import { replay, setup } from "../../replay.ts";

const SIZE = { width: 1200, height: 630 };
const SHADE = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><linearGradient id="shade"><stop offset=".28" stop-color="#14112a" stop-opacity=".98"/><stop offset=".52" stop-color="#14112a" stop-opacity=".82"/><stop offset=".72" stop-color="#14112a" stop-opacity="0"/></linearGradient><rect width="1200" height="630" fill="url(#shade)"/></svg>',
);

/** The game's board as it stands. */
async function board(saved: NonNullable<FunctionReturnType<typeof api.games.get>>) {
  const people = { ...setup(saved), bots: saved.seats.map(() => false as const) };
  const past = await pastOf(people, saved.log, saved.engines);
  return draw(replay(people, saved.log, {}, undefined, past?.start).game, saved.seed, colorsOf(saved.seats));
}

/** A board for a table with no game yet, from a bot game: Medium's, or in a campaign, where Medium takes seconds, random picks. */
function stock(campaign: boolean) {
  const seed = campaign ? 12 : 8;
  let picks = campaign ? 400 : 260;
  const enough = new Error("enough");
  let game: Game;
  try {
    replay({ players: 4, seed, bots: Array(4).fill("default"), campaign, split: true, fixed: true }, [], { "campaign default": randomPolicy }, (g) => {
      game = g;
      if (!picks--) throw enough;
    });
  } catch (e) {
    if (e !== enough) throw e;
  }
  return draw(game!, seed);
}

async function draw(game: Game, seed: number, colors = HUES.map((_, i) => i)) {
  const map = await art(game, seed, colors, { ...SIZE, x: 840, y: 325, scale: 1.3 });
  const board = await sharp(map, { unlimited: true }).png().toBuffer();
  return sharp(board).composite([{ input: SHADE }, { input: "public/share-title.png", left: 64, top: 40 }]);
}

/** The preview image of a link to `?table=`, or to its game `?n=`: who's playing, what, and how far it got. */
export default async function card({ query }: NextApiRequest, res: NextApiResponse) {
  const table = String(query.table).slice(0, 40);
  const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
  const game = await (query.n ? convex.query(api.games.nth, { table, n: Number(query.n) }) : convex.query(api.games.get, { table }));
  const lobby = game ? null : await convex.query(api.lobbies.get, { table });
  const waiting = game ? [] : await convex.query(api.players.active, { table, now: Date.now() });
  const { campaign, leaders } = (game ?? lobby)!;
  const colors = colorsOf(
    game
      ? game.seats
      : allot(
          waiting.map((p) => p.color),
          campaign,
        ).map((color) => ({ color })),
  );
  const name = (s: number) => {
    const seat = game!.seats[s];
    return "bot" in seat ? `${LEVELS[seat.bot].name} bot` : (seat.name ?? HUE_NAMES[colors[s]]);
  };
  const rows = game
    ? game.seats.map((_, s) => ({ name: name(s), color: HUES[colors[s]], power: game.power?.[s] ?? 0, won: game.winner === s }))
    : waiting.map((p, s) => ({ name: p.name ?? HUE_NAMES[colors[s]], color: HUES[colors[s]], power: undefined, won: false }));
  const kind = campaign ? "Campaign" : leaders ? "Leaders & Lore" : "Base game";
  const p = game?.progress;
  const standing = !game
    ? "Come take a seat"
    : game.winner !== undefined
      ? game.winner === null
        ? "Over"
        : `${name(game.winner)} won`
      : p
        ? [p.act && actName(p.act), `Chapter ${p.chapter}`].filter(Boolean).join(", ")
        : "Just started";
  const image = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", color: "#f4f1ea" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: 620, padding: "0 0 56px 64px" }}>
        <div style={{ fontSize: table.length > 14 ? 56 : 76, letterSpacing: -2 }}>{table}</div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 30, color: "#a9a5bd" }}>{`${kind} · ${standing}`}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 28, gap: 10 }}>
          {rows.slice(0, 5).map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", fontSize: 32 }}>
              <div style={{ width: 450, color: r.color, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{r.won ? `${r.name} 🎉` : r.name}</div>
              {r.power !== undefined && <div style={{ width: 60, display: "flex", justifyContent: "flex-end" }}>{r.power}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>,
    SIZE,
  );
  const words = Buffer.from(await image.arrayBuffer());
  const behind = await (game
    ? board(game).catch((e) => {
        console.error(e);
        return stock(!!campaign);
      })
    : stock(!!campaign));
  res.setHeader("Content-Type", "image/webp");
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
  // `composite` replaces an earlier one, so the board is flat before the words go on
  res.send(
    await sharp(await behind.png().toBuffer())
      .composite([{ input: words }])
      .webp({ quality: 84 })
      .toBuffer(),
  );
}
