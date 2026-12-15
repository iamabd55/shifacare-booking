#!/usr/bin/env bash
# Usage: agents/run.sh <astra|luna|sol> "task"     (or pipe the task on stdin)
#        agents/run.sh resume <session-id> "follow-up"
# Prints only the agent's final message; full log goes to .agent-logs/.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export NODE_OPTIONS="--network-family-autoselection-attempt-timeout=3000"
role="${1:?role: astra|luna|sol|resume}"; shift
common=(--skip-git-repo-check --color never -c sandbox_workspace_write.network_access=true)
sid=""
case "$role" in
  astra) model=gpt-6.3-astra; effort=medium; common+=(-c 'web_search="live"') ;;
  luna)  model=gpt-6-luna;    effort=high ;;
  sol)   model=gpt-6.2-sol;   effort=medium ;;
  resume) sid="${1:?session id}"; shift ;;
  *) echo "unknown role: $role" >&2; exit 2 ;;
esac
effort="${EFFORT:-$effort}" # optional override: EFFORT=high agents/run.sh astra "..."
task="${1:-$(cat)}"
mkdir -p .agent-logs
base=".agent-logs/$(date +%H%M%S)-$role-$$"
if [[ -n "$sid" ]]; then
  # role/model are taken from the original session's sidecar file
  IFS=' ' read -r orig model effort < ".agent-logs/$sid.session" || { echo "unknown session $sid" >&2; exit 2; }
  codex exec -s workspace-write -m "$model" -c model_reasoning_effort="$effort" "${common[@]}" \
    -o "$base.out" resume "$sid" "$task" </dev/null >"$base.log" 2>&1
  rc=$?
else
  prompt="$(cat "agents/$role.md")"$'\n\n# TASK\n'"$task"
  codex exec -s workspace-write -m "$model" -c model_reasoning_effort="$effort" "${common[@]}" \
    -o "$base.out" "$prompt" </dev/null >"$base.log" 2>&1
  rc=$?
  sid="$(grep -m1 -oiP 'session id:\s*\K[0-9a-f-]+' "$base.log")"
  [[ -n "$sid" ]] && echo "$role $model $effort" > ".agent-logs/$sid.session"
fi
if [[ $rc -ne 0 || ! -s "$base.out" ]]; then
  echo "AGENT FAILED (exit $rc), log: $base.log" >&2; tail -20 "$base.log" >&2; exit 1
fi
cat "$base.out"; echo; echo "[session $sid | $model $effort | log $base.log]"
