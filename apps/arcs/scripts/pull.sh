#!/bin/bash
# Replaces the local database with production's, for work on the dashboard. `bash scripts/pull.sh`
# Leaves out `accounts`, which holds people's passkeys and sign-ins.
set -euo pipefail
cd "$(dirname "$0")/.."
grep -q '^CONVEX_DEPLOYMENT=anonymous:' .env.local || { echo ".env.local doesn't name a local backend" >&2; exit 1; }
zip=dataset/production/$(date +%F-%H%M).zip
npx --no-install convex export --deployment visnup:arcs:prod --path "$zip"
zip -qd "$zip" 'accounts/*' 'challenges/*'
env -u CONVEX_DEPLOY_KEY CONVEX_AGENT_MODE=anonymous npx --no-install convex import --replace-all --yes "$zip"
