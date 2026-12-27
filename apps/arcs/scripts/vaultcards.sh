#!/usr/bin/env bash
# Cuts the new Court deck, artifacts, leaders, Politics cards, and Reach Features out of the print-and-play PDF into public/kit: KC01.webp to KC31.webp,
# KA01.webp to KA11.webp, LEAD17.webp to LEAD26.webp, chaotic.webp to conniving.webp, the Features,
# and the Fated Leaders' support cards (KA12, KC32 and FL08 to FL16). Their tokens go into public/tokens.
# bash scripts/vaultcards.sh ".../Arcs Lost Vaults and Fated Leaders (Kit Three).pdf"
set -euo pipefail
pdf=$1
cd "$(dirname "$0")/.."
pages=$(mktemp -d)
trap 'rm -r "$pages"' EXIT
pdftoppm -r 300 -l 15 -png "$pdf" "$pages/p" 2>/dev/null
# cut PAGE CELL NAME: 3 across, 3 down, 744×1039 each, inside the cut lines
cut() { cwebp -quiet -q 80 -crop $((160 + $2 % 3 * 744)) $((92 + $2 / 3 * 1039)) 742 1036 "$pages/p-$(printf %02d "$1").png" -o "public/kit/$3.webp"; }
for n in $(seq 1 31); do cut $(((n - 1) / 9 + 1)) $(((n - 1) % 9)) "KC$(printf %02d "$n")"; done
for n in $(seq 1 11); do cut $(((n - 1) / 9 + 6)) $(((n - 1) % 9)) "KA$(printf %02d "$n")"; done
n=$((14 * 9 + 6))
for card in KA12 FL08 FL09 FL10 FL11 FL12 FL13 FL14 KC32 FL16; do
  cut $((n / 9)) $((n % 9)) "$card"
  n=$((n + 1))
done
# the leaders, 2 across, 2 down, then the Politics cards and Features
n=0
for card in LEAD{17..26} chaotic corrupt cordial bloody pragmatic conniving current vaults storm void; do
  cwebp -quiet -q 80 -crop $((454 + n % 2 * 825)) $((240 + n % 4 / 2 * 1413)) 820 1408 "$pages/p-$(printf %02d $((n / 4 + 8))).png" -o "public/kit/$card.webp"
  n=$((n + 1))
done
# the counters: the Current's front and back, the Psionic Storm and the Void
token() { cwebp -quiet -q 85 -crop "$2" "$3" 290 290 "$pages/p-13.png" -o "public/tokens/$1.webp"; }
token current 539 233
token counter 539 1652
token storm 835 528
token void 835 233
