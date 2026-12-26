#!/usr/bin/env bash
# Cuts the new Court deck out of the print-and-play PDF into public/kit/KC01.webp to KC31.webp.
# bash scripts/vaultcards.sh ".../Arcs Lost Vaults and Fated Leaders (Kit Three).pdf"
set -euo pipefail
pdf=$1
cd "$(dirname "$0")/.."
pages=$(mktemp -d)
trap 'rm -r "$pages"' EXIT
pdftoppm -r 300 -l 4 -png "$pdf" "$pages/p" 2>/dev/null
for n in $(seq 1 31); do
  cell=$(((n - 1) % 9))
  # 3 across, 3 down, 744×1039 each, inside the cut lines
  cwebp -quiet -q 80 -crop $((160 + cell % 3 * 744)) $((92 + cell / 3 * 1039)) 742 1036 "$pages/p-0$(((n - 1) / 9 + 1)).png" -o "public/kit/KC$(printf %02d "$n").webp"
done
