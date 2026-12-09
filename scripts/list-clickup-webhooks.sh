#!/usr/bin/env bash
# Shows the workspace's ClickUp webhooks and their health (active / suspended, fail count).
set -euo pipefail
WORKSPACE_ID="${WORKSPACE_ID:-1100360000032892}"
: "${CLICKUP_TOKEN:?Set CLICKUP_TOKEN first}"
curl -sS "https://api.clickup.com/api/v2/team/$WORKSPACE_ID/webhook" -H "Authorization: $CLICKUP_TOKEN" |
  jq '.webhooks[] | {id, endpoint, events, space_id, health}'
