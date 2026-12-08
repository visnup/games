#!/bin/bash
# Builds public/art/ from the Tabletop Simulator assets in tts/.
set -e
cd "$(dirname "$0")/.."
out=public/art
mkdir -p $out
webp() { cwebp -quiet -q "${Q:-80}" -alpha_q 90 "$@"; }

for f in clans uprising nobility gathering; do
  webp -resize 1000 0 tts/cards/$f.png -o $out/$f.webp
  webp -resize 160 0 tts/player/$f-order.png -o $out/$f-order.webp
done
webp -resize 2250 0 tts/cards/kingdom.png -o $out/kingdom.webp
webp -resize 250 0 tts/cards/kingdom-back.jpg -o $out/kingdom-back.webp
for f in wandering-embassy new-havens-harbour moonshine-cove the-syndicate royal-bank door-in-the-night; do
  webp -resize 400 0 tts/cards/$f.jpg -o $out/$f.webp
done

# The Map's window on the board, one band a Region.
webp -crop 1990 2290 3610 1424 -resize 1400 0 tts/board/board.jpg -o $out/highlands.webp
webp -crop 1990 3714 3610 1536 -resize 1400 0 tts/board/board.jpg -o $out/plateau.webp
webp -crop 1990 5250 3610 1570 -resize 1400 0 tts/board/board.jpg -o $out/lowlands.webp
webp -resize 1800 0 tts/board/councils.png -o $out/councils.webp

for f in influence-1 lore clash-1 clash-2 clash-3 round kingdoms-favour active-player; do
  webp -resize 96 0 tts/tokens/$f.png -o $out/$f.webp
done
du -sh $out
