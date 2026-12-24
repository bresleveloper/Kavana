#!/usr/bin/env bash
# usage: session.sh <project folder> <plugin folder> <log file> "<what the user says>"
# One real Claude Code session with the plugin loaded and nobody at the keyboard, in the project folder,
# started the way a person's own terminal starts it: without the variables that a Claude Code session hands down.
# Nobody is there to approve a command, so the two programs a build needs, node and npm, are allowed ahead of time,
# in both shells that Claude Code has on Windows. Nothing else may run.
# KAVANA_MAX_USD, when it is set, is the most that the session may spend, in US dollars.
set -u
project="$1"; plugin="$2"; log="$3"; said="$4"
here="$(cd "$(dirname "$0")" && pwd)"
cd "$project" || exit 1
budget=()
if [ -n "${KAVANA_MAX_USD:-}" ]; then budget=(--max-budget-usd "$KAVANA_MAX_USD"); fi
# claude -p ends a session while an agent still works in the background, after a time; 0 waits for all of them
echo "$said" | bash "$here/clean-env.sh" env CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0 claude -p --plugin-dir "$(cd "$plugin" && { pwd -W 2>/dev/null || pwd; })" --model sonnet --no-session-persistence ${budget[@]+"${budget[@]}"} \
  --setting-sources project --permission-mode acceptEdits --output-format stream-json --verbose \
  --allowedTools "Read,Glob,Grep,Skill,Write,Edit,Agent,Bash(node:*),Bash(npm:*),PowerShell(node:*),PowerShell(npm:*)" > "$log" 2> "$log.err"
echo "exit $?" >> "$log.err"
