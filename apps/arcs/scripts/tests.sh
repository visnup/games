#!/usr/bin/env bash
# Writes src/cards/<id>.test.ts for each card id, or src/rules/<section>.test.ts for each rules section, from its text and FAQ in rules/corpus.md, one writer each, in parallel.
# bash scripts/tests.sh BC09 7.7, or MODEL=opus bash scripts/tests.sh …
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p src/cards src/rules
guide=$(
  cat <<'EOF'
Write tests for one Arcs card (a Court card, a Leader or a Lore card), or for one numbered section of the base game's rules, from its text and its FAQ answers in the corpus below. Read the rules it relies on in the corpus too. For a rules section, write a test for each rule in it with a "may", "each", "any", a count, a limit or an exception, and skip rules about the campaign.

- Write 1 test for a simple card. Write 2 or 3 for a card with a "may", an "each", a count, a choice or an FAQ answer. Aim each test at what an implementation most likely gets wrong: a "may" never offered or made mandatory, "each" coded as "one", a choice the engine makes for the player, the wrong timing or owner, a count that misses a holding.
- Name each test `<id> <ability>: <what it checks>`. Put the deciding words of the card, rule or FAQ in a one-line comment above the assertion.
- Test what the texts say, not what seems likely. If the texts leave a point open, don't test it.
- Assert on public state and on the options in `g.decision()` or `g.actions(...)`. Never reach into anything not shown below.
- `g.apply` often pushes follow-up tasks onto `g.stack`, like a steal's choice of Rival. `g.decision()` resolves each task with one option and returns the next real choice. Call it before asserting on the result. It returns null once nothing is left to choose, so read its options as `g.decision()?.options ?? []` when the answer may be none.
- After a player plays a card to follow, the engine asks first whether to seize the initiative. `{ kind: "seize", card: null }` declines.
- `turn` and `prelude` default to an Aggression card with 3 pips. The engine doesn't offer a spend that would do nothing, like a Weapon on an Aggression turn, so pick a suit where the action matters.
- Pick an option by its exact value with `isDeepStrictEqual`, not by its kind alone. Several options can share a kind and card: a Guild card's Prelude also offers `{ kind: "prelude", card, empty: true }`, which discards it for nothing.
- Print only the TypeScript file, with no code fence and no prose. It sits in src/cards/ or src/rules/, so import from "../game.ts" and so on. Import the helpers from "../test.ts". Don't copy them.

# The engine's types and fields (src/game.ts)
EOF
  echo '```ts'
  sed -n '1,/^  constructor/p' src/game.ts | sed '$d'
  echo
  echo "// methods"
  grep -B1 -E '^  [a-z][A-Za-z]*\(.*\)(: [^{]+)? \{$' src/game.ts | grep -v '^--$' | sed 's/ {$/;/'
  echo '```'
  echo
  echo "# Test helpers (src/test.ts) and examples"
  echo '```ts'
  cat src/test.ts
  echo
  awk '/^test\("(Court Enforcers: Abduct|Lattice Spies|Mystic: Attuned|Rebel: Committed|Galactic Rifles|Material Cartel|Unions: placed|no Prelude actions on a card secured|Mass Uprising places|Guild Struggle steals)/,/^}\);/' src/game.test.ts
  cat src/cards/BC06.test.ts src/cards/BC11.test.ts
  echo '```'
  echo
  echo "# The corpus"
  echo
  cat rules/corpus.md
)
write() {
  (cd "$(mktemp -d)" && claude -p --model "${MODEL:-sonnet}" --safe-mode --tools "" --no-session-persistence) | sed '/^```/d' >"$1"
}
# one retry, for a file that crashes. A failed assertion may be a bug, so it stays.
card() {
  local out="src/cards/$1.test.ts" err what="card"
  [[ $1 =~ ^[0-9] ]] && out="src/rules/$1.test.ts" what="rules section"
  printf '%s\n\n# The %s\n\n%s\n' "$guide" "$what" "$1" | write "$out"
  err=$(node --test "$out" 2>&1 | grep -E "^ *(TypeError|ReferenceError|SyntaxError|Error \[ERR_)" | grep -v -m1 ERR_ASSERTION || true)
  [ -z "$err" ] && return
  echo "$1 retry: $err" >&2
  local first
  first=$(cat "$out")
  printf '%s\n\n# The %s\n\n%s\n\nYour first file, below, crashed with: %s\nFix the crash. Change no expected value.\n\n%s\n' "$guide" "$what" "$1" "$err" "$first" | write "$out"
}
for id in "$@"; do
  card "$id" &
  # the first call alone writes the guide to the prompt cache, so the rest read it at about a twentieth of the cost
  [ "$id" = "$1" ] && wait
done
wait
echo "wrote $#" >&2
# Node strips types without checking them, and the deploy runs tsc
pnpm exec tsc --noEmit -p . | grep -E "^src/(cards|rules)/" >&2 || true
