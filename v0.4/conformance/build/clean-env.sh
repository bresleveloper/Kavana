#!/usr/bin/env bash
# Runs a command the way a person's own terminal would run it: without the variables that a Claude Code session
# hands down to every process it starts. One of them, CLAUDE_CODE_EFFORT_LEVEL, sets the effort of the whole
# session, and so of every agent in it, whatever the page of the agent says.
for v in $(env | sed 's/=.*//' | grep -E '^(CLAUDE|AI_AGENT$|ANTHROPIC_|API_TIMEOUT_MS$)'); do unset "$v"; done
exec "$@"
