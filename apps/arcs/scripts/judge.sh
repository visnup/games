#!/usr/bin/env bash
# Rules on each question file from rules/prompt.md and rules/corpus.md alone, one judge per file, in parallel.
# Each answer goes beside its question as <name>.ruling.md.
# bash scripts/judge.sh questions/*.md, or MODEL=opus bash scripts/judge.sh …
set -euo pipefail
cd "$(dirname "$0")/.."
prompt=$(cat rules/prompt.md)
corpus=$(cat rules/corpus.md)
for q in "$@"; do
  out="${q%.md}.ruling.md"
  # no tools, and no CLAUDE.md, skills or memory that describe the engine
  printf '%s\n\n# The corpus\n\n%s\n\n# The question\n\n%s\n' "$prompt" "$corpus" "$(cat "$q")" |
    (cd "$(mktemp -d)" && claude -p --model "${MODEL:-sonnet}" --safe-mode --tools "" --no-session-persistence) >"$out" &
  # the first call alone writes the corpus to the prompt cache, so the rest read it at about a twentieth of the cost
  [ "$q" = "$1" ] && wait
done
wait
echo "judged $#" >&2
