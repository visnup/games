#!/usr/bin/env bash
# Deploys HEAD of one app: bash packages/kit/deploy.sh hilt [--dry]
# Vercel's CLI would scan every dataset/ in the checkout, so it gets a clean export.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export=$(mktemp -d)
trap 'rm -rf "$export"' EXIT
git archive HEAD | tar -x -C "$export"
pnpm exec vercel deploy --prod --scope visnu --project "$1" --cwd "$export" "${@:2}"
