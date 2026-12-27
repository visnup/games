#!/usr/bin/env bash
# Cuts the new Fates' cards out of Campaign Kit One's Tabletop Simulator sheets into public/kit: a card by its Fate's code and number,
# an objective with a B after it, and the Fate card itself as FATE25.webp and on. `NEW_FATES` and `HALLS_CARDS` use the same ids.
# bash scripts/fatecards.sh ".../Campaign Kit One/TTS Assets"
set -euo pipefail
sheets=$1
cd "$(dirname "$0")/.."
# cut SHEET CELL NAME: 7 across, 744×1039 each
cut() { cwebp -quiet -q 80 -crop $(($2 % 7 * 744 + 1)) $(($2 / 7 * 1039 + 1)) 742 1036 "$sheets/$1.jpg" -o "public/kit/$3.webp"; }
# fate CELL ID: 4 across, 827×1417 each
fate() { cwebp -quiet -q 80 -crop $(($1 % 4 * 827 + 38)) $(($1 / 4 * 1417 + 36)) 750 1342 "$sheets/Fate Cards.jpg" -o "public/kit/FATE$2.webp"; }
fate 0 25
for n in 2 3 8 9 10 11 12 13 18 19; do cut Councilor $((n - 1)) "CO$(printf %02d "$n")"; done
for n in 1 2 7 8 17 18 19; do cut "Councilor Backs" $((n - 1)) "CO$(printf %02d "$n")B"; done
fate 1 26
for n in 2 3 4 5 7 8 12 13 14 19 20 21 22; do cut Radical $((n - 1)) "RA$(printf %02d "$n")"; done
for n in 1 11 18; do cut "Radical Backs" $((n - 1)) "RA$(printf %02d "$n")B"; done
# the Cadres, 295 across, cut around their art, damaged on the back
i=0
for r in weapon fuel material psionic relic; do
  cwebp -quiet -q 85 -crop $((i * 295 + 11)) 55 250 250 "$sheets/Cadre Tokens.jpg" -o "public/tokens/cadre-$r.webp"
  cwebp -quiet -q 85 -crop $((i * 295 + 11)) 55 250 250 "$sheets/Cadre Tokens Backs.jpg" -o "public/tokens/cadre-$r-back.webp"
  i=$((i + 1))
done
fate 2 27
for n in 2 3 5 6 7 12 13; do cut Socialite $((n - 1)) "SO$(printf %02d "$n")"; done
cut "Socialite Backs" 0 SO01B
cut "Socialite Backs" 10 SO11B
fate 4 28
for n in 2 3 5 10; do cut Boss $((n - 1)) "BO$(printf %02d "$n")"; done
cut "Boss Backs" 0 BO01B
cut "Boss Backs" 8 BO09B
fate 3 29
for n in 2 3 5 6 7 8 11; do cut Spymaster $((n - 1)) "SP$(printf %02d "$n")"; done
cut "Spymaster Backs" 0 SP01B
cut "Spymaster Backs" 8 SP09B
fate 6 30
cut Machine 1 MA02
cut Machine 2 MA03
cut "Machine Backs" 0 MA01B
fate 5 31
for n in 2 3 4 5 6 7 8 9 10 11 12 13; do cut Herald $((n - 1)) "HE$(printf %02d "$n")"; done
cut "Herald Backs" 0 HE01B
