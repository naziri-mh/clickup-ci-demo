#!/usr/bin/env bash
# Creates the ClickUp webhook that calls the Cloudflare Worker when a task status changes
# in the "CI Demo" space. Run it once.
#
# Usage:
#   export CLICKUP_TOKEN=pk_...        # ClickUp > Settings > Apps > API Token (never commit it)
#   ./scripts/register-clickup-webhook.sh https://clickup-ci-relay.<your-subdomain>.workers.dev
#
# The answer contains "secret": put it into the Worker as CLICKUP_WEBHOOK_SECRET.
set -euo pipefail

WORKSPACE_ID="${WORKSPACE_ID:-1100360000032892}"   # ClickUp workspace (team) id
SPACE_ID="${SPACE_ID:-1100360000189934}"           # "CI Demo" space
WORKER_URL="${1:?Usage: $0 <worker-url>}"
: "${CLICKUP_TOKEN:?Set CLICKUP_TOKEN first}"

jq -n --arg url "$WORKER_URL" --argjson space "$SPACE_ID" \
  '{endpoint: $url, events: ["taskStatusUpdated"], space_id: $space}' |
  curl -sS -X POST "https://api.clickup.com/api/v2/team/$WORKSPACE_ID/webhook" \
    -H "Authorization: $CLICKUP_TOKEN" -H "Content-Type: application/json" -d @- | jq .
