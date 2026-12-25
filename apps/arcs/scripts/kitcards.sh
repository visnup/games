#!/usr/bin/env bash
# Cuts Campaign Kit One's cards out of its Tabletop Simulator sheets into public/kit/<id>.webp, by the id of the card each replaces.
# bash scripts/kitcards.sh ".../Campaign Kit One/TTS Assets"
set -euo pipefail
sheets=$1
cd "$(dirname "$0")/.."
mkdir -p public/kit
cut() { # sheet, then cell=id…
  local sheet=$1 cell id
  shift
  for pair in "$@"; do
    cell=${pair%=*} id=${pair#*=}
    # 7 across, 4 down on 5209×4157
    cwebp -quiet -q 80 -crop $((cell % 7 * 5209 / 7)) $((cell / 7 * 4157 / 4)) 744 1039 "$sheets/$sheet.jpg" -o "public/kit/$id.webp"
  done
}
cut "Core Card Changes" 0=CC11 1=CC13 1=F410 2=CC14 3=CC12 3=F105 4=CC15 4=F1311 8=AID01B 9=AID02 10=AID04 11=AID03 12=AID05 13=SENIOR 14=AID06A 15=AID06B
cut "Core Card Changes Backs" 8=AID01A 14=PROBATE
cut "Small Fate Changes" 1=F113 3=F319 4=F504 6=F703 7=F706 8=F707 9=F803 10=F902 12=F1012 14=F1211 15=F1403 16=F1510 17=F2404
cut "Small Fate Changes Backs" 0=F101B 2=F312B 5=F701B 11=F1001B 13=F1208B
