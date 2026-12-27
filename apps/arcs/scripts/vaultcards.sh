#!/usr/bin/env bash
# Cuts the new Court deck, artifacts, leaders, and Politics cards out of the print-and-play PDF into public/kit: KC01.webp to KC31.webp,
# KA01.webp to KA11.webp, LEAD17.webp to LEAD22.webp, and chaotic.webp to conniving.webp.
# bash scripts/vaultcards.sh ".../Arcs Lost Vaults and Fated Leaders (Kit Three).pdf"
set -euo pipefail
pdf=$1
cd "$(dirname "$0")/.."
pages=$(mktemp -d)
trap 'rm -r "$pages"' EXIT
pdftoppm -r 300 -l 11 -png "$pdf" "$pages/p" 2>/dev/null
# cut PAGE CELL NAME: 3 across, 3 down, 744×1039 each, inside the cut lines
cut() { cwebp -quiet -q 80 -crop $((160 + $2 % 3 * 744)) $((92 + $2 / 3 * 1039)) 742 1036 "$pages/p-$(printf %02d "$1").png" -o "public/kit/$3.webp"; }
for n in $(seq 1 31); do cut $(((n - 1) / 9 + 1)) $(((n - 1) % 9)) "KC$(printf %02d "$n")"; done
for n in $(seq 1 11); do cut $(((n - 1) / 9 + 6)) $(((n - 1) % 9)) "KA$(printf %02d "$n")"; done
# the leaders, 2 across, 2 down, and the Politics cards, which start halfway down the page after two Fated Leaders
n=0
for card in LEAD{17..22} - - - - chaotic corrupt cordial bloody pragmatic conniving; do
  [ "$card" = - ] || cwebp -quiet -q 80 -crop $((454 + n % 2 * 825)) $((240 + n % 4 / 2 * 1413)) 820 1408 "$pages/p-$(printf %02d $((n / 4 + 8))).png" -o "public/kit/$card.webp"
  n=$((n + 1))
done
