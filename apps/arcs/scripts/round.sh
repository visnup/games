#!/bin/bash
# Round $1 of the action model. Everything about the run is in dataset/ra$1/: log.txt, run.json
# (the knobs and the stages, for scripts/status.ts) and events.jsonl (when each stage started and
# ended).
#   1. A smoke test: this whole script at a tiny size, as round $1smoke, unless SMOKE=0.
#   2. data: $GAMES games a player count (600), played by today's `hard` in every seat, each
#      action decision's default pick and up to 7 other candidates played out on 32 redeals
#      to the end of the chapter.
#   3. train: $TREES trees (500) fit to action rounds 1 to $1, into dataset/actions-model-r$1.json.
#   4. compare: `hard` with the new model against `hard` today, against the league and against
#      a table of today's `hard`, $N games a player count (20000).
#   LEADERS=1 plays the data with Leaders & Lore, and compares with and without them.
#   PLAYERS=5,4,3,2 picks the player counts for the data and the compare (4,3,2).
#   scripts/round.sh 3
set -e
round=$1
cd "$(dirname "$0")/.."
D=dataset
id=${NAME:-$round}
L=$D/ra$id
games=${GAMES:-600}
trees=${TREES:-500}
data=$D/actions-r$id
# learn.py holds out the last directory and stops early on it. Rounds 3 on play out only to the
# chapter's end, on a smaller scale, so round 2's full games go last. Rounds 5 to 7 wrote the
# Court features that tied and were deleted, so their rows are wider.
dirs=${DIRS:-$(for r in $(seq 1 "$round"); do case $r in (2 | 5 | 6 | 7) ;; (*) echo $D/actions-r$r ;; esac; done; echo $D/actions-r2)}
model=$D/actions-model-r$id.json
counts=$(echo ${PLAYERS:-4,3,2} | tr , " " | wc -w)
compares=$(((${LEADERS:+2}+0 > 0 ? 4 : 2) * counts))

. ../../packages/kit/lock.sh
lock "arcs action round $round"

if [ "${SMOKE:-1}" != 0 ]; then
  s=${round}smoke
  clean() { rm -rf $D/actions-r$s $D/actions-model-r$s.json $D/ra$s; }
  clean
  SMOKE=0 NAME=$s DIRS=$D/actions-r$s GAMES=24 TREES=20 N=200 bash scripts/round.sh "$round"
  clean
fi

mkdir -p $L
exec > >(tee -a $L/log.txt) 2>&1
start=$(date +%s)
rm -f $L/usage.jsonl
: >$L/events.jsonl
echo "{ \"round\": \"a$id\", \"prev\": \"a$((round - 1))\", \"start\": ${start}000, \"games\": $games, \"trees\": $trees, \"data\": \"$data\", \"compares\": $compares, \"deals\": 32, \"chapters\": 0, \"stages\": [\"data\", \"train\", \"compare\"] }" >$L/run.json
echo "$(date) action round $id: $games games, $trees trees"

ev() { echo "{\"t\":$(date +%s)000,\"stage\":\"$stage\",\"state\":\"$1\"}" >>$L/events.jsonl; }
begin() { stage=$1 && ev start; }
end() { ev ${1:-done} && echo "  [$((($(date +%s) - start) / 60)) min, $(date +%H:%M)] $stage${1:+ $1}" && stage=; }
trap '[ -z "$stage" ] || ev failed' EXIT

begin data
timeout 18000 node scripts/dataset.ts --n $games --players ${PLAYERS:-4,3,2} --actions 8 --deals 32 --chapters 0 --play hard --out $data | grep --line-buffered -v "^shard:"
end

begin train
timeout 3600 uv run scripts/learn.py $trees $model $dirs >$L/trees.txt 2>&1
grep -A3 '^held out' $L/trees.txt
end

begin compare
for leaders in "" ${LEADERS:+--leaders}; do
  for field in league hard; do
    for p in $(echo ${PLAYERS:-4,3,2} | tr , " "); do
      timeout 3600 node scripts/sim.ts --players $p --n ${N:-20000} --test hard,hard@$model --field $field $leaders | grep -v "^simulate:" | tee -a $L/compare.txt
    done
  done
done
end
echo "$(date) action round $id: done"
