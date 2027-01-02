#!/usr/bin/env bash
# bash scripts/release.sh check 1340000: every check before a push, on the last commit. With a new engine, it also fuzzes
# and compares with the live one, on seeds from the number given. Read what compare prints before the push.
# bash scripts/release.sh push: pushes the last commit, waits until it's live, and plays a few picks on the site.
set -uo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin
case "${1:-}" in
check)
  out=$(mktemp -d)
  run() { # name, seconds, command…
    local name=$1 start=$SECONDS
    timeout "$2" "${@:3}" >"$out/$name" 2>"$out/$name.err" || touch "$out/$name.failed"
    echo "$name: $((SECONDS - start)) s" >&2
  }
  newest() { node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).at(-1)'; }
  live=$(git show origin/main:./engines/list.json | newest)
  run freeze 60 node scripts/freeze.ts --check &
  run preflight 250 node scripts/preflight.ts &
  run rules 280 node --test --test-concurrency=8 'src/**/*.test.ts' &
  if [ "$live" != "$(newest <engines/list.json)" ]; then
    from=${2:?an unused seed to fuzz from}
    WORKERS=12 run fuzz 400 node scripts/fuzz.ts --n 3000 --from "$from" &
    WORKERS=3 run fuzz-base 400 node scripts/fuzz.ts --n 6000 --base --from "$((from + 10000))" &
    WORKERS=3 run compare 300 node scripts/compare.ts --n 200 --engine "$live" &
    WORKERS=1 run compare-base 300 node scripts/compare.ts --n 200 --base --engine "$live" &
  fi
  wait
  # Hard thinks on every core, so its test runs alone
  run browser 300 pnpm exec playwright test --reporter=line --workers=4 --grep-invert "last chapter against Hard"
  run browser-hard 170 pnpm exec playwright test --reporter=line --workers=1 --timeout=150000 -g "last chapter against Hard"
  grep -hE "^ℹ (pass|fail)|^✖|live games|^ +[0-9]+ (passed|failed|flaky)|games, " "$out"/{rules,preflight,browser,browser-hard,fuzz,fuzz-base} 2>/dev/null
  grep -H " × " -A3 "$out"/{fuzz,fuzz-base,compare,compare-base} 2>/dev/null | sed "s#$out/##"
  grep -q " × " "$out"/fuzz* 2>/dev/null && touch "$out/fuzz.failed"
  failed=$(cd "$out" && ls | sed -n 's/\.failed$//p')
  [ -z "$failed" ] && echo "all passed in $SECONDS s" && exit
  echo "failed:" $failed "(in $out)"
  exit 1
  ;;
push)
  sha=$(git rev-parse HEAD)
  git push -q origin "$sha:main" || exit 1
  for _ in $(seq 60); do
    curl -s https://arcs.place/api/version | grep -q "${sha:0:8}" && live=1 && break
    sleep 5
  done
  [ -z "${live:-}" ] && echo "not live after $SECONDS s" && exit 1
  echo "live after $SECONDS s"
  timeout 200 node scripts/smoke.ts && node scripts/errors.ts && echo "done after $SECONDS s"
  ;;
*) sed -n 2,4p "$0" && exit 1 ;;
esac
