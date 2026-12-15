#!/bin/bash
# Hard at 5 players, logged to dataset/five$S/log.txt:
#   1. cards: 1,500 games of 5 played by `hard`, its card decisions played out to the end on 16
#      redeals, then the card model refit to rounds 1 to 3's data and these, and compared with
#      round 3's at 5, 4, 3 and 2 players.
#   2. actions: action round 9 with 5-player data (`round.sh`, PLAYERS=5,4,3,2).
#   3. search: the online Hard with round 9's action model against a Hard field at 5.
#   S=smoke GAMES=4 N=40 SEARCH=2 TREES=20 bash scripts/five.sh, then delete what it wrote
#   nohup bash ../../packages/kit/queue.sh bash scripts/five.sh &
set -e
cd "$(dirname "$0")/.."
D=dataset
L=$D/five$S
mkdir -p $L
exec > >(tee -a $L/log.txt) 2>&1
echo "$(date) cards"
timeout 10800 node scripts/dataset.ts --n ${GAMES:-1500} --players 5 --play hard --out $D/data-5p$S | grep --line-buffered -v "^shard:"
timeout 3600 uv run scripts/learn.py ${TREES:-500} $D/model-5p$S.json $D/data $D/data-r2 $D/data-5p$S $D/data-r3 >$L/trees.txt 2>&1
grep -A3 '^held out' $L/trees.txt
for p in 5 4 3 2; do
  timeout 3600 node scripts/sim.ts --players $p --n ${N:-20000} --test hard,hard#$D/model-5p$S.json --field league | grep -v "^simulate:"
done
echo "$(date) actions"
env SMOKE=0 PLAYERS=5,4,3,2 NAME=9$S ${S:+DIRS=$D/actions-r9$S} GAMES=${GAMES:-600} bash scripts/round.sh 9
echo "$(date) search"
timeout 14400 node scripts/sim.ts --players 5 --n ${SEARCH:-1000} --test expert,expert@$D/actions-model-r9$S.json --field hard | grep -v "^simulate:"
echo "$(date) done"
